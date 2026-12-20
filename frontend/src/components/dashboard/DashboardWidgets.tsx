import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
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
import type { CalendarEvent, Note, TaskStats as TaskStatsType } from '../../types';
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
  combineDateTime,
  describeDue,
  describeRemaining,
  formatDay,
  formatLongDate,
  minutesSinceMidnight,
  relativeTime,
  timeToMinutesValue,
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
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              Everything due today is complete. Enjoy the momentum.
            </div>
          )}
        </>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Today's Schedule                                                        */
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
  const { data: events, isLoading, isError, refetch } = useEvents(today, today);
  const now = useNow(30_000);
  const nowMinutes = minutesSinceMidnight(new Date(now));

  const sorted = [...(events ?? [])].sort((a, b) => a.startTime.localeCompare(b.startTime));
  const current = sorted.find(
    (event) => timeToMinutesValue(event.startTime) <= nowMinutes && nowMinutes < timeToMinutesValue(event.endTime),
  );
  const upcoming = sorted.filter((event) => timeToMinutesValue(event.startTime) > nowMinutes);
  const next = upcoming[0];
  const later = upcoming.slice(1, 3);
  const remainingCount = upcoming.length - (next ? 1 : 0) - later.length;

  return (
    <section className="card flex h-full flex-col p-5" aria-label="Today's schedule">
      <CardHeader
        icon={<CalendarDays className="h-[18px] w-[18px]" />}
        title="Today's Schedule"
        subtitle={formatLongDate(today)}
        action={<IconAction label="Add an event today" icon={CalendarPlus} onClick={onAddEvent} />}
      />

      {isLoading ? (
        <div className="mt-5 space-y-3" aria-hidden="true">
          <Skeleton className="h-20 rounded-2xl" />
          <Skeleton className="h-14 rounded-2xl" />
          <Skeleton className="h-10 rounded-xl" />
        </div>
      ) : isError ? (
        <WidgetError onRetry={() => void refetch()} />
      ) : sorted.length === 0 ? (
        <EmptyState
          compact
          className="mt-5 flex-1"
          icon={CalendarDays}
          title="Nothing scheduled today"
          description="A blank calendar is an invitation. Block time for what matters."
          action={
            <Button size="sm" variant="soft" onClick={onAddEvent}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add event
            </Button>
          }
        />
      ) : (
        <div className="mt-5 flex flex-1 flex-col gap-2.5">
          {current ? (
            <button
              type="button"
              onClick={() => onEditEvent(current)}
              className="rounded-2xl border border-accent/30 bg-accent/[0.07] p-3.5 text-left transition-colors hover:bg-accent/[0.11]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-accent">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent" />
                  </span>
                  Happening now
                </span>
                <span className="tnum text-[11.5px] font-medium text-accent">
                  Ends in {describeRemaining(combineDateTime(current.date, current.endTime), new Date(now))}
                </span>
              </div>
              <p className="mt-2 break-words text-[14px] font-semibold text-ink">{current.title}</p>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {formatTimeRange(current.startTime, current.endTime, timeFormat)}
                </span>
                {current.location ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" aria-hidden="true" />
                    {current.location}
                  </span>
                ) : null}
              </p>
            </button>
          ) : null}

          {next ? (
            <button
              type="button"
              onClick={() => onEditEvent(next)}
              className="rounded-2xl border border-line bg-surface2/40 p-3.5 text-left transition-colors hover:border-line-strong"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
                  Up next
                </span>
                <span className="tnum text-[11.5px] font-medium text-accent">
                  Starts in {describeRemaining(combineDateTime(next.date, next.startTime), new Date(now))}
                </span>
              </div>
              <p className="mt-2 break-words text-[14px] font-semibold text-ink">{next.title}</p>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {formatTimeRange(next.startTime, next.endTime, timeFormat)}
                </span>
                <span
                  className="inline-flex items-center gap-1"
                  style={{ color: CATEGORY_META[next.category].color }}
                >
                  {CATEGORY_META[next.category].label}
                </span>
              </p>
            </button>
          ) : null}

          {!current && !next ? (
            <div className="rounded-2xl border border-line bg-surface2/40 px-3.5 py-3 text-[12.5px] text-muted">
              Today&apos;s events are done. The rest of the evening is yours.
            </div>
          ) : null}

          {later.length > 0 ? (
            <ul className="space-y-1.5">
              {later.map((event) => (
                <li key={event.id}>
                  <button
                    type="button"
                    onClick={() => onEditEvent(event)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-surface2"
                  >
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: CATEGORY_META[event.category].color }}
                    />
                    <span className="tnum shrink-0 text-[12px] font-medium text-ink">
                      {formatTimeValue(event.startTime, timeFormat)}
                    </span>
                    <span className="truncate text-[12.5px] text-muted">{event.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="mt-auto flex items-center justify-between gap-2 pt-2">
            <span className="text-[11.5px] text-muted">
              {remainingCount > 0
                ? `+${remainingCount} more later today`
                : `${sorted.length} event${sorted.length === 1 ? '' : 's'} today`}
            </span>
            <Link
              to={`/calendar?date=${today}`}
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-accent hover:underline"
            >
              Open calendar
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Focus Timer (mini)                                                      */
/* -------------------------------------------------------------------------- */

export function TimerWidget() {
  const status = useTimerStore((state) => state.status);
  const mode = useTimerStore((state) => state.mode);
  const durationSec = useTimerStore((state) => state.durationSec);
  const endsAt = useTimerStore((state) => state.endsAt);
  const pausedRemainingSec = useTimerStore((state) => state.pausedRemainingSec);
  const busy = useTimerStore((state) => state.busy);
  const pause = useTimerStore((state) => state.pause);
  const resume = useTimerStore((state) => state.resume);

  const now = useNow(1000, status === 'running');
  const remaining = getRemainingSeconds(
    { status, endsAt, pausedRemainingSec, durationSec },
    now,
  );
  const progress =
    status === 'idle' || durationSec <= 0
      ? 0
      : Math.max(0, Math.min(100, (1 - remaining / durationSec) * 100));
  const meta = FOCUS_MODE_META[mode];

  return (
    <section className="card flex h-full flex-col p-5" aria-label="Focus timer">
      <CardHeader
        icon={<Timer className="h-[18px] w-[18px]" />}
        title="Focus Timer"
        subtitle={status === 'idle' ? 'Ready when you are' : meta.label}
        action={<IconAction label="Open Focus Room" icon={ArrowRight} to="/focus" />}
      />

      <div className="mt-5 flex flex-1 flex-col items-center">
        <ProgressRing
          value={progress}
          size={148}
          stroke={10}
          color={mode === 'focus' ? 'rgb(var(--accent))' : 'rgb(var(--success))'}
          ariaLabel={`Focus timer: ${Math.round(progress)}% elapsed`}
        >
          <span className="tnum text-[27px] font-semibold leading-none tracking-[-0.03em] text-ink">
            {formatClock(status === 'idle' ? durationSec : remaining)}
          </span>
          <span
            className={cn(
              'mt-1.5 text-[11px] font-medium',
              status === 'paused' ? 'text-warning' : 'text-muted',
            )}
          >
            {status === 'running' ? meta.shortLabel : status === 'paused' ? 'Paused' : 'Ready'}
          </span>
        </ProgressRing>

        <div className="mt-5 flex w-full flex-wrap items-center justify-center gap-2">
          {status === 'idle' ? (
            <Link to="/focus?autostart=1" className="w-full sm:w-auto">
              <Button className="w-full sm:w-auto">
                <Play className="h-4 w-4" aria-hidden="true" />
                Start focus
              </Button>
            </Link>
          ) : status === 'running' ? (
            <>
              <Button variant="secondary" onClick={() => void pause()} loading={busy}>
                <Pause className="h-4 w-4" aria-hidden="true" />
                Pause
              </Button>
              <Link to="/focus">
                <Button variant="soft">
                  Open room
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
            </>
          ) : (
            <>
              <Button onClick={() => void resume()} loading={busy}>
                <Play className="h-4 w-4" aria-hidden="true" />
                Resume
              </Button>
              <Link to="/focus">
                <Button variant="secondary">Open room</Button>
              </Link>
            </>
          )}
        </div>

        <p className="mt-4 text-center text-[11.5px] leading-relaxed text-muted">
          Sessions are saved to your account in real time. Reloading the page or
          switching tabs won&apos;t lose your progress.
        </p>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Daily Productivity                                                      */
/* -------------------------------------------------------------------------- */

function MiniStat({
  icon: Icon,
  label,
  value,
  sub,
  tone = 'accent',
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  sub?: string;
  tone?: 'accent' | 'success' | 'warning' | 'danger';
}) {
  const tones = {
    accent: 'bg-accent/10 text-accent',
    success: 'bg-success/10 text-success',
    warning: 'bg-warning/10 text-warning',
    danger: 'bg-danger/10 text-danger',
  } as const;
  return (
    <div className="rounded-xl border border-line bg-surface2/40 p-3">
      <div className="flex items-center gap-2">
        <span className={cn('grid h-7 w-7 shrink-0 place-items-center rounded-lg', tones[tone])}>
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <span className="text-[11px] font-medium text-muted">{label}</span>
      </div>
      <p className="tnum mt-2 text-[18px] font-semibold leading-none tracking-[-0.02em] text-ink">
        {value}
      </p>
      {sub ? <p className="mt-1 text-[11px] text-muted">{sub}</p> : null}
    </div>
  );
}

function scoreMeta(score: number): { label: string; tone: 'success' | 'accent' | 'warning' | 'neutral' } {
  if (score >= 80) return { label: 'Excellent', tone: 'success' };
  if (score >= 60) return { label: 'On track', tone: 'accent' };
  if (score >= 35) return { label: 'Building', tone: 'warning' };
  return { label: 'Getting started', tone: 'neutral' };
}

export function ProductivityWidget({ today }: { today: string }) {
  const taskQuery = useTaskStats(today);
  const focusQuery = useFocusStats(today);

  const loading = taskQuery.isLoading || focusQuery.isLoading;
  const failed = taskQuery.isError || focusQuery.isError;
  const stats: TaskStatsType | undefined = taskQuery.data;
  const focus = focusQuery.data;

  const score =
    stats && focus
      ? computeProductivityScore({
          tasksDue: stats.todayTotal,
          tasksCompleted: stats.todayCompleted,
          focusMinutes: focus.todayMinutes,
          goalMinutes: focus.goalMinutes,
        })
      : 0;
  const meta = scoreMeta(score);
  const badgeTone = meta.tone === 'neutral' ? 'neutral' : meta.tone;

  return (
    <section className="card flex h-full flex-col p-5" aria-label="Daily productivity">
      <CardHeader
        icon={<Gauge className="h-[18px] w-[18px]" />}
        title="Daily Productivity"
        subtitle="Score from today's real activity"
      />

      {loading ? (
        <div className="mt-5 space-y-3" aria-hidden="true">
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-2 w-full rounded-full" />
          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-20 rounded-xl" />
          </div>
        </div>
      ) : failed || !stats || !focus ? (
        <WidgetError
          onRetry={() => {
            void taskQuery.refetch();
            void focusQuery.refetch();
          }}
        />
      ) : (
        <>
          <div className="mt-5">
            <div className="flex items-end justify-between gap-3">
              <p className="flex items-baseline gap-1">
                <span className="tnum text-[42px] font-semibold leading-none tracking-[-0.045em] text-ink">
                  {score}
                </span>
                <span className="text-[15px] font-medium text-muted">/ 100</span>
              </p>
              <Badge tone={badgeTone}>{meta.label}</Badge>
            </div>
            <div
              className="mt-3.5 h-2.5 overflow-hidden rounded-full bg-surface2"
              role="progressbar"
              aria-label="Productivity score"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={score}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-accent2 to-accent transition-all duration-700"
                style={{ width: `${Math.max(score, 2)}%` }}
              />
            </div>
            <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
              60% share of today&apos;s due tasks done + 40% progress toward your focus goal.
            </p>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <MiniStat
              icon={Timer}
              label="Focus today"
              value={formatMinutes(focus.todayMinutes)}
              sub={`of ${formatMinutes(focus.goalMinutes)} goal`}
              tone="accent"
            />
            <MiniStat
              icon={Zap}
              label="Sessions"
              value={String(focus.todaySessions)}
              sub="completed today"
              tone="warning"
            />
            <MiniStat
              icon={Target}
              label="Goal progress"
              value={`${focus.goalPercent}%`}
              sub="daily focus goal"
              tone="success"
            />
            <MiniStat
              icon={Flame}
              label="Focus streak"
              value={`${focus.currentStreak}d`}
              sub={`best ${focus.bestStreak} day${focus.bestStreak === 1 ? '' : 's'}`}
              tone="danger"
            />
          </div>
        </>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. Upcoming Activities                                                     */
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
  const { data, isLoading, isError, refetch } = useEvents(today, addDaysKey(today, 21));
  const now = useNow(60_000);

  const upcoming = [...(data ?? [])]
    .filter(
      (event) => combineDateTime(event.date, event.endTime).getTime() >= now,
    )
    .sort((a, b) => `${a.date}T${a.startTime}`.localeCompare(`${b.date}T${b.startTime}`))
    .slice(0, 4);

  return (
    <section className="card flex h-full flex-col p-5" aria-label="Upcoming activities">
      <CardHeader
        icon={<CalendarClock className="h-[18px] w-[18px]" />}
        title="Upcoming Activities"
        subtitle="The next three weeks"
        action={<IconAction label="Add an upcoming event" icon={Plus} onClick={onAddEvent} />}
      />

      {isLoading ? (
        <div className="mt-5 space-y-3" aria-hidden="true">
          <Skeleton className="h-14 rounded-2xl" />
          <Skeleton className="h-14 rounded-2xl" />
          <Skeleton className="h-14 rounded-2xl" />
        </div>
      ) : isError ? (
        <WidgetError onRetry={() => void refetch()} />
      ) : upcoming.length === 0 ? (
        <EmptyState
          compact
          className="mt-5 flex-1"
          icon={CalendarClock}
          title="Nothing coming up"
          description="Your next three weeks are clear. Plan something worth looking forward to."
          action={
            <Button size="sm" variant="soft" onClick={onAddEvent}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add event
            </Button>
          }
        />
      ) : (
        <ul className="mt-4 flex flex-1 flex-col gap-1.5">
          {upcoming.map((event) => {
            const meta = CATEGORY_META[event.category];
            const dayDiffLabel = describeDue(event.date, null, today, timeFormat);
            return (
              <li key={event.id}>
                <button
                  type="button"
                  onClick={() => onEditEvent(event)}
                  className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-surface2"
                >
                  <span
                    className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border"
                    style={{
                      backgroundColor: `${meta.color}14`,
                      borderColor: `${meta.color}33`,
                    }}
                  >
                    <span
                      className="tnum text-[16px] font-semibold leading-none"
                      style={{ color: meta.color }}
                    >
                      {formatDay(event.date, 'd')}
                    </span>
                    <span className="mt-0.5 text-[9.5px] font-semibold uppercase tracking-[0.1em] text-muted">
                      {formatDay(event.date, 'MMM')}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-semibold text-ink">
                      {event.title}
                    </span>
                    <span className="mt-0.5 block truncate text-[11.5px] text-muted">
                      {dayDiffLabel} · {formatTimeRange(event.startTime, event.endTime, timeFormat)}
                      {event.location ? ` · ${event.location}` : ''}
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: meta.color }}
                  />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-2 flex items-center justify-end border-t border-line pt-3">
        <Link
          to="/calendar"
          className="inline-flex items-center gap-1 text-[12px] font-semibold text-accent hover:underline"
        >
          Open calendar
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 6. Quick Actions                                                           */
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
  const tiles: Array<{
    label: string;
    hint: string;
    icon: LucideIcon;
    tone: string;
    onClick?: () => void;
    to?: string;
  }> = [
    {
      label: 'Add task',
      hint: 'Capture a to-do',
      icon: Plus,
      tone: 'bg-accent/10 text-accent',
      onClick: onAddTask,
    },
    {
      label: 'Add event',
      hint: 'Block time',
      icon: CalendarPlus,
      tone: 'bg-success/10 text-success',
      onClick: onAddEvent,
    },
    {
      label: 'Start focus',
      hint: 'Begin a session',
      icon: Timer,
      tone: 'bg-warning/10 text-warning',
      to: '/focus?autostart=1',
    },
    {
      label: 'Add note',
      hint: 'Jot something down',
      icon: StickyNote,
      tone: 'bg-accent2/15 text-accent',
      onClick: onAddNote,
    },
    {
      label: 'View analytics',
      hint: 'See your trends',
      icon: BarChart3,
      tone: 'bg-danger/10 text-danger',
      to: '/analytics',
    },
    {
      label: 'Customize',
      hint: 'Tune this dashboard',
      icon: SlidersHorizontal,
      tone: 'bg-surface2 text-muted',
      onClick: onCustomize,
    },
  ];

  return (
    <section className="card flex h-full flex-col p-5" aria-label="Quick actions">
      <CardHeader
        icon={<Zap className="h-[18px] w-[18px]" />}
        title="Quick Actions"
        subtitle="One tap to get moving"
      />
      <div className="mt-5 grid flex-1 grid-cols-2 gap-2.5">
        {tiles.map((tile) => {
          const content = (
            <>
              <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl', tile.tone)}>
                <tile.icon className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-semibold text-ink">
                  {tile.label}
                </span>
                <span className="mt-0.5 hidden truncate text-[11px] text-muted sm:block">
                  {tile.hint}
                </span>
              </span>
            </>
          );
          const tileClass =
            'flex min-h-[64px] items-center gap-3 rounded-2xl border border-line bg-surface2/30 p-3 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:bg-surface2 hover:shadow-soft';
          return tile.to ? (
            <Link key={tile.label} to={tile.to} className={tileClass}>
              {content}
            </Link>
          ) : (
            <button key={tile.label} type="button" onClick={tile.onClick} className={tileClass}>
              {content}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 7. Daily Summary                                                           */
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
