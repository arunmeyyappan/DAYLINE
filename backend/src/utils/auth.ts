import { randomUUID } from 'node:crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';
import type { Request, Response } from 'express';
import { env } from '../config/env';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  timezone: string;
}

export interface TokenPayload {
  sub: string;
  email: string;
  name: string;
  /** Unique session id matched against the AuthSession collection. */
  jti?: string;
}

export const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
export const CSRF_COOKIE = 'dayline_csrf';
export const CSRF_HEADER = 'x-csrf-token';
/** Response header exposing the CSRF token to allowed cross-origin frontends. */
export const CSRF_RESPONSE_HEADER = 'X-CSRF-Token';

/** Parses simple durations like `7d`, `12h`, `15m`, `30s` into milliseconds. */
export function parseDurationMs(value: string): number {
  const match = /^(\d+)\s*([smhd])$/i.exec(value.trim());
  if (!match) return SEVEN_DAYS_MS;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const factor =
    unit === 's' ? 1000 : unit === 'm' ? 60_000 : unit === 'h' ? 3_600_000 : 86_400_000;
  const result = amount * factor;
  return Number.isFinite(result) && result > 0 ? result : SEVEN_DAYS_MS;
}

export function sessionTtlMs(): number {
  return parseDurationMs(env.JWT_EXPIRES_IN);
}

export function signToken(
  user: {
    id: string;
    email: string;
    name: string;
  },
  tokenId: string = randomUUID(),
): string {
  const payload: TokenPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    jti: tokenId,
  };
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  } as SignOptions);
}

export function verifyToken(token: string): TokenPayload {
  return jwt.verify(token, env.JWT_SECRET) as TokenPayload;
}

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(env.COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: env.cookieSameSite,
    secure: env.cookieSecure,
    maxAge: SEVEN_DAYS_MS,
    path: '/',
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(env.COOKIE_NAME, {
    httpOnly: true,
    sameSite: env.cookieSameSite,
    secure: env.cookieSecure,
    path: '/',
  });
}

export function setCsrfCookie(res: Response, token: string): void {
  res.cookie(CSRF_COOKIE, token, {
    httpOnly: false,
    sameSite: env.cookieSameSite,
    secure: env.cookieSecure,
    maxAge: SEVEN_DAYS_MS,
    path: '/',
  });
}

/** Returns the JWT from the Authorization header or the auth cookie. */
export function extractToken(req: Request): {
  token?: string;
  source: 'bearer' | 'cookie' | 'none';
} {
  const authorization = req.headers.authorization;
  if (authorization?.startsWith('Bearer ')) {
    return { token: authorization.slice(7), source: 'bearer' };
  }
  const cookieToken = req.cookies?.[env.COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken) {
    return { token: cookieToken, source: 'cookie' };
  }
  return { source: 'none' };
}
