import type { Types } from 'mongoose';
import {
  Reminder,
  type IReminder,
  type ReminderKind,
} from '../models';

export interface ScheduleReminderInput {
  userId: Types.ObjectId | string;
  kind: ReminderKind;
  refId: Types.ObjectId | string;
  fireAt: Date;
  timezone: string;
}

export async function scheduleReminder(input: ScheduleReminderInput) {
  const existing = await Reminder.findOne({
    userId: input.userId,
    kind: input.kind,
    refId: input.refId,
  });

  if (existing) {
    existing.fireAt = input.fireAt;
    existing.timezone = input.timezone;
    existing.sent = false;
    existing.attempts = 0;
    existing.lastError = null;
    existing.sentAt = null;
    return existing.save();
  }

  return Reminder.create({
    userId: input.userId,
    kind: input.kind,
    refId: input.refId,
    fireAt: input.fireAt,
    timezone: input.timezone,
  });
}

export async function cancelReminder(userId: Types.ObjectId | string, kind: ReminderKind, refId: Types.ObjectId | string) {
  return Reminder.deleteOne({ userId, kind, refId });
}

export async function getPendingReminders(before: Date, limit = 100): Promise<IReminder[]> {
  return Reminder.find({
    fireAt: { $lte: before },
    sent: false,
    attempts: { $lt: 3 },
  })
    .sort({ fireAt: 1 })
    .limit(limit)
    .lean<IReminder[]>();
}

export async function markReminderSent(reminderId: Types.ObjectId | string) {
  return Reminder.findByIdAndUpdate(reminderId, {
    $set: {
      sent: true,
      sentAt: new Date(),
    },
  });
}

export async function markReminderFailed(reminderId: Types.ObjectId | string, error: string) {
  return Reminder.findByIdAndUpdate(reminderId, {
    $inc: { attempts: 1 },
    $set: { lastError: error },
  });
}

export async function rescheduleReminder(reminderId: Types.ObjectId | string, fireAt: Date, timezone: string) {
  return Reminder.findByIdAndUpdate(reminderId, {
    $set: { fireAt, timezone, sent: false, attempts: 0, lastError: null, sentAt: null },
  });
}

export async function getUserReminders(userId: Types.ObjectId | string, kind?: ReminderKind) {
  const filter: Record<string, unknown> = { userId };
  if (kind) filter.kind = kind;
  return Reminder.find(filter).sort({ fireAt: 1 }).lean<IReminder[]>();
}