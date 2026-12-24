import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { AlertTriangle, BarChart3, CalendarDays, CheckCircle2, Clock, Flame, Info, ListChecks, Sparkles, Target, Timer, TrendingUp, type LucideIcon } from 'lucide-react';
import { useAuthStore } from '../stores/authStore';
import { useThemeStore } from '../stores/themeStore';
import { useNow } from '../hooks/useNow';
import { useAnalytics, useAnalyticsGoals } from '../hooks/queries';
import {
  CHART_PALETTES,
  formatMinutes,
} from '../lib/constants';
import {
  addDaysKey,
  diffDays,
  parseDateKey,
  startOfMonthKey,
  startOfWeekKey,
  toDateKey,
} from '../lib/dates';
import { getErrorMessage } from '../lib/api';
import { cn } from '../lib/utils';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import { StatCard } from '../components/ui/StatCard';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { CardHeader } from '../components/ui/Card';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

type ReviewPeriod = 'week' | 'month' | 'quarter';

const PERIOD_OPTIONS: Array<{ value: ReviewPeriod; label: string }> = [
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'quarter', label: 'This quarter' },
];

const MAX_RANGE_DAYS = 90;

type ChartPalette = (typeof CHART_PALETTES)['light'] | (typeof CHART_PALETTES)['dark'];

function formatRangeSummary(from: string, to: string): string {
  if (!from || !to) return 'Pick a date range';
  if (from === to) return format(parseDateKey(from), 'EEEE, d MMMM yyyy');
  const fromDate = parseDateKey(from);
  const toDate = parseDateKey(to);
  const sameYear = fromDate.getFullYear() === toDate.getFullYear();
  return `${format(fromDate, sameYear ? 'd MMM' : 'd MMM yyyy')} – ${format(toDate, 'd MMM yyyy')}`;
}

const TOOLTIP_STYLE = {
  backgroundColor: 'rgb(var(--surface))',
  border: '1px solid var(--line)',
  borderRadius: 14,
  boxShadow: 'var(--shadow-lift)',
  fontSize: 12,
  padding: '8px 12px',
} as const;

const TOOLTIP_LABEL_STYLE = {
  color: 'rgb(var(--ink))',
  fontWeight: 600,
  marginBottom: 4,
} as const;

const TOOLTIP_ITEM_STYLE = {
  color: 'rgb(var(--muted))',
  padding: '1px 0',
} as const;

function ChartSkeleton({ tall = false }: { tall?: boolean }) {
  return (
    <div className="card p-5" aria-hidden="true">
      <div className="flex items-center gap-3">
        <Skeleton className="h-9 w-9 rounded-xl" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3.5 w-32" />
          <Skeleton className="h-3 w-48 max-w-full" />
        </div>
      </div>
      <Skeleton className={cn('mt-5 w-full rounded-2xl', tall ? 'h-[280px]' : 'h-[220px]')} />
    </div>
  );
}

function ChartLegendChip({ color, label, dashed }: { color: string; label: string; dashed?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-muted">
      <span
        aria-hidden="true"
        className="h-2.5 w-2.5 rounded-full"
        style={
          dashed
            ? { border: `2px dashed ${color}`, backgroundColor: 'transparent' }
            : { backgroundColor: color }
        }
      />
      {label}
    </span>
  );
}

interface InsightCardProps {
  icon: LucideIcon;
  label: string;
  value: string;
  hint: string;
  tone: 'accent' | 'success' | 'warning' | 'danger' | 'neutral';
  dotColor?: string;
}

function InsightCard({ icon: Icon, label, value, hint, tone, dotColor }: InsightCardProps) {
  const tones = {
    accent: 'bg-accent/10 text-accent',
    success: 'bg-success/10 text-success',
    warning: 'bg-warning/10 text-warning',
    danger: 'bg-danger/10 text-danger',
    neutral: 'bg-surface2 text-muted',
  } as const;
  return (
    <div className="card flex h-full flex-col p-4 transition-shadow duration-300 hover:shadow-lift">
      <div className="flex items-center gap-2.5">
        <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl', tones[tone])}>
          <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
        </span>
        <p className="text-[12px] font-medium leading-snug text-muted">{label}</p>
      </div>
      <p className="mt-3 flex min-w-0 items-center gap-2 text-[20px] font-semibold leading-tight tracking-[-0.025em] text-ink">
        {dotColor ? (
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: dotColor }}
          />
        ) : null}
        <span className="break-words">{value}</span>
      </p>
      <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted/85">{hint}</p>
    </div>
  );
}

export default function WeeklyReviewPage() {
  const settings = useAuthStore((state) => state.settings);
  const resolvedTheme = useThemeStore((state) => state.resolved);
  const palette = CHART_PALETTES[resolvedTheme];
  const weekStartsOn: 0 | 1 = settings?.weekStartsOn === 0 ? 0 : 1;

  const now = useNow(60_000);
  const today = toDateKey(new Date(now));

  const [period, setPeriod] = useState<ReviewPeriod>('week');

  const range = useMemo(() => {
    switch (period) {
      case 'week':
        return { from: startOfWeekKey(today, weekStartsOn), to: today };
      case 'month':
        return { from: startOfMonthKey(today), to: today };
      case 'quarter':
        return { from: addDaysKey(today, -89), to: today };
      default:
        return { from: today, to: today };
    }
  }, [period, today, weekStartsOn]);

  const spanDays =
    range.from && range.to && range.from <= range.to
      ? diffDays(range.from, range.to) + 1
      : 0;

  const rangeError = useMemo(() => {
    if (!range.from || !range.to) return 'Pick both a start date and an end date.';
    if (range.from > range.to) return 'The start date must be on or before the end date.';
    if (spanDays > MAX_RANGE_DAYS) return 'Choose a range of 90 days or less.';
    if (spanDays < 1) return 'Pick a valid date range.';
    return null;
  }, [range.from, range.to, spanDays]);

  const rangeValid = rangeError === null;
  const analyticsQuery = useAnalytics(range.from, range.to, rangeValid);
  const goalsQuery = useAnalyticsGoals(range.from, range.to, rangeValid);
  const data = analyticsQuery.data;

  const isInitialLoading = analyticsQuery.isLoading && !data;
  const showUpdating = analyticsQuery.isFetching && !isInitialLoading;

  const insights = useMemo(() => {
    if (!data) return [];
    const { summary, insights: raw, range: info } = data;
    const best = raw.mostProductiveDay;
    return [
      {
        icon: Sparkles,
        label: 'Best day',
        value: best ? format(parseDateKey(best.date), 'EEE, d MMM') : 'Not enough data',
        hint: best
          ? `Score ${best.score}/100 · ${formatMinutes(best.focusMinutes)} focus · ${best.tasksCompleted} task${best.tasksCompleted === 1 ? '' : 's'} done`
          : 'Complete tasks or log a focus session to reveal your strongest day.',
        tone: 'accent' as const,
      },
      {
        icon: Timer,
        label: 'Avg daily focus',
        value: formatMinutes(raw.averageDailyFocusMinutes),
        hint: `Across all ${info.days} day${info.days === 1 ? '' : 's'} in this range.`,
        tone: 'success' as const,
      },
      {
        icon: Target,
        label: 'Task completion (all time)',
        value: raw.taskCompletionRate !== null ? `${raw.taskCompletionRate}%` : '—',
        hint:
          summary.tasks.total > 0
            ? `${summary.tasks.completed} of ${summary.tasks.total} tasks completed.`
            : 'No tasks created yet.',
        tone: 'warning' as const,
      },
      {
        icon: Flame,
        label: 'Best focus streak',
        value: `${raw.bestFocusStreak} day${raw.bestFocusStreak === 1 ? '' : 's'}`,
        hint: `Current streak: ${summary.currentStreak} day${summary.currentStreak === 1 ? '' : 's'}.`,
        tone: 'danger' as const,
      },
      {
        icon: ListChecks,
        label: 'Active days',
        value: `${raw.activeDays} of ${info.days}`,
        hint: 'Days with tasks due, tasks completed or focus logged.',
        tone: 'neutral' as const,
      },
    ];
  }, [data]);

  const rangeSummary = rangeValid ? formatRangeSummary(range.from, range.to) : '';

  return (
    <div>
      <PageHeader
        eyebrow="Weekly Review"
        title="Reflect, Learn, Plan"
        subtitle="Take a moment to review your progress. Celebrate wins, spot patterns and set intentions for the next period."
      />

      {/* Period picker */}
      <section className="card mb-6 p-4 sm:p-5" aria-label="Review period">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
              Period
            </p>
            <div className="no-scrollbar -mx-1 mt-2.5 overflow-x-auto px-1 pb-1">
              <SegmentedControl
                options={PERIOD_OPTIONS}
                value={period}
                onChange={setPeriod}
                ariaLabel="Choose review period"
                size="sm"
              />
            </div>
          </div>
          <div className="min-w-0 text-left xl:text-right">
            <p className="text-[13px] font-semibold text-ink">{rangeSummary || 'Invalid range'}</p>
            <p className="mt-1 flex items-center gap-1.5 text-[11.5px] text-muted xl:justify-end">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {rangeValid
                ? `${spanDays} day${spanDays === 1 ? '' : 's'}`
                : 'Adjust the period to continue'}
              {showUpdating ? (
                <span className="ml-1 inline-flex items-center gap-1.5 text-accent">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
                  Updating…
                </span>
              ) : null}
            </p>
          </div>
        </div>
      </section>

      {!rangeValid ? (
        <div className="card flex flex-col items-center px-6 py-12 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-warning/10 text-warning">
            <CalendarDays className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-[16px] font-semibold text-ink">Pick a valid range</h2>
          <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-muted">
            {rangeError} Adjust the period above.
          </p>
        </div>
      ) : isInitialLoading ? (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4" aria-hidden="true">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="card p-4">
                <Skeleton className="h-8 w-8 rounded-xl" />
                <Skeleton className="mt-4 h-6 w-20" />
                <Skeleton className="mt-2 h-3 w-28" />
              </div>
            ))}
          </div>
          <div className="grid gap-5 xl:grid-cols-2">
            <ChartSkeleton tall />
            <ChartSkeleton tall />
            <ChartSkeleton />
            <ChartSkeleton />
          </div>
        </>
      ) : analyticsQuery.isError ? (
        <div className="card flex flex-col items-center px-6 py-12 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-danger/10 text-danger">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-[16px] font-semibold text-ink">
            Review data couldn&apos;t load
          </h2>
          <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-muted">
            {getErrorMessage(analyticsQuery.error)}
          </p>
          <Button className="mt-4" variant="secondary" onClick={() => void analyticsQuery.refetch()}>
            Try again
          </Button>
        </div>
      ) : !data || !data.hasData ? (
        <EmptyState
          className="card px-6 py-14"
          icon={BarChart3}
          title="No recorded activity in this period"
          description="Your review reflects real data you've logged: tasks, focus sessions and calendar events. Start logging activity and your review will appear here."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Link to="/tasks">
                <Button variant="secondary">
                  <ListChecks className="h-4 w-4" aria-hidden="true" />
                  Add or complete a task
                </Button>
              </Link>
              <Link to="/focus">
                <Button>
                  <Timer className="h-4 w-4" aria-hidden="true" />
                  Start focusing
                </Button>
              </Link>
            </div>
          }
        />
      ) : (
        <div className={cn('space-y-6 transition-opacity', showUpdating && 'opacity-80')}>
          {/* KPI row */}
          <section aria-label="Key metrics">
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <StatCard
                label="Tasks completed"
                value={data.summary.totalTasksCompleted}
                hint={`${formatMinutes(data.summary.totalScheduledMinutes)} blocked in events`}
                icon={CheckCircle2}
                tone="success"
              />
              <StatCard
                label="Focus time"
                value={formatMinutes(data.summary.totalFocusMinutes)}
                hint={`${data.summary.totalSessions} completed session${data.summary.totalSessions === 1 ? '' : 's'}`}
                icon={Timer}
                tone="accent"
              />
              <StatCard
                label="Average productivity"
                value={`${data.summary.averageScore}/100`}
                hint={`Across ${data.insights.activeDays} active day${data.insights.activeDays === 1 ? '' : 's'}`}
                icon={TrendingUp}
                tone="warning"
              />
              <StatCard
                label="Current focus streak"
                value={`${data.summary.currentStreak} day${data.summary.currentStreak === 1 ? '' : 's'}`}
                hint={`Best streak ${data.summary.bestStreak} day${data.summary.bestStreak === 1 ? '' : 's'}`}
                icon={Flame}
                tone="danger"
              />
            </div>
          </section>

          {/* Focus trend chart */}
          <section className="card min-w-0 p-4 sm:p-5" aria-label="Focus trend">
            <CardHeader
              icon={<TrendingUp className="h-[18px] w-[18px]" />}
              title="Focus Trend"
              subtitle="Daily focus minutes across the review period."
              action={<ChartLegendChip color={palette.accent} label="Focus minutes" />}
            />
            <div className="mt-4 h-[280px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.series} margin={{ top: 8, right: 0, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="review-focus-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={palette.accent} stopOpacity={0.32} />
                      <stop offset="100%" stopColor={palette.accent} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="4 4" stroke={palette.grid} vertical={false} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(value: string) => format(parseDateKey(value), 'd MMM')}
                    tick={{ fill: palette.axis, fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={28}
                    tickMargin={8}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: palette.axis, fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    width={42}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    labelStyle={TOOLTIP_LABEL_STYLE}
                    itemStyle={TOOLTIP_ITEM_STYLE}
                    cursor={{ stroke: palette.axis, strokeDasharray: '4 4', strokeOpacity: 0.5 }}
                    labelFormatter={(label) => format(parseDateKey(String(label)), 'EEEE, d MMM yyyy')}
                    formatter={(value) => [formatMinutes(Number(value)), 'Focus']}
                  />
                  <Area
                    type="monotone"
                    dataKey="focusMinutes"
                    name="Focus"
                    stroke={palette.accent}
                    strokeWidth={2.4}
                    fill="url(#review-focus-fill)"
                    activeDot={{ r: 4, strokeWidth: 0 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Insights */}
          <section aria-label="Insights">
            <div className="mb-3 flex items-center gap-2">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Insights</h2>
              <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-accent">
                From your data
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {insights.map((insight) => (
                <InsightCard
                  key={insight.label}
                  icon={insight.icon}
                  label={insight.label}
                  value={insight.value}
                  hint={insight.hint}
                  tone={insight.tone}
                />
              ))}
            </div>
          </section>

          {/* Goals progress */}
          <section aria-label="Goal progress">
            <div className="mb-3 flex items-center gap-2">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Goal Progress</h2>
              <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-accent">
                Daily & weekly adherence
              </span>
            </div>
            {goalsQuery.isLoading ? (
              <ChartSkeleton />
            ) : goalsQuery.isError ? (
              <div className="card min-w-0 p-4 sm:p-5">
                <div className="flex flex-col items-center gap-2 rounded-xl border border-danger/25 bg-danger/10 px-4 py-4 text-center">
                  <p className="text-[13px] font-medium text-danger">Could not load goal trends.</p>
                  <Button size="sm" variant="secondary" onClick={() => void goalsQuery.refetch()}>
                    Try again
                  </Button>
                </div>
              </div>
            ) : goalsQuery.data ? (
              <GoalsSummary data={goalsQuery.data} palette={palette} />
            ) : (
              <EmptyState compact className="mt-4" icon={Target} title="No goal data" description="Set a daily or weekly focus goal to track your progress." />
            )}
          </section>

          <div className="flex items-start gap-2.5 rounded-2xl border border-line bg-surface2/30 px-4 py-3.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            <p className="text-[11.5px] leading-relaxed text-muted">
              <span className="font-semibold text-ink/80">How this review works:</span> data covers {rangeSummary}
              ({data.range.days} day{data.range.days === 1 ? '' : 's'}). All figures are calculated from
              tasks you completed, focus sessions you finished and calendar events you scheduled.
              Productivity score blends tasks completed on their due date (60%) with progress toward
              your daily focus goal (40%). Cancelled sessions are excluded.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function GoalsSummary({ data, palette }: { data: ReturnType<typeof import('../hooks/queries').useAnalyticsGoals>['data']; palette: ChartPalette }) {
  if (!data) return null;
  const dailyPercent = data.summary.dailyAdherencePercent;
  const weeklyPercent = data.summary.weeklyAdherencePercent;

  return (
    <div className="card min-w-0 p-4 sm:p-5">
      <div className="grid gap-4 xl:grid-cols-3">
        <StatCard
          label="Total focus"
          value={formatMinutes(data.summary.totalFocusMinutes)}
          hint={`${data.summary.averageDailyFocusMinutes} min/day avg`}
          icon={Timer}
          tone="accent"
        />
        <StatCard
          label="Days met goal"
          value={`${data.summary.daysMet} / ${data.summary.daysTracked}`}
          hint={`${dailyPercent}% adherence`}
          icon={CheckCircle2}
          tone="success"
        />
        <StatCard
          label="Weeks met goal"
          value={`${data.summary.weeksMet} / ${data.summary.totalWeeks}`}
          hint={`${weeklyPercent}% adherence`}
          icon={Target}
          tone="warning"
        />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <section className="card min-w-0 p-4" aria-label="Daily goal adherence">
          <CardHeader
            icon={<Target className="h-[18px] w-[18px]" />}
            title="Daily Goal"
            subtitle={`${formatMinutes(data.dailyGoalMinutes)} minutes per day`}
          />
          <div className="mt-4 h-[200px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.days} margin={{ top: 8, right: 0, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="4 4" stroke={palette.grid} vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={(value: string) => format(parseDateKey(value), 'd MMM')}
                  tick={{ fill: palette.axis, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={28}
                  tickMargin={8}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: palette.axis, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={42}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  labelStyle={TOOLTIP_LABEL_STYLE}
                  itemStyle={TOOLTIP_ITEM_STYLE}
                  labelFormatter={(label) => format(parseDateKey(String(label)), 'EEEE, d MMM yyyy')}
                  formatter={(value) => [formatMinutes(Number(value)), 'Focus']}
                />
                <Area
                  type="monotone"
                  dataKey="focusMinutes"
                  name="Focus"
                  stroke={palette.accent}
                  strokeWidth={2}
                  fill="rgb(var(--accent) / 0.12)"
                  activeDot={{ r: 4, strokeWidth: 0 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="card min-w-0 p-4" aria-label="Weekly goal adherence">
          <CardHeader
            icon={<Target className="h-[18px] w-[18px]" />}
            title="Weekly Goal"
            subtitle={`${formatMinutes(data.weeklyGoalMinutes)} minutes per week`}
          />
          <div className="mt-4 h-[200px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.weeks} margin={{ top: 8, right: 0, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="4 4" stroke={palette.grid} vertical={false} />
                <XAxis
                  dataKey="weekStart"
                  tickFormatter={(value: string) => format(parseDateKey(value), 'd MMM')}
                  tick={{ fill: palette.axis, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={40}
                  tickMargin={8}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: palette.axis, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={42}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  labelStyle={TOOLTIP_LABEL_STYLE}
                  itemStyle={TOOLTIP_ITEM_STYLE}
                  labelFormatter={(label) => format(parseDateKey(String(label)), 'EEEE, d MMM yyyy')}
                  formatter={(value) => [formatMinutes(Number(value)), 'Focus']}
                />
                <Area
                  type="monotone"
                  dataKey="focusMinutes"
                  name="Focus"
                  stroke={palette.success}
                  strokeWidth={2}
                  fill="rgb(var(--success) / 0.12)"
                  activeDot={{ r: 4, strokeWidth: 0 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
}