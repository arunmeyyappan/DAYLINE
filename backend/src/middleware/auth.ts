import type { NextFunction, Request, Response } from 'express';
import { User } from '../models';
import { AppError } from '../utils/AppError';
import { extractToken, verifyToken, type AuthUser } from '../utils/auth';
import { isSessionActive, touchSession } from '../services/sessionService';

/**
 * Resolves the authenticated user from the httpOnly cookie (or a Bearer token
 * for API clients) and verifies that the account and session still exist.
 */
export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { token } = extractToken(req);

    if (!token) {
      throw AppError.unauthorized();
    }

    let payload;
    try {
      payload = verifyToken(token);
    } catch {
      throw AppError.unauthorized('Your session has expired. Please sign in again.');
    }

    const user = await User.findById(payload.sub).select('name email timezone emailVerified');
    if (!user) {
      throw AppError.unauthorized('This account no longer exists.');
    }

    // Tokens issued after session management have a jti bound to an AuthSession.
    // Legacy tokens without a jti remain valid until they expire.
    if (payload.jti) {
      const session = await isSessionActive(payload.jti, user.id);
      if (!session) {
        throw AppError.unauthorized('Your session has ended. Please sign in again.');
      }
      void touchSession(session).catch(() => undefined);
      req.authTokenId = payload.jti;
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
