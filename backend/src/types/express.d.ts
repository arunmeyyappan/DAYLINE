import type { AuthUser } from '../middleware/auth';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
      /** Token id (`jti`) of the authenticated session, when available. */
      authTokenId?: string;
    }
  }
}

export {};
