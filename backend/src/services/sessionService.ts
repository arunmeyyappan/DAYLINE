import { randomUUID } from 'node:crypto';
import type { Request } from 'express';
import { AuthSession, type IAuthSession } from '../models';
import { AppError } from '../utils/AppError';
import { sessionTtlMs, signToken } from '../utils/auth';

export interface IssuedSession {
  token: string;
  sessionId: string;
  tokenId: string;
  expiresAt: Date;
}

function clientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim().slice(0, 80);
  }
  return (req.ip || req.socket?.remoteAddress || '').slice(0, 80);
}

export function requestContext(req: Request): { ip: string; userAgent: string } {
  return {
    ip: clientIp(req),
    userAgent: String(req.headers['user-agent'] ?? '').slice(0, 400),
  };
}

/** Issues a JWT bound to a persistent AuthSession document. */
export async function createSession(
  user: { id: string; email: string; name: string },
  req: Request,
): Promise<IssuedSession> {
  const tokenId = randomUUID();
  const token = signToken(user, tokenId);
  const expiresAt = new Date(Date.now() + sessionTtlMs());
  const { ip, userAgent } = requestContext(req);
  const session = await AuthSession.create({
    userId: user.id,
    tokenId,
    userAgent,
    ip,
    expiresAt,
    lastUsedAt: new Date(),
    revokedAt: null,
  });
  return { token, sessionId: session.id, tokenId, expiresAt };
}

export async function isSessionActive(
  tokenId: string,
  userId: string,
): Promise<IAuthSession | null> {
  return AuthSession.findOne({
    tokenId,
    userId,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  });
}

/** Updates lastUsedAt at most once per minute to avoid a write on every request. */
export async function touchSession(session: IAuthSession): Promise<void> {
  const oneMinuteAgo = Date.now() - 60_000;
  if (new Date(session.lastUsedAt).getTime() >= oneMinuteAgo) return;
  await AuthSession.updateOne(
    { _id: session._id },
    { $set: { lastUsedAt: new Date() } },
  );
}

export async function revokeSessionByTokenId(tokenId: string | undefined): Promise<void> {
  if (!tokenId) return;
  await AuthSession.updateOne(
    { tokenId, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
}

export async function revokeAllSessions(
  userId: string,
  exceptTokenId?: string,
): Promise<number> {
  const filter: Record<string, unknown> = { userId, revokedAt: null };
  if (exceptTokenId) filter.tokenId = { $ne: exceptTokenId };
  const result = await AuthSession.updateMany(filter, { $set: { revokedAt: new Date() } });
  return result.modifiedCount ?? 0;
}

export async function revokeSession(userId: string, sessionId: string): Promise<boolean> {
  const result = await AuthSession.updateOne(
    { _id: sessionId, userId, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
  if (result.matchedCount === 0) {
    throw AppError.notFound('That session was not found.');
  }
  return true;
}

export async function listSessions(userId: string, currentTokenId?: string) {
  const sessions = await AuthSession.find({
    userId,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  })
    .sort({ lastUsedAt: -1 })
    .lean();

  return sessions.map((session) => ({
    id: String(session._id),
    userAgent: session.userAgent || 'Unknown device',
    ip: session.ip || '',
    createdAt: session.createdAt,
    lastUsedAt: session.lastUsedAt,
    expiresAt: session.expiresAt,
    current: Boolean(currentTokenId && session.tokenId === currentTokenId),
  }));
}
