import { randomBytes, timingSafeEqual } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';
import type { GoogleProfile } from './authService';

export const OAUTH_STATE_COOKIE = 'dayline_oauth_state';
export const OAUTH_STATE_MAX_AGE_MS = 10 * 60 * 1000;

export function createOAuthState(): string {
  return randomBytes(32).toString('hex');
}

export function statesMatch(cookieState: unknown, queryState: unknown): boolean {
  if (typeof cookieState !== 'string' || typeof queryState !== 'string') return false;
  const expected = Buffer.from(cookieState);
  const received = Buffer.from(queryState);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export function buildGoogleAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: env.google.clientId ?? '',
    redirect_uri: env.google.redirectUri ?? '',
    response_type: 'code',
    scope: 'openid email profile',
    state,
    access_type: 'online',
    prompt: 'select_account',
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

/**
 * Exchanges the authorization code for tokens and validates the returned
 * Google ID token before trusting any profile data.
 */
export async function exchangeGoogleCode(code: string): Promise<GoogleProfile> {
  const { clientId, clientSecret, redirectUri } = env.google;
  if (!clientId || !clientSecret || !redirectUri) {
    throw AppError.badRequest('Google Sign-In is not configured.');
  }

  const client = new OAuth2Client(clientId, clientSecret, redirectUri);
  const { tokens } = await client.getToken(code);
  if (!tokens.id_token) {
    throw AppError.unauthorized('Google did not return an identity token.');
  }

  const ticket = await client.verifyIdToken({
    idToken: tokens.id_token,
    audience: clientId,
  });
  const payload = ticket.getPayload();
  if (!payload?.sub || !payload.email) {
    throw AppError.unauthorized('Google did not return a complete profile.');
  }
  if (payload.email_verified !== true) {
    throw new AppError(
      403,
      'GOOGLE_EMAIL_UNVERIFIED',
      'Google has not verified this email address.',
    );
  }

  return {
    googleId: payload.sub,
    email: payload.email,
    name: payload.name,
  };
}
