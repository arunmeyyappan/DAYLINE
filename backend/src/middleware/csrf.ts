import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';
import {
  CSRF_COOKIE,
  CSRF_HEADER,
  CSRF_RESPONSE_HEADER,
  extractToken,
  setCsrfCookie,
} from '../utils/auth';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const TOKEN_PATTERN = /^[a-f0-9]{64}$/;

/**
 * Double-submit-cookie CSRF protection.
 *
 * A random non-httpOnly token cookie is issued on responses and must be echoed
 * in the `X-CSRF-Token` header on state-changing requests that rely on ambient
 * cookie authentication. Bearer-token API clients are not vulnerable to CSRF
 * and are exempt, as are unauthenticated requests (before a session exists).
 */
export function issueCsrfToken(req: Request, res: Response): string {
  const existing = req.cookies?.[CSRF_COOKIE];
  if (typeof existing === 'string' && TOKEN_PATTERN.test(existing)) {
    // Also expose the token as a CORS-readable response header. Split
    // deployments (e.g. Vercel frontend + Render API) cannot read the backend
    // cookie via document.cookie, so the client captures this header instead.
    res.setHeader(CSRF_RESPONSE_HEADER, existing);
    return existing;
  }
  const token = randomBytes(32).toString('hex');
  setCsrfCookie(res, token);
  res.setHeader(CSRF_RESPONSE_HEADER, token);
  return token;
}

export function csrfProtection(req: Request, res: Response, next: NextFunction): void {
  const cookieToken = issueCsrfToken(req, res);

  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  // Bearer auth is not sent automatically by browsers, so it is CSRF-safe.
  if (extractToken(req).source === 'bearer') {
    next();
    return;
  }

  // Unauthenticated requests do not carry an ambient session to abuse.
  if (!req.cookies?.[env.COOKIE_NAME]) {
    next();
    return;
  }

  const headerValue = req.headers[CSRF_HEADER];
  const provided = Array.isArray(headerValue) ? headerValue[0] : headerValue;

  if (typeof provided !== 'string' || provided.length === 0) {
    next(
      new AppError(
        403,
        'CSRF_FAILED',
        'Your request could not be verified. Refresh the page and try again.',
      ),
    );
    return;
  }

  const expected = Buffer.from(cookieToken);
  const received = Buffer.from(provided);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    next(
      new AppError(
        403,
        'CSRF_FAILED',
        'Your request could not be verified. Refresh the page and try again.',
      ),
    );
    return;
  }

  next();
}
