import type { Request, Response } from 'express';
import { env } from '../config/env';
import { loginWithGoogleProfile } from '../services/authService';
import {
  buildGoogleAuthUrl,
  createOAuthState,
  exchangeGoogleCode,
  OAUTH_STATE_COOKIE,
  OAUTH_STATE_MAX_AGE_MS,
  statesMatch,
} from '../services/googleAuthService';
import { setAuthCookie, signToken } from '../utils/auth';
import { AppError } from '../utils/AppError';

const STATE_COOKIE_PATH = '/api/auth/google';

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

export async function googleAuthCallback(req: Request, res: Response): Promise<void> {
  const storedState = req.cookies?.[OAUTH_STATE_COOKIE];
  res.clearCookie(OAUTH_STATE_COOKIE, stateCookieOptions());

  if (!env.google.configured) {
    redirectToLogin(res, 'google_unavailable');
    return;
  }

  const { code, state, error } = req.query;

  if (typeof error === 'string') {
    redirectToLogin(
      res,
      error === 'access_denied' ? 'google_cancelled' : 'google_failed',
    );
    return;
  }

  if (typeof code !== 'string' || !code) {
    redirectToLogin(res, 'google_failed');
    return;
  }

  if (!statesMatch(storedState, state)) {
    redirectToLogin(res, 'google_failed');
    return;
  }

  try {
    const profile = await exchangeGoogleCode(code);
    const result = await loginWithGoogleProfile(profile);
    setAuthCookie(res, signToken(result.user));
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
        errorCode = 'google_conflict';
      }
    }
    redirectToLogin(res, errorCode);
  }
}
