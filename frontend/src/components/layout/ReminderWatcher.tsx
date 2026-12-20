import { useEffect } from 'react';
import toast from 'react-hot-toast';
import { useAuthStore } from '../../stores/authStore';
import { combineDateTime, todayKey } from '../../lib/dates';
import { useEvents, useTasks } from '../../hooks/queries';

const STORAGE_KEY = 'dayline:reminders-fired';
const TERMINAL_GRACE_MS = 15 * 60 * 1000;

function loadFired(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, number>;
    return typeof parsed === 'object' && parsed ? parsed : {};
  } catch {
    return {};
  }
}

function saveFired(map: Record<string, number>): void {
  const cutoff = Date.now() - 2 * 24 * 60 * 60 * 1000;
  const pruned: Record<string, number> = {};
  for (const [key, timestamp] of Object.entries(map)) {
    if (timestamp >= cutoff) pruned[key] = timestamp;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(pruned));
  } catch {
    // Storage may be unavailable (private mode) — reminders simply re-fire.
  }
}

/**
 * Browser-side reminder watcher for today's events and tasks. Fires once per
 * occurrence as a toast and (when permitted) a system notification.
 */
export function ReminderWatcher() {
  const status = useAuthStore((state) => state.status);
  const settings = useAuthStore((state) => state.settings);
  const today = todayKey();

  const { data: events } = useEvents(
    today,
    today,
    status === 'authenticated' && settings?.notifications.eventReminders !== false,
  );
  const { data: taskData } = useTasks(
    { view: 'today', limit: 100, today },
    status === 'authenticated' && settings?.notifications.taskReminders !== false,
  );

  useEffect(() => {
    if (status !== 'authenticated' || !settings) return undefined;

    const check = () => {
      const now = Date.now();
      const fired = loadFired();
      let changed = false;

      const notify = (key: string, title: string, body: string) => {
        if (fired[key]) return;
        fired[key] = now;
        changed = true;
        toast.custom(
          <div className="flex max-w-sm items-start gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-ink shadow-lift">
            <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent">
              <span aria-hidden="true">⏰</span>
            </span>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold">{title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted">{body}</p>
            </div>
          </div>,
          { duration: 7000 },
        );
        if (
          settings.notifications.browserNotifications &&
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification(`DAYLINE · ${title}`, { body });
          } catch {
            // Some browsers disallow constructing notifications directly.
          }
        }
      };

      if (settings.notifications.eventReminders && events) {
        for (const event of events) {
          if (event.reminderMinutes === null) continue;
          const start = combineDateTime(event.date, event.startTime).getTime();
          const triggerAt = start - event.reminderMinutes * 60_000;
          if (now >= triggerAt && now < start && now - triggerAt < TERMINAL_GRACE_MS) {
            const label =
              event.reminderMinutes === 0
                ? `${event.title} is starting now`
                : `${event.title} starts in ${event.reminderMinutes} min`;
            notify(
              `event:${event.id}:${event.startTime}`,
              'Upcoming event',
              label,
            );
          }
        }
      }

      if (settings.notifications.taskReminders && taskData?.items) {
        for (const task of taskData.items) {
          if (task.status !== 'pending' || !task.reminderAt) continue;
          const triggerAt = new Date(task.reminderAt).getTime();
          if (
            Number.isFinite(triggerAt) &&
            now >= triggerAt &&
            now - triggerAt < TERMINAL_GRACE_MS
          ) {
            notify(`task:${task.id}:${task.reminderAt}`, 'Task reminder', task.title);
          }
        }
      }

      if (changed) saveFired(fired);
    };

    check();
    const interval = window.setInterval(check, 30_000);
    return () => window.clearInterval(interval);
  }, [status, settings, events, taskData]);

  return null;
}
