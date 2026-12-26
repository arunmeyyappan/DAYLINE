import { setInterval, clearInterval } from 'node:timers';
import { getPendingReminders, markReminderSent, markReminderFailed } from './reminderService';
import { sendPushToUser } from './webPushService';
import { createNotification } from './notificationService';
import { env } from '../config/env';
import { type IReminder } from '../models';

const CHECK_INTERVAL_MS = 60_000; // Check every minute
const RETRY_DELAYS_MS = [5_000, 30_000, 120_000]; // 5s, 30s, 2min

let intervalId: ReturnType<typeof setInterval> | null = null;
let isRunning = false;

export function startReminderScheduler(): void {
  if (intervalId) return;

  intervalId = setInterval(async () => {
    if (isRunning) return;
    isRunning = true;

    try {
      const now = new Date();
      const pending = await getPendingReminders(now, 50);

      for (const reminder of pending) {
        await processReminder(reminder);
      }
    } catch (error) {
      console.error('[scheduler] Error processing reminders:', error);
    } finally {
      isRunning = false;
    }
  }, CHECK_INTERVAL_MS);

  console.log('[scheduler] Reminder scheduler started');
}

export function stopReminderScheduler(): void {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
    console.log('[scheduler] Reminder scheduler stopped');
  }
}

async function processReminder(reminder: IReminder) {
  try {
    // Send in-app notification
    const notificationTitle = getReminderTitle(reminder.kind);
    const notificationBody = getReminderBody(reminder.kind, reminder.refId.toString());

    await Promise.all([
      createNotification(reminder.userId.toString(), {
        type: reminder.kind as 'task' | 'event' | 'focus',
        title: notificationTitle,
        body: notificationBody,
        link: getReminderLink(reminder.kind, reminder.refId.toString()),
      }),
      sendPushToUser(reminder.userId.toString(), {
        title: notificationTitle,
        body: notificationBody,
        data: { kind: reminder.kind, refId: reminder.refId.toString() },
      }),
    ]);

    await markReminderSent(reminder._id.toString());
    console.log(`[scheduler] Sent reminder ${reminder._id} to user ${reminder.userId}`);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    await markReminderFailed(reminder._id.toString(), errorMessage);

    // Schedule retry if attempts exhausted
    if (reminder.attempts + 1 < 3) {
      const delay = RETRY_DELAYS_MS[reminder.attempts] ?? RETRY_DELAYS_MS[2];
      const retryAt = new Date(Date.now() + delay);
      console.log(`[scheduler] Retrying reminder ${reminder._id} at ${retryAt.toISOString()}`);
      // The scheduler will pick it up on next run since fireAt is in the past
    }

    console.error(`[scheduler] Failed to send reminder ${reminder._id}:`, errorMessage);
  }
}

function getReminderTitle(kind: string): string {
  switch (kind) {
    case 'task': return 'Task reminder';
    case 'event': return 'Event reminder';
    case 'focus': return 'Focus session reminder';
    default: return 'Reminder';
  }
}

function getReminderBody(kind: string, refId: string): string {
  switch (kind) {
    case 'task': return `Don't forget about your task (${refId.slice(-6)})`;
    case 'event': return `Your event is starting soon`;
    case 'focus': return `Time to start your focus session`;
    default: return 'You have a reminder';
  }
}

function getReminderLink(kind: string, refId: string): string {
  switch (kind) {
    case 'task': return `/tasks?task=${refId}`;
    case 'event': return `/calendar?event=${refId}`;
    case 'focus': return `/focus`;
    default: return '/';
  }
}

export function initReminderScheduler(): void {
  if (env.NODE_ENV !== 'test') {
    startReminderScheduler();
  }
}