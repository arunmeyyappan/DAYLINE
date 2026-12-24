import type { Request } from 'express';
import { AuthAuditLog, type AuthAuditAction } from '../models';
import { requestContext } from './sessionService';

/**
 * Record an authentication security event. Failures are swallowed so an audit
 * write can never block or break the auth flow itself.
 */
export async function recordAuthEvent(
  req: Request | null,
  action: AuthAuditAction,
  data: {
    userId?: string | null;
    email?: string;
    success?: boolean;
    metadata?: Record<string, unknown>;
  } = {},
): Promise<void> {
  try {
    const ctx = req ? requestContext(req) : { ip: '', userAgent: '' };
    await AuthAuditLog.create({
      userId: data.userId ?? null,
      email: data.email?.trim().toLowerCase(),
      action,
      success: data.success ?? true,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      metadata: data.metadata,
    });
  } catch {
    // Audit logging is best-effort.
  }
}

export async function listAuthAuditEvents(userId: string, limit = 20) {
  const safeLimit = Math.min(Math.max(limit, 1), 100);
  const events = await AuthAuditLog.find({ userId })
    .sort({ createdAt: -1 })
    .limit(safeLimit)
    .lean();
  return events.map((event) => ({
    id: String(event._id),
    action: event.action,
    success: event.success,
    ip: event.ip,
    userAgent: event.userAgent,
    createdAt: event.createdAt,
  }));
}
