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
    // eslint-disable-next-line no-console
    console.log(
      `[api] ${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`,
    );
  });
  next();
}
