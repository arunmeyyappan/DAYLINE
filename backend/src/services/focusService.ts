import { Types } from 'mongoose';
import { FocusSession, Notification, Task, type IFocusSession } from '../models';
import { AppError } from '../utils/AppError';
import {
  addDays,
  calculateStreak,
  clamp,
  localDateString,
  startOfWeek,
} from '../utils/date';
import { buildPagination } from '../utils/response';
import type { StartFocusInput } from '../validators/focusValidators';
import { getSettings } from './settingsService';
import { recomputeDay } from './statsService';

const ACTIVE_STATUSES = ['running', 'paused'] as const;
/** A session left paused for longer than this is automatically cancelled. */
export const PAUSED_SESSION_EXPIRY_MS = 12 * 60 * 60 * 1000;

export function sessionEndsAt(session: IFocusSession): Date | null {
  if (session.status !== 'running') return null;
  return new Date(
    session.startedAt.getTime() +
      session.plannedMinutes * 60_000 +
      session.totalPausedMs,
  );
}

export function sessionRemainingSeconds(
  session: IFocusSession,
  now = new Date(),
): number {
  if (session.status === 'paused' && session.pausedAt) {
    const focusedMs =
      session.pausedAt.getTime() -
      session.startedAt.getTime() -
      session.totalPausedMs;
    return Math.max(0, Math.round(session.plannedMinutes * 60 - focusedMs / 1000));
  }
  const endsAt = sessionEndsAt(session);
  if (!endsAt) return 0;
  return Math.max(0, Math.round((endsAt.getTime() - now.getTime()) / 1000));
}

function serialiseActive(session: IFocusSession, now = new Date()) {
  return {
    session: session.toJSON(),
    remainingSeconds: sessionRemainingSeconds(session, now),
    endsAt: sessionEndsAt(session)?.toISOString() ?? null,
    serverNow: now.toISOString(),
  };
}

async function findActive(userId: string) {
  return FocusSession.findOne({
    userId,
    status: { $in: ACTIVE_STATUSES },
  }).sort({ startedAt: -1 });
}

/**
 * Completes a session atomically. Repeated calls return the already-completed
 * record instead of creating duplicate statistics.
 */
async function finishSession(
  userId: string,
  sessionId: string,
  timezone: string,
  endedAt: Date,
) {
  const session = await FocusSession.findOne({ _id: sessionId, userId });
  if (!session) throw AppError.notFound('That focus session could not be found.');

  if (session.status === 'completed') {
    return { session, alreadyCompleted: true, completedNow: false };
  }
  if (session.status === 'cancelled') {
    throw AppError.conflict('This session was cancelled and cannot be completed.');
  }

  const pauseMs =
    session.totalPausedMs +
    (session.pausedAt ? Math.max(0, endedAt.getTime() - session.pausedAt.getTime()) : 0);
  const focusedMs = Math.max(
    0,
    endedAt.getTime() - session.startedAt.getTime() - pauseMs,
  );
  const durationMinutes = clamp(
    Math.round(focusedMs / 60_000),
    0,
    session.plannedMinutes,
  );

  const updated = await FocusSession.findOneAndUpdate(
    { _id: sessionId, userId, status: { $in: ACTIVE_STATUSES } },
    {
      $set: {
        status: 'completed',
        endedAt,
        pausedAt: null,
        totalPausedMs: session.totalPausedMs,
        durationMinutes,
      },
    },
    { new: true },
  );

  if (!updated) {
    // A concurrent request completed it first — return that record.
    const existing = await FocusSession.findOne({ _id: sessionId, userId });
    if (!existing) throw AppError.notFound('That focus session could not be found.');
    return { session: existing, alreadyCompleted: true, completedNow: false };
  }

  const settings = await getSettings(userId);
  await recomputeDay(userId, updated.date, timezone, settings.dailyFocusGoalMinutes);

  if (updated.type === 'focus') {
    const aggregate = await FocusSession.aggregate<{ minutes: number }>([
      {
        $match: {
          userId: updated.userId,
          date: updated.date,
          type: 'focus',
          status: 'completed',
        },
      },
      { $group: { _id: null, minutes: { $sum: '$durationMinutes' } } },
    ]);
    const totalMinutes = aggregate[0]?.minutes ?? 0;
    if (totalMinutes >= settings.dailyFocusGoalMinutes) {
      const link = `/focus?goal=${updated.date}`;
      const alreadyNotified = await Notification.exists({
        userId,
        type: 'focus',
        link,
      });
      if (!alreadyNotified) {
        await Notification.create({
          userId,
          type: 'focus',
          title: 'Daily focus goal reached',
          body: `You focused for ${totalMinutes} minutes today. Goal complete — nicely done.`,
          link,
        });
      }
    }
  }

  return { session: updated, alreadyCompleted: false, completedNow: true };
}

/**
 * Reconciles abandoned sessions:
 *  - running sessions past their intended end are auto-completed;
 *  - sessions paused for longer than PAUSED_SESSION_EXPIRY_MS are cancelled so
 *    the user is never locked out of starting a new block.
 */
async function autoCompleteExpired(userId: string, timezone: string) {
  const active = await findActive(userId);
  if (!active) return;
  if (active.status === 'paused') {
    if (active.pausedAt && Date.now() - active.pausedAt.getTime() > PAUSED_SESSION_EXPIRY_MS) {
      await FocusSession.findOneAndUpdate(
        { _id: active._id, userId, status: 'paused' },
        { $set: { status: 'cancelled', pausedAt: null, endedAt: new Date() } },
      );
    }
    return;
  }
  if (active.status !== 'running') return;

  const endsAt = sessionEndsAt(active);
  if (!endsAt) return;
  if (Date.now() > endsAt.getTime() + 2_000) {
    await finishSession(userId, active.id, timezone, endsAt);
  }
}

export async function getActiveSession(userId: string, timezone: string) {
  await autoCompleteExpired(userId, timezone);
  const active = await findActive(userId);
  if (!active) return null;
  return serialiseActive(active);
}

export async function startSession(
  userId: string,
  timezone: string,
  input: StartFocusInput,
) {
  await autoCompleteExpired(userId, timezone);

  const existing = await findActive(userId);
  if (existing) {
    throw AppError.conflict(
      'A focus session is already in progress. Finish or cancel it first.',
      serialiseActive(existing),
    );
  }

  if (input.taskId) {
    const taskExists = await Task.exists({ _id: input.taskId, userId });
    if (!taskExists) {
      throw AppError.badRequest('The selected task does not exist.');
    }
  }

  const now = new Date();
  const session = await FocusSession.create({
    userId,
    taskId: input.taskId ?? null,
    type: input.type,
    plannedMinutes: input.plannedMinutes,
    startedAt: now,
    status: 'running',
    date: localDateString(now, timezone),
    totalPausedMs: 0,
  });

  return serialiseActive(session, now);
}

export async function pauseSession(userId: string, sessionId: string) {
  const session = await FocusSession.findOne({ _id: sessionId, userId });
  if (!session) throw AppError.notFound('That focus session could not be found.');
  if (session.status === 'paused') return serialiseActive(session);
  if (session.status !== 'running') {
    throw AppError.conflict('Only an active session can be paused.');
  }

  session.status = 'paused';
  session.pausedAt = new Date();
  await session.save();
  return serialiseActive(session);
}

export async function resumeSession(userId: string, sessionId: string) {
  const session = await FocusSession.findOne({ _id: sessionId, userId });
  if (!session) throw AppError.notFound('That focus session could not be found.');
  if (session.status === 'running') return serialiseActive(session);
  if (session.status !== 'paused' || !session.pausedAt) {
    throw AppError.conflict('Only a paused session can be resumed.');
  }

  const now = new Date();
  session.totalPausedMs += Math.max(0, now.getTime() - session.pausedAt.getTime());
  session.pausedAt = null;
  session.status = 'running';
  await session.save();
  return serialiseActive(session, now);
}

export async function completeSession(
  userId: string,
  sessionId: string,
  timezone: string,
) {
  const result = await finishSession(userId, sessionId, timezone, new Date());
  return {
    session: result.session,
    alreadyCompleted: result.alreadyCompleted,
  };
}

export async function cancelSession(userId: string, sessionId: string) {
  const session = await FocusSession.findOne({ _id: sessionId, userId });
  if (!session) throw AppError.notFound('That focus session could not be found.');
  if (session.status === 'cancelled') return session;
  if (session.status === 'completed') {
    throw AppError.conflict('Completed sessions cannot be cancelled.');
  }

  session.status = 'cancelled';
  session.endedAt = new Date();
  session.pausedAt = null;
  await session.save();
  return session;
}

export async function updateSessionNote(
  userId: string,
  sessionId: string,
  note: string,
) {
  const session = await FocusSession.findOneAndUpdate(
    { _id: sessionId, userId },
    { $set: { note } },
    { new: true },
  );
  if (!session) throw AppError.notFound('That focus session could not be found.');
  return session;
}

export async function listSessions(
  userId: string,
  query: {
    page: number;
    limit: number;
    type?: string;
    status?: string;
    from?: string;
    to?: string;
  },
) {
  const filter: Record<string, unknown> = { userId };
  if (query.type) filter.type = query.type;
  if (query.status) filter.status = query.status;
  if (query.from || query.to) {
    filter.date = {
      ...(query.from ? { $gte: query.from } : {}),
      ...(query.to ? { $lte: query.to } : {}),
    };
  }

  const [items, total] = await Promise.all([
    FocusSession.find(filter)
      .populate('taskId', 'title category')
      .sort({ startedAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    FocusSession.countDocuments(filter),
  ]);

  return { items, pagination: buildPagination(query.page, query.limit, total) };
}

export async function getFocusStats(
  userId: string,
  timezone: string,
  today: string,
) {
  await autoCompleteExpired(userId, timezone);

  const settings = await getSettings(userId);
  const weekStart = startOfWeek(today, settings.weekStartsOn);
  // Aggregation pipelines do not apply schema casting.
  const userObjectId = new Types.ObjectId(userId);

  const [todayAgg, weekAgg, dates] = await Promise.all([
    FocusSession.aggregate<{ minutes: number; sessions: number }>([
      { $match: { userId: userObjectId, date: today, type: 'focus', status: 'completed' } },
      {
        $group: {
          _id: null,
          minutes: { $sum: '$durationMinutes' },
          sessions: { $sum: 1 },
        },
      },
    ]),
    FocusSession.aggregate<{ minutes: number; sessions: number }>([
      {
        $match: {
          userId: userObjectId,
          date: { $gte: weekStart, $lte: today },
          type: 'focus',
          status: 'completed',
        },
      },
      {
        $group: {
          _id: null,
          minutes: { $sum: '$durationMinutes' },
          sessions: { $sum: 1 },
        },
      },
    ]),
    FocusSession.distinct('date', {
      userId,
      type: 'focus',
      status: 'completed',
      date: { $gte: addDays(today, -400) },
    }),
  ]);

  const todayMinutes = todayAgg[0]?.minutes ?? 0;
  const todaySessions = todayAgg[0]?.sessions ?? 0;
  const weekMinutes = weekAgg[0]?.minutes ?? 0;
  const weekSessions = weekAgg[0]?.sessions ?? 0;
  const streak = calculateStreak(dates as string[], today);

  const weekGoalMinutes = settings.weeklyFocusGoalMinutes ?? 600;
  const weekGoalPercent =
    weekGoalMinutes > 0
      ? Math.min(100, Math.round((weekMinutes / weekGoalMinutes) * 100))
      : 0;

  return {
    today,
    todayMinutes,
    todaySessions,
    weekStart,
    weekMinutes,
    weekSessions,
    weekGoalMinutes,
    weekGoalPercent,
    currentStreak: streak.current,
    bestStreak: streak.best,
    goalMinutes: settings.dailyFocusGoalMinutes,
    goalPercent:
      settings.dailyFocusGoalMinutes > 0
        ? Math.min(
            100,
            Math.round((todayMinutes / settings.dailyFocusGoalMinutes) * 100),
          )
        : 0,
  };
}
