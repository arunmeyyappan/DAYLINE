import { useNavigate } from 'react-router-dom';
import {
  Bell,
  BellOff,
  CalendarDays,
  CheckSquare,
  Sparkles,
  Timer,
  type LucideIcon,
} from 'lucide-react';
import { relativeTime } from '../../lib/dates';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from '../../hooks/queries';
import type { AppNotification } from '../../types';
import { Popover } from '../ui/Popover';
import { Skeleton } from '../ui/Skeleton';

const TYPE_ICON: Record<AppNotification['type'], LucideIcon> = {
  system: Sparkles,
  focus: Timer,
  task: CheckSquare,
  event: CalendarDays,
};

export function NotificationsBell() {
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();

  const unread = data?.unreadCount ?? 0;
  const items = data?.items ?? [];

  return (
    <Popover
      label="Notifications"
      trigger={<Bell className="h-[18px] w-[18px]" aria-hidden="true" />}
      triggerClassName="h-9 w-9"
      badge={
        unread > 0 ? (
          <span className="pointer-events-none absolute -right-0.5 -top-0.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-danger px-1 text-[10px] font-bold leading-none text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        ) : null
      }
    >
      {(close) => (
        <div>
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-ink">Notifications</p>
              {unread > 0 ? (
                <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[11px] font-semibold text-accent">
                  {unread} new
                </span>
              ) : null}
            </div>
            {unread > 0 ? (
              <button
                type="button"
                onClick={() => markAll.mutate()}
                disabled={markAll.isPending}
                className="rounded-lg px-2 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent/10 disabled:opacity-50"
              >
                Mark all read
              </button>
            ) : null}
          </div>

          <div className="max-h-[360px] overflow-y-auto p-1.5">
            {isLoading ? (
              <div className="space-y-2 p-2">
                {[0, 1, 2].map((index) => (
                  <div key={index} className="flex gap-3">
                    <Skeleton className="h-8 w-8 rounded-xl" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3.5 w-2/3" />
                      <Skeleton className="h-3 w-full" />
                    </div>
                  </div>
                ))}
              </div>
            ) : isError ? (
              <div className="px-3 py-6 text-center">
                <p className="text-[13px] text-muted">
                  Could not load notifications.
                </p>
                <button
                  type="button"
                  onClick={() => void refetch()}
                  className="mt-2 text-xs font-medium text-accent hover:underline"
                >
                  Try again
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center px-4 py-8 text-center">
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-surface2 text-muted">
                  <BellOff className="h-[18px] w-[18px]" />
                </span>
                <p className="mt-3 text-sm font-medium text-ink">You're all caught up</p>
                <p className="mt-1 text-xs text-muted">
                  Milestones and reminders will appear here.
                </p>
              </div>
            ) : (
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const Icon = TYPE_ICON[item.type] ?? Bell;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => {
                          if (!item.read) markRead.mutate(item.id);
                          close();
                          if (item.link) navigate(item.link);
                        }}
                        className="flex w-full items-start gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors hover:bg-surface2"
                      >
                        <span
                          className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl ${
                            item.read
                              ? 'bg-surface2 text-muted'
                              : 'bg-accent/10 text-accent'
                          }`}
                        >
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-start gap-2">
                            <span
                              className={`flex-1 text-[13px] leading-snug ${
                                item.read ? 'text-muted' : 'font-semibold text-ink'
                              }`}
                            >
                              {item.title}
                            </span>
                            {!item.read ? (
                              <span
                                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                                aria-label="Unread"
                              />
                            ) : null}
                          </span>
                          {item.body ? (
                            <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                              {item.body}
                            </span>
                          ) : null}
                          <span className="mt-1 block text-[11px] text-muted/80">
                            {relativeTime(item.createdAt)}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </Popover>
  );
}
