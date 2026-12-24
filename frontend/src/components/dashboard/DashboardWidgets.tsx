import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import {
  ArrowRight,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  Gauge,
  ListChecks,
  MapPin,
  Pause,
  Pin,
  Play,
  Plus,
  SlidersHorizontal,
  Sparkles,
  StickyNote,
  Target,
  Timer,
  Trash2,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { useTimerStore, getRemainingSeconds } from '../../stores/timerStore';
import { useNow } from '../../hooks/useNow';
import {
  useDeleteNote,
  useEvents,
  useFocusStats,
  useNotes,
  useTaskStats,
  useTasks,
} from '../../hooks/queries';
import type { CalendarEvent, Note } from '../../types';
import {
  CATEGORY_META,
  FOCUS_MODE_META,
  formatClock,
  formatMinutes,
  formatTimeRange,
  formatTimeValue,
} from '../../lib/constants';
import {
  addDaysKey,
  formatLongDate,
  parseDateKey,
  relativeTime,
  startOfMonthKey,
} from '../../lib/dates';
import { computeProductivityScore, cn } from '../../lib/utils';
import { buildDailySummaryText } from '../../lib/summary';
import { CardHeader } from '../ui/Card';
import { ProgressRing } from '../ui/ProgressRing';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { Skeleton } from '../ui/Skeleton';
import { Badge } from '../ui/Badge';

/* -------------------------------------------------------------------------- */
/* Shared bits                                                                */
/* -------------------------------------------------------------------------- */

function IconAction({
  label,
  onClick,
  icon: Icon,
  to,
}: {
  label: string;
  onClick?: () => void;
  icon: LucideIcon;
  to?: string;
}) {
  const className =
    'grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-surface2 hover:text-ink';
  if (to) {
    return (
      <Link to={to} aria-label={label} title={label} className={className}>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={className}>
      <Icon className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

function WidgetError({ onRetry, message }: { onRetry: () => void; message?: string }) {
  return (
    <div className="mt-5 rounded-xl border border-danger/25 bg-danger/10 px-4 py-4 text-center">
      <p className="text-[13px] font-medium text-danger">
        {message ?? 'This widget could not load its data.'}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-1.5 text-xs font-semibold text-danger hover:underline"
      >
        Try again
      </button>
    </div>
  );
}

function RingSkeleton({ size = 124 }: { size?: number }) {
  return (
    <div className="mt-5 flex items-center gap-5" aria-hidden="true">
      <Skeleton className="shrink-0 rounded-full" style={{ width: size, height: size }} />
      <div className="flex-1 space-y-3">
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-4/5" />
        <Skeleton className="h-3.5 w-2/3" />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 1. Daily Progress                                                          */
/* -------------------------------------------------------------------------- */

export function ProgressWidget({
  today,
  onAddTask,
}: {
  today: string;
  onAddTask: () => void;
}) {
  const timeFormat = useAuthStore((state) => state.settings?.timeFormat ?? '24h');
  const statsQuery = useTaskStats(today);
  const todayTasks = useTasks({ view: 'today', limit: 6, today });
  const stats = statsQuery.data;

  const upNext = todayTasks.data?.items.find((task) => task.status === 'pending');

  return (
    <section className="card flex h-full flex-col p-5" aria-label="Daily progress">
      <CardHeader
        icon={<ListChecks className="h-[18px] w-[18px]" />}
        title="Daily Progress"
        subtitle={formatLongDate(today)}
        action={<IconAction label="Add a task for today" icon={Plus} onClick={onAddTask} />}
      />

      {statsQuery.isLoading ? (
        <RingSkeleton />
      ) : statsQuery.isError || !stats ? (
        <WidgetError onRetry={() => void statsQuery.refetch()} />
      ) : (
        <>
          <div className="mt-5 flex items-center gap-5">
            <ProgressRing
              value={stats.todayPercent}
              size={124}
              stroke={11}
              ariaLabel={`${stats.todayPercent}% of today's tasks complete`}
            >
              <span className="tnum text-[27px] font-semibold leading-none tracking-[-0.04em] text-ink">
                {stats.todayPercent}
                <span className="ml-0.5 text-sm font-medium text-muted">%</span>
              </span>
              <span className="mt-1 text-[11px] font-medium text-muted">complete</span>
            </ProgressRing>

            <dl className="min-w-0 flex-1 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-2 text-[12.5px] text-muted">
                  <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
                  Completed
                </dt>
                <dd className="tnum text-[15px] font-semibold text-ink">{stats.todayCompleted}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-2 text-[12.5px] text-muted">
                  <Circle className="h-4 w-4 text-warning" aria-hidden="true" />
                  Pending
                </dt>
                <dd className="tnum text-[15px] font-semibold text-ink">{stats.todayPending}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
                <dt className="flex items-center gap-2 text-[12.5px] text-muted">
                  <ListChecks className="h-4 w-4 text-accent" aria-hidden="true" />
                  Due today
                </dt>
                <dd className="tnum text-[15px] font-semibold text-ink">{stats.todayTotal}</dd>
              </div>
            </dl>
          </div>

          {stats.todayTotal === 0 ? (
            <div className="mt-5 flex flex-col items-start gap-2 rounded-xl border border-dashed border-line px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[12.5px] leading-relaxed text-muted">
                No tasks are due today. Give the day a shape with one clear priority.
              </p>
              <Button size="sm" variant="soft" onClick={onAddTask} className="shrink-0">
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Plan a task
              </Button>
            </div>
          ) : upNext ? (
            <div className="mt-5 rounded-xl border border-line bg-surface2/40 px-3.5 py-3">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
                Up next
              </p>
              <p className="mt-1 truncate text-[13px] font-semibold text-ink">{upNext.title}</p>
              <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11.5px] text-muted">
                <span className="capitalize">{upNext.priority} priority</span>
                <span aria-hidden="true">·</span>
                <span>{CATEGORY_META[upNext.category].label}</span>
                {upNext.dueTime ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{formatTimeValue(upNext.dueTime, timeFormat)}</span>
                  </>
                ) : null}
              </p>
            </div>
          ) : (
            <div className="mt-5 flex items-center gap-2 rounded-xl border border-success/25 bg-success/10 px-3.5 py-3 text-[12.5px] font-medium text-success">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              All caught up for today
            </div>
          )}
        </>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Today's Schedule                                                         */
/* -------------------------------------------------------------------------- */

export function ScheduleWidget({
  today,
  onAddEvent,
  onEditEvent,
}: {
  today: string;
  onAddEvent: () => void;
  onEditEvent: (event: CalendarEvent) => void;
}) {
  const timeFormat = useAuthStore((state) => state.settings?.timeFormat ?? '24h');
  const eventsQuery = useEvents(today, today);
  const events = eventsQuery.data ?? [];

  const allDay = events.filter((e) => e.allDay);
  const timed = events.filter((e) => !e.allDay).sort((a, b) => (a.startTime ?? '').localeCompare(b.startTime ?? ''));

  return (
    <section className="card flex h-full flex-col p-5" aria-label="Today's schedule">
      <CardHeader
        icon={<CalendarClock className="h-[18px] w-[18px]" />}
        title="Today's Schedule"
        subtitle={formatLongDate(today)}
        action={<IconAction label="Add an event" icon={CalendarPlus} onClick={onAddEvent} />}
      />

      {eventsQuery.isLoading ? (
        <div className="mt-5 space-y-3" aria-hidden="true">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : eventsQuery.isError ? (
        <WidgetError onRetry={() => void eventsQuery.refetch()} />
      ) : allDay.length === 0 && timed.length === 0 ? (
        <div className="mt-5 flex flex-col items-start gap-2 rounded-xl border border-dashed border-line px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[12.5px] leading-relaxed text-muted">
            Your schedule is clear. Add an event to give the day structure.
          </p>
          <Button size="sm" variant="soft" onClick={onAddEvent} className="shrink-0">
            <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Add event
          </Button>
        </div>
      ) : (
        <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
          {allDay.length > 0 && (
            <div className="space-y-2">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">All day</p>
              {allDay.map((event) => (
                <button
                  key={event.id}
                  type="button"
                  onClick={() => onEditEvent(event)}
                  className="w-full flex items-center gap-2.5 rounded-xl border border-line bg-surface2/40 px-3 py-2.5 text-left transition-colors hover:border-line-strong hover:bg-surface2/60"
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: CATEGORY_META[event.category].color }} />
                  <span className="truncate text-[13px] font-medium text-ink">{event.title}</span>
                </button>
              ))}
            </div>
          )}

          {timed.length > 0 && (
            <div className="space-y-2">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">Timed</p>
              {timed.map((event) => (
                <button
                  key={event.id}
                  type="button"
                  onClick={() => onEditEvent(event)}
                  className="w-full flex items-center gap-2.5 rounded-xl border border-line bg-surface2/40 px-3 py-2.5 text-left transition-colors hover:border-line-strong hover:bg-surface2/60"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: CATEGORY_META[event.category].color }} />
                    <span className="tnum text-[12px] font-medium text-muted">
                      {formatTimeRange(event.startTime, event.endTime, timeFormat)}
                    </span>
                  </div>
                  <span className="truncate text-[13px] font-medium text-ink">{event.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Focus Timer                                                             */
/* -------------------------------------------------------------------------- */

export function TimerWidget() {
  const { status, mode, durationSec, endsAt, pausedRemainingSec, start, pause, resume, reset } = useTimerStore();
  const now = useNow(1000);
  const remaining = getRemainingSeconds({ status, durationSec, endsAt, pausedRemainingSec }, now);
  const progress = durationSec > 0 ? 1 - remaining / durationSec : 0;

  const label = FOCUS_MODE_META[mode];
  const statusText =
    status === 'running'
      ? 'Running'
      : status === 'paused'
        ? 'Paused'
        : 'Ready';

  return (
    <section className="card flex h-full flex-col p-5" aria-label="Focus timer">
      <CardHeader
        icon={<Timer className="h-[18px] w-[18px]" />}
        title="Focus Timer"
        subtitle={statusText}
      />

      <div className="mt-5 flex items-center justify-center">
        <ProgressRing
          value={Math.round(progress * 100)}
          size={140}
          stroke={12}
          ariaLabel={`${Math.round(progress * 100)}% complete`}
        >
          <span className="tnum text-[34px] font-semibold leading-none tracking-[-0.03em] text-ink">
            {formatClock(remaining)}
          </span>
        </ProgressRing>
      </div>

      <div className="mt-5 flex flex-col items-center gap-2">
        <p className="text-[13px] font-semibold text-ink">{label.label}</p>
        <p className="text-[11.5px] text-muted">{label.blurb}</p>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        {status === 'idle' ? (
          <Button size="lg" onClick={() => start()} className="w-full sm:w-auto">
            <Play className="h-4 w-4" aria-hidden="true" />
            Start
          </Button>
        ) : status === 'running' ? (
          <Button size="lg" variant="secondary" onClick={pause} className="w-full sm:w-auto">
            <Pause className="h-4 w-4" aria-hidden="true" />
            Pause
          </Button>
        ) : (
          <Button size="lg" onClick={resume} className="w-full sm:w-auto">
            <Play className="h-4 w-4" aria-hidden="true" />
            Resume
          </Button>
        )}
        {(status === 'running' || status === 'paused') && (
          <Button size="lg" variant="ghost" onClick={reset} className="w-full sm:w-auto">
            <span className="hidden sm:inline">Cancel</span>
            <span className="sm:hidden"><Trash2 className="h-4 w-4" aria-hidden="true" /></span>
          </Button>
        )}
      </div>

      <Link
        to="/focus"
        className="mt-4 block text-center text-[12px] font-medium text-accent hover:underline"
      >
        Open Focus Room for more controls
      </Link>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Daily Productivity                                                       */
/* -------------------------------------------------------------------------- */

function MiniStat({ label, value, icon: Icon, tone, stacked = false }: { label: string; value: string; icon: LucideIcon; tone: 'accent' | 'success' | 'warning' | 'danger'; stacked?: boolean }) {
  const tones = {
    accent: 'bg-accent/10 text-accent',
    success: 'bg-success/10 text-success',
    warning: 'bg-warning/10 text-warning',
    danger: 'bg-danger/10 text-danger',
  } as const;
  return (
    <div
      className={cn(
        'flex min-w-0 items-center rounded-xl border border-line bg-surface2/30 py-2.5',
        stacked ? 'flex-col gap-1.5 px-2 text-center' : 'gap-2 px-2.5',
      )}
    >
      <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg', tones[tone])}>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className={cn('min-w-0', stacked ? 'w-full' : 'flex-1')}>
        <p className="tnum text-[16px] font-semibold leading-tight text-ink">{value}</p>
        <p className="text-[11px] leading-snug text-muted">{label}</p>
      </div>
    </div>
  );
}

function scoreMeta(score: number): { label: string; tone: 'success' | 'accent' | 'warning' | 'danger' | 'neutral' } {
  if (score >= 80) return { label: 'Excellent', tone: 'success' };
  if (score >= 60) return { label: 'Good', tone: 'accent' };
  if (score >= 40) return { label: 'Fair', tone: 'warning' };
  if (score >= 20) return { label: 'Low', tone: 'danger' };
  return { label: 'Very low', tone: 'neutral' };
}

export function ProductivityWidget({ today }: { today: string }) {
  const statsQuery = useTaskStats(today);
  const focusQuery = useFocusStats(today);
  const stats = statsQuery.data;
  const focus = focusQuery.data;

  const score = stats && focus ? computeProductivityScore({
    tasksDue: stats.todayTotal,
    tasksCompleted: stats.todayCompleted,
    focusMinutes: focus.todayMinutes,
    goalMinutes: focus.goalMinutes,
  }) : 0;
  const { label, tone } = scoreMeta(score);

  return (
    <section className="card flex h-full flex-col p-5" aria-label="Daily productivity">
      <CardHeader
        icon={<Gauge className="h-[18px] w-[18px]" />}
        title="Daily Productivity"
        subtitle={formatLongDate(today)}
      />

      {statsQuery.isLoading || focusQuery.isLoading ? (
        <div className="mt-5 space-y-3" aria-hidden="true">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : statsQuery.isError || focusQuery.isError ? (
        <WidgetError onRetry={() => { void statsQuery.refetch(); void focusQuery.refetch(); }} />
      ) : (
        <>
          <div className="mt-4 flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <span className={cn('grid h-12 w-12 place-items-center rounded-xl', { 'bg-accent/10 text-accent': tone === 'accent', 'bg-success/10 text-success': tone === 'success', 'bg-warning/10 text-warning': tone === 'warning', 'bg-danger/10 text-danger': tone === 'danger', 'bg-surface2 text-muted': tone === 'neutral' })}>
                <Gauge className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <p className="tnum text-[28px] font-semibold leading-none tracking-[-0.03em] text-ink">{score}</p>
                <p className="text-[12px] font-medium text-muted">{label} productivity</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <MiniStat label="Focus time" value={formatMinutes(focus?.todayMinutes ?? 0)} icon={Timer} tone="accent" stacked />
              <MiniStat label="Sessions" value={String(focus?.todaySessions ?? 0)} icon={Sparkles} tone="success" stacked />
              <MiniStat label="Tasks done" value={String(stats?.todayCompleted ?? 0)} icon={CheckCircle2} tone="success" stacked />
            </div>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2">
            <MiniStat label="Due today" value={String(stats?.todayTotal ?? 0)} icon={ListChecks} tone="accent" />
            <MiniStat label="Completed" value={String(stats?.todayCompleted ?? 0)} icon={CheckCircle2} tone="success" />
            <MiniStat label="Pending" value={String(stats?.todayPending ?? 0)} icon={Circle} tone="warning" />
            <MiniStat label="Streak" value={`${focus?.currentStreak ?? 0} days`} icon={Flame} tone="danger" />
          </div>
        </>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. Upcoming Activities                                                      */
/* -------------------------------------------------------------------------- */

export function UpcomingWidget({
  today,
  onAddEvent,
  onEditEvent,
}: {
  today: string;
  onAddEvent: () => void;
  onEditEvent: (event: CalendarEvent) => void;
}) {
  const timeFormat = useAuthStore((state) => state.settings?.timeFormat ?? '24h');
  const eventsQuery = useEvents(today, addDaysKey(today, 13));
  const events = eventsQuery.data ?? [];

  const upcoming = events
    .filter((e) => !(e.allDay && e.date === today))
    .sort((a, b) => {
      if (a.allDay && !b.allDay) return -1;
      if (!a.allDay && b.allDay) return 1;
      if (a.allDay && b.allDay) return a.date.localeCompare(b.date);
      return (a.startTime ?? '').localeCompare(b.startTime ?? '');
    })
    .slice(0, 6);

  return (
    <section className="card flex h-full flex-col p-5" aria-label="Upcoming activities">
      <CardHeader
        icon={<MapPin className="h-[18px] w-[18px]" />}
        title="Upcoming Activities"
        subtitle="Next 14 days"
        action={<IconAction label="Add an event" icon={CalendarPlus} onClick={onAddEvent} />}
      />

      {eventsQuery.isLoading ? (
        <div className="mt-5 space-y-3" aria-hidden="true">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : eventsQuery.isError ? (
        <WidgetError onRetry={() => void eventsQuery.refetch()} />
      ) : upcoming.length === 0 ? (
        <div className="mt-5 flex flex-col items-start gap-2 rounded-xl border border-dashed border-line px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[12.5px] leading-relaxed text-muted">
            No upcoming events. Schedule something to see it here.
          </p>
          <Button size="sm" variant="soft" onClick={onAddEvent} className="shrink-0">
            <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Add event
          </Button>
        </div>
      ) : (
        <ul className="mt-4 flex flex-1 flex-col gap-2">
          {upcoming.map((event) => (
            <li key={event.id} className="group relative rounded-xl border border-line bg-surface2/40 transition-colors hover:border-line-strong hover:bg-surface2/60">
              <button
                type="button"
                onClick={() => onEditEvent(event)}
                className="block w-full rounded-xl px-3 py-2.5 text-left pr-11"
              >
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: CATEGORY_META[event.category].color }} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-ink">{event.title}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
                      {event.allDay ? (
                        <>
                          <CalendarDays className="h-3 w-3" aria-hidden="true" />
                          <span>{formatLongDate(event.date)}</span>
                        </>
                      ) : (
                        <>
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          <span>{formatLongDate(event.date)} · {formatTimeRange(event.startTime!, event.endTime!, timeFormat)}</span>
                        </>
                      )}
                    </p>
                  </div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 6. Quick Actions                                                            */
/* -------------------------------------------------------------------------- */

export function QuickActionsWidget({
  onAddTask,
  onAddEvent,
  onAddNote,
  onCustomize,
}: {
  onAddTask: () => void;
  onAddEvent: () => void;
  onAddNote: () => void;
  onCustomize: () => void;
}) {
  const actions = [
    { label: 'Add task', icon: Plus, onClick: onAddTask, color: 'accent' },
    { label: 'Add event', icon: CalendarPlus, onClick: onAddEvent, color: 'success' },
    { label: 'Add note', icon: StickyNote, onClick: onAddNote, color: 'warning' },
    { label: 'Start focus', icon: Zap, onClick: () => {}, color: 'danger' },
    { label: 'Customize', icon: SlidersHorizontal, onClick: onCustomize, color: 'neutral' },
  ];

  return (
    <section className="card flex h-full flex-col p-5" aria-label="Quick actions">
      <CardHeader
        icon={<ArrowRight className="h-[18px] w-[18px]" />}
        title="Quick Actions"
        subtitle="Common shortcuts at your fingertips"
      />

      <div className="mt-4 grid grid-cols-3 gap-2">
        {actions.map((action) => (
          <button
            key={action.label}
            type="button"
            onClick={action.onClick}
            className={cn(
              'flex min-w-0 flex-col items-center gap-1.5 rounded-2xl border border-line bg-surface2/40 px-2 py-3 text-center transition-colors hover:border-line-strong hover:bg-surface2/60',
              action.color === 'accent' && 'hover:border-accent/50',
              action.color === 'success' && 'hover:border-success/50',
              action.color === 'warning' && 'hover:border-warning/50',
              action.color === 'danger' && 'hover:border-danger/50',
            )}
          >
            <span className={cn('grid h-9 w-9 place-items-center rounded-xl', {
              'bg-accent/10 text-accent': action.color === 'accent',
              'bg-success/10 text-success': action.color === 'success',
              'bg-warning/10 text-warning': action.color === 'warning',
              'bg-danger/10 text-danger': action.color === 'danger',
              'bg-surface2 text-muted': action.color === 'neutral',
            })}>
              <action.icon className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <span className="text-[12px] font-medium text-ink">{action.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 7. Daily Summary                                                            */
/* -------------------------------------------------------------------------- */

export function SummaryWidget({ today }: { today: string }) {
  const taskQuery = useTaskStats(today);
  const focusQuery = useFocusStats(today);
  const eventsQuery = useEvents(today, today);
  const now = useNow(60_000);

  const loading = taskQuery.isLoading || focusQuery.isLoading || eventsQuery.isLoading;
  const failed = taskQuery.isError || focusQuery.isError || eventsQuery.isError;
  const stats = taskQuery.data;
  const focus = focusQuery.data;
  const events = eventsQuery.data ?? [];

  const score =
    stats && focus
      ? computeProductivityScore({
          tasksDue: stats.todayTotal,
          tasksCompleted: stats.todayCompleted,
          focusMinutes: focus.todayMinutes,
          goalMinutes: focus.goalMinutes,
        })
      : 0;

  return (
    <section
      className="card relative flex h-full flex-col overflow-hidden p-5 sm:p-6"
      aria-label="Daily summary"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full opacity-60"
        style={{
          background: 'radial-gradient(circle, rgb(var(--accent) / 0.18), transparent 68%)',
        }}
      />
      <div className="relative">
        <CardHeader
          icon={<Sparkles className="h-[18px] w-[18px]" />}
          title="Daily Summary"
          subtitle={`${formatLongDate(today)} · generated from today's recorded activity`}
        />

        {loading ? (
          <div className="mt-4 space-y-2.5" aria-hidden="true">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-3/5" />
          </div>
        ) : failed || !stats || !focus ? (
          <WidgetError
            message="Your summary couldn't be generated right now."
            onRetry={() => {
              void taskQuery.refetch();
              void focusQuery.refetch();
              void eventsQuery.refetch();
            }}
          />
        ) : (
          <>
            <p className="mt-4 max-w-4xl text-[14px] leading-relaxed text-ink/85">
              {buildDailySummaryText({
                stats,
                focus,
                events,
                score,
                now,
              })}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Badge tone="accent">
                <Gauge className="h-3 w-3" aria-hidden="true" />
                Score {score}/100
              </Badge>
              <Badge tone="neutral">
                <Timer className="h-3 w-3" aria-hidden="true" />
                {formatMinutes(focus.todayMinutes)} focused
              </Badge>
              <Badge tone="neutral">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                {stats.todayCompleted}/{stats.todayTotal} tasks due
              </Badge>
              <Badge tone="neutral">
                <Flame className="h-3 w-3" aria-hidden="true" />
                {focus.currentStreak}-day streak
              </Badge>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 8. Notes                                                                   */
/* -------------------------------------------------------------------------- */

export function NotesWidget({
  onAddNote,
  onEditNote,
  onRequestDelete,
}: {
  onAddNote: () => void;
  onEditNote: (note: Note) => void;
  onRequestDelete: (note: Note) => void;
}) {
  const { data, isLoading, isError, refetch } = useNotes(4);
  const deleting = useDeleteNote();
  const notes = data?.items ?? [];

  return (
    <section className="card flex h-full flex-col p-5" aria-label="Notes">
      <CardHeader
        icon={<StickyNote className="h-[18px] w-[18px]" />}
        title="Notes"
        subtitle={
          data && data.pagination.total > 0
            ? `${data.pagination.total} note${data.pagination.total === 1 ? '' : 's'} · pinned first`
            : 'Quick thoughts, kept close'
        }
        action={<IconAction label="Add a note" icon={Plus} onClick={onAddNote} />}
      />

      {isLoading ? (
        <div className="mt-5 space-y-3" aria-hidden="true">
          <Skeleton className="h-16 rounded-2xl" />
          <Skeleton className="h-16 rounded-2xl" />
        </div>
      ) : isError ? (
        <WidgetError onRetry={() => void refetch()} />
      ) : notes.length === 0 ? (
        <EmptyState
          compact
          className="mt-5 flex-1"
          icon={StickyNote}
          title="No notes yet"
          description="Capture an idea, a meeting takeaway or a reminder for later."
          action={
            <Button size="sm" variant="soft" onClick={onAddNote}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New note
            </Button>
          }
        />
      ) : (
        <ul className="mt-4 flex flex-1 flex-col gap-2">
          {notes.map((note) => (
            <li
              key={note.id}
              className="group relative rounded-2xl border border-line bg-surface2/30 transition-colors hover:border-line-strong hover:bg-surface2/60"
            >
              <button
                type="button"
                onClick={() => onEditNote(note)}
                className="block w-full rounded-2xl p-3.5 pr-11 text-left"
              >
                <span className="flex items-center gap-1.5">
                  {note.pinned ? (
                    <Pin
                      className="h-3.5 w-3.5 shrink-0 fill-accent text-accent"
                      aria-label="Pinned"
                    />
                  ) : null}
                  <span className="truncate text-[13.5px] font-semibold text-ink">
                    {note.title || 'Untitled note'}
                  </span>
                </span>
                <span className="mt-1 line-clamp-2 whitespace-pre-line break-words text-[12.5px] leading-relaxed text-muted">
                  {note.content}
                </span>
                <span className="mt-1.5 block text-[11px] text-muted/80">
                  {relativeTime(note.updatedAt)}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onRequestDelete(note)}
                disabled={deleting.isPending && deleting.variables === note.id}
                aria-label={`Delete note: ${note.title || 'Untitled note'}`}
                title="Delete note"
                className="absolute right-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-lg text-muted/70 transition-colors hover:bg-danger/10 hover:text-danger disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {notes.length > 0 ? (
        <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
          <span className="text-[11.5px] text-muted">
            Showing your {notes.length} most recent note{notes.length === 1 ? '' : 's'}
          </span>
          <button
            type="button"
            onClick={onAddNote}
            className="text-[12px] font-semibold text-accent hover:underline"
          >
            New note
          </button>
        </div>
      ) : null}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 9. Mini Calendar                                                            */
/* -------------------------------------------------------------------------- */

export function MiniCalendarWidget({ today }: { today: string }) {
  const { data: events, isLoading, isError, refetch } = useEvents(
    startOfMonthKey(today),
    addDaysKey(startOfMonthKey(today), 41),
  );
  const settings = useAuthStore((state) => state.settings);
  const weekStartsOn: 0 | 1 = settings?.weekStartsOn === 0 ? 0 : 1;
  const monthStart = startOfMonthKey(today);
  const monthDate = parseDateKey(monthStart);
  const daysInMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate();
  const firstDayOfWeek = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1).getDay();
  const offset = (firstDayOfWeek - weekStartsOn + 7) % 7;

  const eventDays = new Set(events?.filter((e) => !e.allDay).map((e) => e.date) ?? []);
  const allDayEventDays = new Set(events?.filter((e) => e.allDay).map((e) => e.date) ?? []);

  if (isLoading) {
    return (
      <section className="card flex h-full flex-col p-5" aria-label="Mini calendar">
        <CardHeader icon={<CalendarDays className="h-[18px] w-[18px]" />} title="Mini Calendar" subtitle={format(monthDate, 'MMMM yyyy')} />
        <div className="mt-4 flex-1" aria-hidden="true">
          <Skeleton className="h-full w-full" />
        </div>
      </section>
    );
  }

  if (isError) {
    return (
      <section className="card flex h-full flex-col p-5" aria-label="Mini calendar">
        <CardHeader icon={<CalendarDays className="h-[18px] w-[18px]" />} title="Mini Calendar" subtitle={format(monthDate, 'MMMM yyyy')} />
        <WidgetError onRetry={() => void refetch()} message="Could not load calendar." />
      </section>
    );
  }

  const weeks = Math.ceil((offset + daysInMonth) / 7);

  return (
    <section className="card flex h-full flex-col p-5" aria-label="Mini calendar">
      <CardHeader icon={<CalendarDays className="h-[18px] w-[18px]" />} title="Mini Calendar" subtitle={format(monthDate, 'MMMM yyyy')} />
      <div className="mt-4 flex-1 min-w-0">
        <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] font-medium text-muted mb-1">
          {Array.from({ length: 7 }).map((_, i) => {
            const day = (weekStartsOn + i) % 7;
            return <div key={day}>{format(new Date(2024, 0, 7 + day), 'EEE').slice(0, 1)}</div>;
          })}
        </div>
        <div className="grid grid-cols-7 gap-0.5">
          {Array.from({ length: weeks * 7 }).map((_, index) => {
            const dayNumber = index - offset + 1;
            if (dayNumber < 1 || dayNumber > daysInMonth) {
              return <div key={index} className="aspect-square" />;
            }
            const dateStr = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, '0')}-${String(dayNumber).padStart(2, '0')}`;
            const isToday = dateStr === today;
            const hasEvent = eventDays.has(dateStr);
            const hasAllDay = allDayEventDays.has(dateStr);
            return (
              <button
                key={dateStr}
                type="button"
                className={cn(
                  'relative aspect-square rounded-lg flex items-center justify-center text-[12px] font-medium transition-colors',
                  isToday && 'bg-accent text-white',
                  hasEvent && 'bg-accent/10 text-accent',
                  hasAllDay && !hasEvent && 'bg-success/10 text-success',
                  !hasEvent && !hasAllDay && !isToday && 'text-muted hover:bg-surface2',
                )}
                aria-label={format(parseDateKey(dateStr), 'EEEE, d MMMM yyyy')}
              >
                {dayNumber}
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2 text-[11px] text-muted">
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded bg-accent" /> Events</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded bg-success" /> All-day</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded bg-accent" /> Today</span>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 10. Goal Progress                                                           */
/* -------------------------------------------------------------------------- */

export function GoalsWidget({ today }: { today: string }) {
  const focusQuery = useFocusStats(today);
  const settings = useAuthStore((state) => state.settings);
  const dailyGoal = settings?.dailyFocusGoalMinutes ?? 120;
  const weeklyGoal = settings?.weeklyFocusGoalMinutes ?? 600;
  const todayMinutes = focusQuery.data?.todayMinutes ?? 0;
  const weekMinutes = focusQuery.data?.weekMinutes ?? 0;
  const currentStreak = focusQuery.data?.currentStreak ?? 0;
  const dailyPercent = dailyGoal > 0 ? Math.min(100, Math.round((todayMinutes / dailyGoal) * 100)) : 0;
  const weeklyPercent = weeklyGoal > 0 ? Math.min(100, Math.round((weekMinutes / weeklyGoal) * 100)) : 0;

  return (
    <section className="card flex h-full flex-col p-5" aria-label="Goal progress">
      <CardHeader
        icon={<Target className="h-[18px] w-[18px]" />}
        title="Goal Progress"
        subtitle={formatLongDate(today)}
      />
      <div className="mt-4 flex-1 space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-muted">Daily focus goal</span>
            <span className="tnum font-semibold text-ink">{formatMinutes(todayMinutes)} / {formatMinutes(dailyGoal)}</span>
          </div>
          <div className="h-2 w-full rounded-full bg-surface2 overflow-hidden">
            <div
              className="h-full rounded-full bg-accent transition-all duration-300"
              style={{ width: `${dailyPercent}%` }}
            />
          </div>
          <p className="text-[11px] text-muted">{dailyPercent}% complete</p>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-muted">Weekly focus goal</span>
            <span className="tnum font-semibold text-ink">{formatMinutes(weekMinutes)} / {formatMinutes(weeklyGoal)}</span>
          </div>
          <div className="h-2 w-full rounded-full bg-surface2 overflow-hidden">
            <div
              className="h-full rounded-full bg-success transition-all duration-300"
              style={{ width: `${weeklyPercent}%` }}
            />
          </div>
          <p className="text-[11px] text-muted">{weeklyPercent}% complete</p>
        </div>
        <div className="pt-2 border-t border-line">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <Flame className="h-4 w-4 text-danger" aria-hidden="true" />
              <span className="text-[12px] font-semibold text-ink">{currentStreak}</span>
            </div>
            <span className="text-[12px] text-muted">day streak</span>
            {focusQuery.data?.bestStreak && (
              <span className="ml-auto text-[11px] text-muted">Best: {focusQuery.data.bestStreak} days</span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}