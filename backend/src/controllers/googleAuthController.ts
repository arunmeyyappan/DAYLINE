import type { Request, Response } from 'express';
import { env } from '../config/env';
import {
  linkGoogleToUser,
  loginWithGoogleProfile,
  unlinkGoogle as unlinkGoogleService,
} from '../services/authService';
import {
  buildGoogleAuthUrl,
  createOAuthState,
  exchangeGoogleCode,
  OAUTH_STATE_COOKIE,
  OAUTH_STATE_MAX_AGE_MS,
  statesMatch,
} from '../services/googleAuthService';
import { createSession, isSessionActive } from '../services/sessionService';
import { recordAuthEvent } from '../services/auditService';
import { setAuthCookie, extractToken, verifyToken } from '../utils/auth';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';
import { getUser } from '../middleware/auth';

const STATE_COOKIE_PATH = '/api/auth/google';
const OAUTH_MODE_COOKIE = 'dayline_oauth_mode';
const OAUTH_MODE_MAX_AGE_MS = 10 * 60 * 1000;

function stateCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: env.cookieSecure,
    path: STATE_COOKIE_PATH,
  };
}

function redirectToLogin(res: Response, errorCode?: string): void {
  const url = new URL('/login', env.frontendUrl);
  if (errorCode) url.searchParams.set('error', errorCode);
  res.redirect(302, url.toString());
}

function redirectToSettings(res: Response, result: string): void {
  const url = new URL('/settings', env.frontendUrl);
  url.searchParams.set('google', result);
  res.redirect(302, url.toString());
}

export function startGoogleAuth(_req: Request, res: Response): void {
  if (!env.google.configured) {
    redirectToLogin(res, 'google_unavailable');
    return;
  }

  const state = createOAuthState();
  res.cookie(OAUTH_STATE_COOKIE, state, {
    ...stateCookieOptions(),
    maxAge: OAUTH_STATE_MAX_AGE_MS,
  });
  res.redirect(302, buildGoogleAuthUrl(state));
}

export async function startGoogleLink(_req: Request, res: Response): Promise<void> {
  if (!env.google.configured) {
    redirectToSettings(res, 'google_unavailable');
    return;
  }

  const state = createOAuthState();
  res.cookie(OAUTH_STATE_COOKIE, state, {
    ...stateCookieOptions(),
    maxAge: OAUTH_STATE_MAX_AGE_MS,
  });
  res.cookie(OAUTH_MODE_COOKIE, 'link', {
    ...stateCookieOptions(),
    maxAge: OAUTH_MODE_MAX_AGE_MS,
  });
  res.redirect(302, buildGoogleAuthUrl(state));
}

async function resolveAuthenticatedUser(req: Request): Promise<string | null> {
  const { token } = extractToken(req);
  if (!token) return null;
  try {
    const payload = verifyToken(token);
    if (payload.jti) {
      const session = await isSessionActive(payload.jti, payload.sub);
      if (!session) return null;
    }
    return payload.sub;
  } catch {
    return null;
  }
}

export async function googleAuthCallback(req: Request, res: Response): Promise<void> {
  const storedState = req.cookies?.[OAUTH_STATE_COOKIE];
  const mode = req.cookies?.[OAUTH_MODE_COOKIE];
  res.clearCookie(OAUTH_STATE_COOKIE, stateCookieOptions());
  res.clearCookie(OAUTH_MODE_COOKIE, stateCookieOptions());
  const linking = mode === 'link';
  const fail = (code: string) => (linking ? redirectToSettings(res, code) : redirectToLogin(res, code));

  if (!env.google.configured) {
    fail('google_unavailable');
    return;
  }

  const { code, state, error } = req.query;

  if (typeof error === 'string') {
    fail(error === 'access_denied' ? 'google_cancelled' : 'google_failed');
    return;
  }

  if (typeof code !== 'string' || !code) {
    fail('google_failed');
    return;
  }

  if (!statesMatch(storedState, state)) {
    fail('google_failed');
    return;
  }

  try {
    const profile = await exchangeGoogleCode(code);

    if (linking) {
      const userId = await resolveAuthenticatedUser(req);
      if (!userId) {
        redirectToLogin(res, 'google_failed');
        return;
      }
      await linkGoogleToUser(userId, profile);
      await recordAuthEvent(req, 'google_link', { userId, email: profile.email });
      redirectToSettings(res, 'linked');
      return;
    }

    const result = await loginWithGoogleProfile(profile);
    const session = await createSession(result.user, req);
    setAuthCookie(res, session.token);
    await recordAuthEvent(req, 'login_success', {
      userId: result.user.id,
      email: result.user.email,
      metadata: { provider: 'google' },
    });
    res.redirect(302, new URL('/', env.frontendUrl).toString());
  } catch (caught) {
    if (!env.isTest) {
      // eslint-disable-next-line no-console
      console.error('[auth] Google sign-in failed:', caught);
    }
    let errorCode = 'google_failed';
    if (caught instanceof AppError) {
      if (caught.code === 'GOOGLE_EMAIL_UNVERIFIED') {
        errorCode = 'google_email_unverified';
      } else if (caught.code === 'CONFLICT') {
        errorCode = caught.message.includes('Google account')
          ? 'google_conflict'
          : 'google_already_linked';
      } else if (caught.code === 'GOOGLE_EMAIL_MISMATCH') {
        errorCode = 'google_email_mismatch';
      }
    }
    fail(errorCode);
  }
}

export const unlinkGoogle = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const updated = await unlinkGoogleService(user.id);
  await recordAuthEvent(req, 'google_unlink', { userId: user.id, email: user.email });
  sendSuccess(res, { user: updated });
});
