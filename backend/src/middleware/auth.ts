import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { User } from '../models';
import { AppError } from '../utils/AppError';
import { verifyToken, type AuthUser } from '../utils/auth';

/**
 * Resolves the authenticated user from the httpOnly cookie (or a Bearer token
 * for API clients) and verifies that the account still exists.
 */
export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const bearer = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.slice(7)
      : undefined;
    const token = req.cookies?.[env.COOKIE_NAME] ?? bearer;

    if (!token) {
      throw AppError.unauthorized();
    }

    let payload;
    try {
      payload = verifyToken(token);
    } catch {
      throw AppError.unauthorized('Your session has expired. Please sign in again.');
    }

    const user = await User.findById(payload.sub).select('name email timezone');
    if (!user) {
      throw AppError.unauthorized('This account no longer exists.');
    }

    const authUser: AuthUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      timezone: user.timezone || 'UTC',
    };
    req.user = authUser;
    next();
  } catch (error) {
    next(error);
  }
}

export function getUser(req: Request): AuthUser {
  if (!req.user) {
    throw AppError.unauthorized();
  }
  return req.user;
}
