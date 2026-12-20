import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';

/** Small structured request logger — no external logging dependency. */
export function requestLogger(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (env.isTest) {
    next();
    return;
  }

  const startedAt = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - startedAt;
    const [path] = req.originalUrl.split('?');
    // Never write OAuth authorization codes / state values to logs.
    const url =
      path === '/api/auth/google/callback' ? `${path}?[redacted]` : req.originalUrl;
    // eslint-disable-next-line no-console
    console.log(`[api] ${req.method} ${url} ${res.statusCode} ${duration}ms`);
  });
  next();
}
