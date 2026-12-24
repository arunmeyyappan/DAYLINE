import { useMemo, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { format } from 'date-fns';
import {
  AlertTriangle,
  BarChart3,
  CalendarRange,
  CheckCircle2,
  Clock,
  Download,
  Flame,
  FolderKanban,
  Gauge,
  Info,
  Layers,
  ListChecks,
  Sparkles,
  Target,
  Timer,
  TrendingUp,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useAuthStore } from '../stores/authStore';
import { useThemeStore } from '../stores/themeStore';
import { useNow } from '../hooks/useNow';
import { useAnalytics, useAnalyticsHeatmap, useAnalyticsGoals, useAnalyticsProjects } from '../hooks/queries';
import { downloadAnalyticsExport, api } from '../lib/api';
import type { AnalyticsCompare, AnalyticsGoalTrends, AnalyticsHeatmap, AnalyticsProject } from '../types';
import {
  CHART_PALETTES,
  PROJECT_COLORS,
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
import toast from 'react-hot-toast';
import { getErrorMessage } from '../lib/api';
import { cn } from '../lib/utils';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Form';
import { StatCard } from '../components/ui/StatCard';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { CardHeader } from '../components/ui/Card';

type Preset = 'week' | 'month' | '30d' | '90d' | 'custom';

const PRESET_OPTIONS: Array<{ value: Preset; label: string }> = [
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'custom', label: 'Custom' },
];

const MAX_RANGE_DAYS = 366;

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

type ChartPalette = (typeof CHART_PALETTES)['light'] | (typeof CHART_PALETTES)['dark'];

function HeatmapChart({ data }: { data: AnalyticsHeatmap }) {
  const levelColors = [
    'transparent',
    'rgb(var(--accent) / 0.15)',
    'rgb(var(--accent) / 0.35)',
    'rgb(var(--accent) / 0.6)',
    'rgb(var(--accent))',
  ];
  return (
    <div className="card min-w-0 p-4 sm:p-5">
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center gap-4 text-[12px] text-muted">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: levelColors[1] }} />
            Light
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: levelColors[2] }} />
            Moderate
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: levelColors[3] }} />
            Strong
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: levelColors[4] }} />
            Peak
          </span>
          <span className="flex items-center gap-1.5 ml-auto">
            <span className="h-3 w-3 rounded-sm border border-line" />
            No activity
          </span>
        </div>
        <div className="flex overflow-x-auto pb-2 -mx-2 px-2" role="img" aria-label="Activity heatmap">
          <div
            className="grid gap-1"
            style={{ gridTemplateColumns: `repeat(${data.days.length}, 32px)` }}
          >
            {data.days.map((day) => (
              <div
                key={day.date}
                className="relative flex flex-col items-center gap-1 rounded-lg"
                style={{
                  backgroundColor: levelColors[day.level],
                  minHeight: 120,
                }}
                title={`${format(parseDateKey(day.date), 'EEE, d MMM yyyy')}: ${day.focusMinutes} min focus, ${day.tasksCompleted} tasks`}
              >
                <span className="text-[9px] font-medium text-muted mt-1">
                  {format(parseDateKey(day.date), 'd')}
                </span>
                <span className="tnum text-[9px] font-semibold text-ink/70 mb-1">
                  {day.focusMinutes}
                </span>
                {day.tasksCompleted > 0 && (
                  <span className="text-[8px] font-medium text-success mb-1">
                    +{day.tasksCompleted}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-[11.5px] text-muted">
          <span>Range: {format(parseDateKey(data.range.from), 'd MMM yyyy')} – {format(parseDateKey(data.range.to), 'd MMM yyyy')}</span>
          <span>Active days: {data.activeDays} of {data.range.days}</span>
          <span>Goal: {formatMinutes(data.goalMinutes)}/day</span>
          <span>Max day: {formatMinutes(data.maxFocusMinutes)}</span>
        </div>
      </div>
    </div>
  );
}

function GoalsChart({ data, palette }: { data: AnalyticsGoalTrends; palette: ChartPalette }) {
  return (
    <div className="card min-w-0 p-4 sm:p-5">
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="card min-w-0 p-4" aria-label="Daily goal adherence">
          <CardHeader
            icon={<Target className="h-[18px] w-[18px]" />}
            title="Daily Goal"
            subtitle={`${formatMinutes(data.dailyGoalMinutes)} minutes per day`}
            action={<ChartLegendChip color={palette.accent} label="Focus" />}
          />
          <div className="mt-4 h-[220px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data.days} margin={{ top: 8, right: 0, left: -18, bottom: 0 }}>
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
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="card min-w-0 p-4" aria-label="Weekly goal adherence">
          <CardHeader
            icon={<Target className="h-[18px] w-[18px]" />}
            title="Weekly Goal"
            subtitle={`${formatMinutes(data.weeklyGoalMinutes)} minutes per week`}
            action={<ChartLegendChip color={palette.success} label="Focus" />}
          />
          <div className="mt-4 h-[220px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.weeks} margin={{ top: 8, right: 4, left: -22, bottom: 0 }}>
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
                  width={40}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  labelStyle={TOOLTIP_LABEL_STYLE}
                  itemStyle={TOOLTIP_ITEM_STYLE}
                  labelFormatter={(label) => format(parseDateKey(String(label)), 'EEEE, d MMM yyyy')}
                  formatter={(value) => [formatMinutes(Number(value)), 'Focus']}
                />
                <Bar dataKey="focusMinutes" name="Focus" fill={palette.success} radius={[6, 6, 0, 0]} maxBarSize={30} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
          hint={`${data.summary.dailyAdherencePercent}% adherence`}
          icon={CheckCircle2}
          tone="success"
        />
        <StatCard
          label="Weeks met goal"
          value={`${data.summary.weeksMet} / ${data.summary.totalWeeks}`}
          hint={`${data.summary.weeklyAdherencePercent}% adherence`}
          icon={Target}
          tone="warning"
        />
        <StatCard
          label="Current streak"
          value={`${data.days.filter((d) => d.met).length} days`}
          hint="Consecutive days meeting daily goal"
          icon={Flame}
          tone="danger"
        />
      </div>
    </div>
  );
}

function ProjectsChart({ data, palette }: { data: AnalyticsProject[]; palette: ChartPalette }) {
  return (
    <div className="card min-w-0 p-4 sm:p-5">
      <div className="space-y-4">
        <div
          className="w-full min-w-0"
          style={{ height: Math.max(160, data.length * 44 + 24) }}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }} barCategoryGap={10}>
              <XAxis type="number" hide domain={[0, 'dataMax']} />
              <YAxis type="category" dataKey="name" width={120} tick={{ fill: palette.axis, fontSize: 12 }} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} itemStyle={TOOLTIP_ITEM_STYLE} cursor={{ fill: 'rgb(var(--muted) / 0.06)' }} formatter={(value) => [formatMinutes(Number(value)), 'Focus minutes']} />
              <Bar dataKey="focusMinutes" name="Focus minutes" radius={[0, 8, 8, 0]} maxBarSize={22}>
                {data.map((entry, index) => (
                  <Cell key={entry.projectId} fill={entry.color || PROJECT_COLORS[index % PROJECT_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <ul className="grid gap-2 sm:grid-cols-2">
          {data.map((project) => (
            <li key={project.projectId} className="flex items-center gap-2.5 rounded-xl border border-line bg-surface2/30 px-3 py-2.5">
              <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: project.color }} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-semibold text-ink">{project.name}</p>
                <p className="mt-0.5 truncate text-[11px] text-muted">
                  {formatMinutes(project.focusMinutes)} focus · {project.completedInRange}/{project.dueInRange} in range
                </p>
              </div>
              <span className="tnum shrink-0 text-[12.5px] font-semibold text-ink">
                {project.completionRate !== null ? `${project.completionRate}%` : '—'}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function ComparisonPicker({
  currentFrom,
  onCompare,
  loading,
  error,
  compareFrom,
  compareTo,
  setCompareFrom,
  setCompareTo,
}: {
  currentFrom: string;
  onCompare: () => Promise<void>;
  loading: boolean;
  error: string | null;
  compareFrom: string;
  compareTo: string;
  setCompareFrom: (value: string) => void;
  setCompareTo: (value: string) => void;
}) {
  return (
    <div className="card min-w-0 p-4 sm:p-5">
      <p className="text-[12.5px] text-muted mb-4">Pick a previous period to compare against the current range.</p>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,200px)_minmax(0,200px)_1fr] sm:items-end">
        <div>
          <label htmlFor="compare-from" className="label">From</label>
          <Input id="compare-from" type="date" value={compareFrom} max={currentFrom} onChange={(e) => setCompareFrom(e.target.value)} />
        </div>
        <div>
          <label htmlFor="compare-to" className="label">To</label>
          <Input id="compare-to" type="date" value={compareTo} max={currentFrom} onChange={(e) => setCompareTo(e.target.value)} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={onCompare} loading={loading} disabled={loading}>
            Compare
          </Button>
          <Button variant="secondary" onClick={() => { setCompareFrom(addDaysKey(currentFrom, -7)); setCompareTo(currentFrom); }}>
            Last 7 days before range
          </Button>
          <Button variant="secondary" onClick={() => { setCompareFrom(addDaysKey(currentFrom, -30)); setCompareTo(currentFrom); }}>
            Last 30 days before range
          </Button>
        </div>
      </div>
      {error ? <p role="alert" className="mt-2 text-xs font-medium text-danger">{error}</p> : null}
    </div>
  );
}

function ComparisonChart({ data, palette }: { data: AnalyticsCompare; palette: ChartPalette }) {
  return (
    <div className="card min-w-0 p-4 sm:p-5">
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="card min-w-0 p-4" aria-label="Current period">
          <CardHeader
            icon={<BarChart3 className="h-[18px] w-[18px]" />}
            title="Current"
            subtitle={`${format(parseDateKey(data.current.range.from), 'd MMM')} – ${format(parseDateKey(data.current.range.to), 'd MMM')}`}
          />
          <ul className="mt-4 space-y-2">
            {data.metrics.map((metric) => (
              <li key={metric.key} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface2/30 px-3 py-2.5">
                <span className="flex items-center gap-2 text-[12.5px] font-medium text-ink">
                  <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: palette.accent }} />
                  {metric.label}
                </span>
                <span className="tnum shrink-0 text-[12.5px] font-semibold text-ink">{metric.current}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="card min-w-0 p-4" aria-label="Comparison period">
          <CardHeader
            icon={<BarChart3 className="h-[18px] w-[18px]" />}
            title="Comparison"
            subtitle={`${format(parseDateKey(data.comparison.range.from), 'd MMM')} – ${format(parseDateKey(data.comparison.range.to), 'd MMM')}`}
          />
          <ul className="mt-4 space-y-2">
            {data.metrics.map((metric) => (
              <li key={metric.key} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface2/30 px-3 py-2.5">
                <span className="flex items-center gap-2 text-[12.5px] font-medium text-ink">
                  <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: palette.success }} />
                  {metric.label}
                </span>
                <span className="tnum shrink-0 text-[12.5px] font-semibold text-ink">{metric.comparison}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {data.metrics.map((metric) => (
          <StatCard
            key={metric.key}
            label={metric.label}
            value={metric.change === null ? '—' : `${metric.change > 0 ? '+' : ''}${metric.change.toFixed(1)}%`}
            hint={metric.change === null ? 'No prior data' : metric.change > 0 ? 'Improved' : 'Declined'}
            icon={metric.change === null ? Info : metric.change > 0 ? TrendingUp : AlertTriangle}
            tone={metric.change === null ? 'neutral' : metric.change > 0 ? 'success' : 'danger'}
          />
        ))}
      </div>
    </div>
  );
}

export default function AnalyticsPage() {
  const settings = useAuthStore((state) => state.settings);
  const resolvedTheme = useThemeStore((state) => state.resolved);
  const palette = CHART_PALETTES[resolvedTheme];
  const weekStartsOn: 0 | 1 = settings?.weekStartsOn === 0 ? 0 : 1;

  const now = useNow(60_000);
  const today = toDateKey(new Date(now));

  const [preset, setPreset] = useState<Preset>('week');
  const [customFrom, setCustomFrom] = useState(() => addDaysKey(toDateKey(new Date()), -13));
  const [customTo, setCustomTo] = useState(() => toDateKey(new Date()));

  const range = useMemo(() => {
    switch (preset) {
      case 'week':
        return { from: startOfWeekKey(today, weekStartsOn), to: today };
      case 'month':
        return { from: startOfMonthKey(today), to: today };
      case '30d':
        return { from: addDaysKey(today, -29), to: today };
      case '90d':
        return { from: addDaysKey(today, -89), to: today };
      case 'custom':
        return { from: customFrom, to: customTo };
      default:
        return { from: today, to: today };
    }
  }, [preset, today, weekStartsOn, customFrom, customTo]);

  const spanDays =
    range.from && range.to && range.from <= range.to
      ? diffDays(range.from, range.to) + 1
      : 0;

  const rangeError = useMemo(() => {
    if (!range.from || !range.to) return 'Pick both a start date and an end date.';
    if (range.from > range.to) return 'The start date must be on or before the end date.';
    if (spanDays > MAX_RANGE_DAYS) return 'Choose a range of one year (366 days) or less.';
    if (spanDays < 1) return 'Pick a valid date range.';
    return null;
  }, [range.from, range.to, spanDays]);

  const rangeValid = rangeError === null;
  const analyticsQuery = useAnalytics(range.from, range.to, rangeValid);
  const heatmapQuery = useAnalyticsHeatmap(range.from, range.to, rangeValid);
  const goalsQuery = useAnalyticsGoals(range.from, range.to, rangeValid);
  const projectsQuery = useAnalyticsProjects(range.from, range.to, rangeValid);
  const data = analyticsQuery.data;

  const isInitialLoading = analyticsQuery.isLoading && !data;
  const showUpdating = analyticsQuery.isFetching && !isInitialLoading;

  /* derived chart data */
  const statusData = useMemo(() => {
    if (!data) return [] as Array<{ name: string; value: number; color: string }>;
    const { completed, pending, overdue } = data.summary.tasks;
    const pendingOnly = Math.max(0, pending - overdue);
    return [
      { name: 'Completed', value: completed, color: palette.success },
      { name: 'Pending', value: pendingOnly, color: palette.warning },
      { name: 'Overdue', value: overdue, color: palette.danger },
    ].filter((entry) => entry.value > 0);
  }, [data, palette]);

  const tasksByStatusTotal = data?.summary.tasks.total ?? 0;

  const insights = useMemo(() => {
    if (!data) return [];
    const { summary, insights: raw, range: info } = data;
    const best = raw.mostProductiveDay;
    return [
      {
        icon: Sparkles,
        label: 'Most productive day',
        value: best ? format(parseDateKey(best.date), 'EEE, d MMM') : 'Not enough data',
        hint: best
          ? `Score ${best.score}/100 · ${formatMinutes(best.focusMinutes)} focus · ${best.tasksCompleted} task${
              best.tasksCompleted === 1 ? '' : 's'
            } completed`
          : 'Complete tasks or log a focus session to reveal your strongest day.',
        tone: 'accent' as const,
      },
      {
        icon: Timer,
        label: 'Average daily focus',
        value: formatMinutes(raw.averageDailyFocusMinutes),
        hint: `Across all ${info.days} day${info.days === 1 ? '' : 's'} in this range, including empty days.`,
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
        hint: `Current streak: ${summary.currentStreak} day${summary.currentStreak === 1 ? '' : 's'}. Consecutive days with a completed focus session.`,
        tone: 'danger' as const,
      },
      {
        icon: Layers,
        label: 'Most active category',
        value: raw.mostActiveCategory ? raw.mostActiveCategory.label : '—',
        hint: raw.mostActiveCategory
          ? `${formatMinutes(raw.mostActiveCategory.minutes)} total · ${formatMinutes(raw.mostActiveCategory.focusMinutes)} focused.`
          : 'Focus sessions and calendar events in this range will show up here.',
        tone: 'accent' as const,
      },
      {
        icon: CalendarRange,
        label: 'Active days',
        value: `${raw.activeDays} of ${info.days}`,
        hint: 'Days in this range with tasks due, tasks completed or focus logged.',
        tone: 'neutral' as const,
      },
    ];
  }, [data]);

  const rangeSummary = rangeValid ? formatRangeSummary(range.from, range.to) : '';

  const [compareFrom, setCompareFrom] = useState(() => addDaysKey(range.from, -7));
  const [compareTo, setCompareTo] = useState(() => range.from);
  const [compareData, setCompareData] = useState<AnalyticsCompare | null>(null);
  const [compareError, setCompareError] = useState<string | null>(null);
  const compareLoading = useRef(false);
  const [, forceUpdate] = useState({});

  const handleCompare = async () => {
    if (!range.from || !range.to || !compareFrom || !compareTo) return;
    if (compareFrom > compareTo) {
      setCompareError('Comparison start must be on or before end.');
      return;
    }
    const span = diffDays(compareFrom, compareTo) + 1;
    if (span > MAX_RANGE_DAYS) {
      setCompareError('Comparison range must be one year or less.');
      return;
    }
    setCompareError(null);
    compareLoading.current = true;
    forceUpdate((prev) => ({ ...prev }));
    try {
      const result = await api.get<AnalyticsCompare>('/analytics/compare', {
        from: range.from,
        to: range.to,
        compareFrom,
        compareTo,
      });
      setCompareData(result);
      setCompareError(null);
    } catch (error) {
      setCompareError(getErrorMessage(error));
      setCompareData(null);
    } finally {
      compareLoading.current = false;
      forceUpdate((prev) => ({ ...prev }));
    }
  };

  const handleExport = async (format: 'csv' | 'pdf') => {
    if (!rangeValid || !range.from || !range.to) return;
    try {
      const blob = await downloadAnalyticsExport(range.from, range.to, format);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `dayline-analytics-${range.from}-to-${range.to}.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Analytics"
        title="Your Productivity, Measured"
        subtitle="Every figure below is calculated from real activity you recorded — tasks, focus sessions and calendar events. Nothing is estimated or simulated."
        actions={
          <Link to="/focus">
            <Button>
              <Zap className="h-4 w-4" aria-hidden="true" />
              Start a focus session
            </Button>
          </Link>
        }
      />

      {/* Range picker */}
      <section className="card mb-6 p-4 sm:p-5" aria-label="Analytics date range">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
              Date range
            </p>
            <div className="no-scrollbar -mx-1 mt-2.5 overflow-x-auto px-1 pb-1">
              <SegmentedControl
                options={PRESET_OPTIONS}
                value={preset}
                onChange={setPreset}
                ariaLabel="Choose analytics range preset"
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
                : 'Adjust the dates to continue'}
              {showUpdating ? (
                <span className="ml-1 inline-flex items-center gap-1.5 text-accent">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
                  Updating…
                </span>
              ) : null}
            </p>
          </div>
        </div>

        {preset === 'custom' ? (
          <div className="mt-4 border-t border-line pt-4">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,200px)_minmax(0,200px)_1fr] sm:items-end">
              <div>
                <label htmlFor="analytics-from" className="label">
                  From
                </label>
                <Input
                  id="analytics-from"
                  type="date"
                  value={customFrom}
                  max={today}
                  aria-invalid={Boolean(rangeError)}
                  onChange={(event) => setCustomFrom(event.target.value)}
                />
              </div>
              <div>
                <label htmlFor="analytics-to" className="label">
                  To
                </label>
                <Input
                  id="analytics-to"
                  type="date"
                  value={customTo}
                  max={today}
                  aria-invalid={Boolean(rangeError)}
                  onChange={(event) => setCustomTo(event.target.value)}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:pb-1">
                <button
                  type="button"
                  onClick={() => {
                    setCustomFrom(addDaysKey(today, -6));
                    setCustomTo(today);
                  }}
                  className="rounded-full border border-line bg-surface2/60 px-3 py-1.5 text-[11.5px] font-medium text-muted transition-colors hover:border-line-strong hover:text-ink"
                >
                  Last 7 days
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCustomFrom(startOfMonthKey(today));
                    setCustomTo(today);
                  }}
                  className="rounded-full border border-line bg-surface2/60 px-3 py-1.5 text-[11.5px] font-medium text-muted transition-colors hover:border-line-strong hover:text-ink"
                >
                  This month
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCustomFrom(addDaysKey(today, -364));
                    setCustomTo(today);
                  }}
                  className="rounded-full border border-line bg-surface2/60 px-3 py-1.5 text-[11.5px] font-medium text-muted transition-colors hover:border-line-strong hover:text-ink"
                >
                  Last 365 days
                </button>
              </div>
            </div>
            {rangeError ? (
              <p role="alert" className="mt-2 text-xs font-medium text-danger">
                {rangeError}
              </p>
            ) : (
              <p className="mt-2 text-[11.5px] text-muted">
                Choose any range up to 366 days ending today or earlier.
              </p>
            )}
          </div>
        ) : null}
      </section>

      {!rangeValid ? (
        <div className="card flex flex-col items-center px-6 py-12 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-warning/10 text-warning">
            <CalendarRange className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-[16px] font-semibold text-ink">Pick a valid range</h2>
          <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-muted">
            {rangeError} Adjust the custom dates above or choose one of the presets.
          </p>
          {preset === 'custom' ? (
            <Button
              className="mt-4"
              variant="secondary"
              onClick={() => setPreset('week')}
            >
              Use this week
            </Button>
          ) : null}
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
            Analytics couldn&apos;t load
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
          title="No recorded activity in this range"
          description="Analytics only reflects real data you've logged: tasks with due dates, completed tasks, focus sessions and calendar events. Try a wider range, or start logging activity and your trends will appear here."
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
                trend={
                  data.summary.totalTasksCompleted > 0
                    ? {
                        value: data.summary.comparison.tasksCompletedChange,
                        label: 'Compared with the previous equal-length period',
                      }
                    : undefined
                }
              />
              <StatCard
                label="Focus time"
                value={formatMinutes(data.summary.totalFocusMinutes)}
                hint={`${data.summary.totalSessions} completed session${
                  data.summary.totalSessions === 1 ? '' : 's'
                }`}
                icon={Timer}
                tone="accent"
                trend={
                  data.summary.totalFocusMinutes > 0
                    ? {
                        value: data.summary.comparison.focusMinutesChange,
                        label: 'Compared with the previous equal-length period',
                      }
                    : undefined
                }
              />
              <StatCard
                label="Average productivity"
                value={`${data.summary.averageScore}/100`}
                hint={`Across ${data.insights.activeDays} active day${
                  data.insights.activeDays === 1 ? '' : 's'
                } in range`}
                icon={Gauge}
                tone="warning"
              />
              <StatCard
                label="Current focus streak"
                value={`${data.summary.currentStreak} day${
                  data.summary.currentStreak === 1 ? '' : 's'
                }`}
                hint={`Best streak ${data.summary.bestStreak} day${
                  data.summary.bestStreak === 1 ? '' : 's'
                }`}
                icon={Flame}
                tone="danger"
              />
            </div>
            {data.summary.comparison.tasksCompletedChange === null &&
            data.summary.comparison.focusMinutesChange === null &&
            (data.summary.totalTasksCompleted > 0 || data.summary.totalFocusMinutes > 0) ? (
              <p className="mt-2 flex items-center gap-1.5 px-1 text-[11.5px] text-muted">
                <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                No activity was recorded in the previous period, so there is no comparison yet.
              </p>
            ) : null}
          </section>

          {/* Charts */}
          <div className="grid gap-5 xl:grid-cols-2">
            {/* Focus & score trend */}
            <section className="card min-w-0 p-4 sm:p-5" aria-label="Focus and productivity trend">
              <CardHeader
                icon={<TrendingUp className="h-[18px] w-[18px]" />}
                title="Focus & Productivity Trend"
                subtitle="Daily focus minutes against your daily productivity score."
                action={
                  <div className="hidden flex-col items-end gap-1 sm:flex">
                    <ChartLegendChip color={palette.accent} label="Focus minutes" />
                    <ChartLegendChip color={palette.success} label="Score /100" dashed />
                  </div>
                }
              />
              <div className="mt-4 h-[280px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={data.series}
                    margin={{ top: 8, right: 0, left: -18, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="analytics-focus-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={palette.accent} stopOpacity={0.32} />
                        <stop offset="100%" stopColor={palette.accent} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="4 4"
                      stroke={palette.grid}
                      vertical={false}
                    />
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
                      yAxisId="focus"
                      allowDecimals={false}
                      tick={{ fill: palette.axis, fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                      width={42}
                    />
                    <YAxis
                      yAxisId="score"
                      orientation="right"
                      domain={[0, 100]}
                      tick={{ fill: palette.axis, fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                      width={36}
                    />
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      labelStyle={TOOLTIP_LABEL_STYLE}
                      itemStyle={TOOLTIP_ITEM_STYLE}
                      cursor={{ stroke: palette.axis, strokeDasharray: '4 4', strokeOpacity: 0.5 }}
                      labelFormatter={(label) =>
                        format(parseDateKey(String(label)), 'EEEE, d MMM yyyy')
                      }
                      formatter={(value, name) =>
                        name === 'Score'
                          ? [`${value}/100`, 'Score']
                          : [formatMinutes(Number(value)), 'Focus']
                      }
                    />
                    <Area
                      yAxisId="focus"
                      type="monotone"
                      dataKey="focusMinutes"
                      name="Focus"
                      stroke={palette.accent}
                      strokeWidth={2.4}
                      fill="url(#analytics-focus-fill)"
                      activeDot={{ r: 4, strokeWidth: 0 }}
                    />
                    <Line
                      yAxisId="score"
                      type="monotone"
                      dataKey="score"
                      name="Score"
                      stroke={palette.success}
                      strokeWidth={2}
                      strokeDasharray="5 4"
                      dot={false}
                      activeDot={{ r: 4, strokeWidth: 0 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 sm:hidden">
                <ChartLegendChip color={palette.accent} label="Focus minutes" />
                <ChartLegendChip color={palette.success} label="Score /100" dashed />
              </div>
            </section>

            {/* Tasks completed bar */}
            <section className="card min-w-0 p-4 sm:p-5" aria-label="Tasks completed per day">
              <CardHeader
                icon={<ListChecks className="h-[18px] w-[18px]" />}
                title="Tasks Completed"
                subtitle="Tasks ticked off on each day in this range, by completion date."
                action={<ChartLegendChip color={palette.accent} label="Completed" />}
              />
              <div className="mt-4 h-[280px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.series}
                    margin={{ top: 8, right: 4, left: -22, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="4 4"
                      stroke={palette.grid}
                      vertical={false}
                    />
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
                      width={40}
                    />
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      labelStyle={TOOLTIP_LABEL_STYLE}
                      itemStyle={TOOLTIP_ITEM_STYLE}
                      cursor={{ fill: 'rgb(var(--muted) / 0.07)' }}
                      labelFormatter={(label) =>
                        format(parseDateKey(String(label)), 'EEEE, d MMM yyyy')
                      }
                      formatter={(value) => [
                        `${value} task${Number(value) === 1 ? '' : 's'} completed`,
                        'Completed',
                      ]}
                    />
                    <Bar
                      dataKey="tasksCompleted"
                      name="Completed"
                      fill={palette.accent}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={30}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Task status donut */}
            <section className="card min-w-0 p-4 sm:p-5" aria-label="Task status breakdown">
              <CardHeader
                icon={<Target className="h-[18px] w-[18px]" />}
                title="Task Status"
                subtitle="All tasks in your workspace right now, split by current status."
              />
              {tasksByStatusTotal === 0 || statusData.length === 0 ? (
                <EmptyState
                  compact
                  className="mt-4"
                  icon={ListChecks}
                  title="No tasks yet"
                  description="Create tasks to see how your workload is split between completed, pending and overdue."
                  action={
                    <Link to="/tasks">
                      <Button size="sm" variant="soft">
                        Go to Tasks
                      </Button>
                    </Link>
                  }
                />
              ) : (
                <div className="mt-4 grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,180px)]">
                  <div className="relative mx-auto h-[220px] w-full max-w-[280px] min-w-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Tooltip
                          contentStyle={TOOLTIP_STYLE}
                          labelStyle={TOOLTIP_LABEL_STYLE}
                          itemStyle={TOOLTIP_ITEM_STYLE}
                          formatter={(value, name) => [
                            `${value} task${Number(value) === 1 ? '' : 's'}`,
                            String(name),
                          ]}
                        />
                        <Pie
                          data={statusData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={56}
                          outerRadius={82}
                          paddingAngle={3}
                          stroke="none"
                        >
                          {statusData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className="tnum text-[26px] font-semibold leading-none tracking-[-0.03em] text-ink">
                        {tasksByStatusTotal}
                      </span>
                      <span className="mt-1 text-[11px] font-medium text-muted">
                        total task{tasksByStatusTotal === 1 ? '' : 's'}
                      </span>
                    </div>
                  </div>

                  <ul className="space-y-2">
                    {[
                      {
                        label: 'Completed',
                        value: data.summary.tasks.completed,
                        color: palette.success,
                      },
                      {
                        label: 'Pending',
                        value: Math.max(0, data.summary.tasks.pending - data.summary.tasks.overdue),
                        color: palette.warning,
                      },
                      {
                        label: 'Overdue',
                        value: data.summary.tasks.overdue,
                        color: palette.danger,
                      },
                    ].map((row) => {
                      const percent =
                        tasksByStatusTotal > 0
                          ? Math.round((row.value / tasksByStatusTotal) * 100)
                          : 0;
                      return (
                        <li
                          key={row.label}
                          className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface2/30 px-3 py-2"
                        >
                          <span className="flex min-w-0 items-center gap-2 text-[12.5px] font-medium text-ink">
                            <span
                              aria-hidden="true"
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: row.color }}
                            />
                            {row.label}
                          </span>
                          <span className="tnum shrink-0 text-[12px] text-muted">
                            <span className="font-semibold text-ink">{row.value}</span> · {percent}%
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="text-[11px] leading-relaxed text-muted sm:col-span-2">
                    Counts cover every task in your account (not just this range). Overdue tasks
                    are pending tasks whose due date has passed.
                  </p>
                </div>
              )}
            </section>

            {/* Category distribution */}
            <section className="card min-w-0 p-4 sm:p-5" aria-label="Activity by category">
              <CardHeader
                icon={<Layers className="h-[18px] w-[18px]" />}
                title="Activity by Category"
                subtitle="Where your focus minutes and scheduled event time went in this range."
              />
              {data.categories.length === 0 ? (
                <EmptyState
                  compact
                  className="mt-4"
                  icon={Layers}
                  title="No focus or event time recorded"
                  description="Complete a focus session linked to a task, or add a calendar event in this range, to see your category split."
                />
              ) : (
                <div className="mt-4 space-y-4">
                  <div
                    className="w-full min-w-0"
                    style={{ height: Math.max(160, data.categories.length * 44 + 24) }}
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={data.categories}
                        layout="vertical"
                        margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
                        barCategoryGap={10}
                      >
                        <XAxis
                          type="number"
                          hide
                          domain={[0, 'dataMax']}
                        />
                        <YAxis
                          type="category"
                          dataKey="label"
                          width={92}
                          tick={{ fill: palette.axis, fontSize: 12 }}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip
                          contentStyle={TOOLTIP_STYLE}
                          labelStyle={TOOLTIP_LABEL_STYLE}
                          itemStyle={TOOLTIP_ITEM_STYLE}
                          cursor={{ fill: 'rgb(var(--muted) / 0.06)' }}
                          formatter={(value) => [formatMinutes(Number(value)), 'Total time']}
                        />
                        <Bar dataKey="totalMinutes" name="Total minutes" radius={[0, 8, 8, 0]} maxBarSize={22}>
                          {data.categories.map((entry, index) => (
                            <Cell
                              key={entry.category}
                              fill={
                                entry.color ||
                                PROJECT_COLORS[index % PROJECT_COLORS.length]
                              }
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <ul className="grid gap-2 sm:grid-cols-2">
                    {data.categories.map((entry) => (
                      <li
                        key={entry.category}
                        className="flex items-center gap-2.5 rounded-xl border border-line bg-surface2/30 px-3 py-2.5"
                      >
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: entry.color }}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12.5px] font-semibold text-ink">
                            {entry.label}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-muted">
                            {formatMinutes(entry.focusMinutes)} focus ·{' '}
                            {formatMinutes(entry.scheduledMinutes)} scheduled
                          </p>
                        </div>
                        <span className="tnum shrink-0 text-[12.5px] font-semibold text-ink">
                          {formatMinutes(entry.totalMinutes)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-[11px] leading-relaxed text-muted">
                    Focus minutes come from completed focus sessions linked to a task (unlinked
                    sessions count as Other). Scheduled minutes come from calendar events.
                  </p>
                </div>
              )}
            </section>
          </div>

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
                  dotColor={
                    insight.label === 'Most active category' &&
                    data.insights.mostActiveCategory
                      ? data.categories.find(
                          (entry) =>
                            entry.category === data.insights.mostActiveCategory?.category,
                        )?.color
                      : undefined
                  }
                />
              ))}
            </div>
          </section>

          {/* Heatmap */}
          <section aria-label="Activity heatmap">
            <div className="mb-3 flex items-center gap-2">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Activity Heatmap</h2>
              <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-accent">
                Daily intensity
              </span>
            </div>
            {heatmapQuery.isLoading ? (
              <ChartSkeleton />
            ) : heatmapQuery.isError ? (
              <div className="card min-w-0 p-4 sm:p-5">
                <div className="flex flex-col items-center gap-2 rounded-xl border border-danger/25 bg-danger/10 px-4 py-4 text-center">
                  <p className="text-[13px] font-medium text-danger">Could not load heatmap data.</p>
                  <Button size="sm" variant="secondary" onClick={() => void heatmapQuery.refetch()}>
                    Try again
                  </Button>
                </div>
              </div>
            ) : heatmapQuery.data ? (
              <HeatmapChart data={heatmapQuery.data} />
            ) : (
              <EmptyState compact className="mt-4" icon={CalendarRange} title="No activity for this range" description="Complete tasks or focus sessions to fill in the heatmap." />
            )}
          </section>

          {/* Goal trends */}
          <section aria-label="Goal trends">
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
              <GoalsChart data={goalsQuery.data} palette={palette} />
            ) : (
              <EmptyState compact className="mt-4" icon={Target} title="No goal data" description="Set a daily or weekly focus goal to track your progress." />
            )}
          </section>

          {/* Per-project stats */}
          <section aria-label="Per-project statistics">
            <div className="mb-3 flex items-center gap-2">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Projects</h2>
              <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-accent">
                Focus & completion by project
              </span>
            </div>
            {projectsQuery.isLoading ? (
              <ChartSkeleton />
            ) : projectsQuery.isError ? (
              <div className="card min-w-0 p-4 sm:p-5">
                <div className="flex flex-col items-center gap-2 rounded-xl border border-danger/25 bg-danger/10 px-4 py-4 text-center">
                  <p className="text-[13px] font-medium text-danger">Could not load project stats.</p>
                  <Button size="sm" variant="secondary" onClick={() => void projectsQuery.refetch()}>
                    Try again
                  </Button>
                </div>
              </div>
            ) : projectsQuery.data && projectsQuery.data.length > 0 ? (
              <ProjectsChart data={projectsQuery.data} palette={palette} />
            ) : (
              <EmptyState compact className="mt-4" icon={FolderKanban} title="No project activity" description="Link focus sessions to tasks in projects to see breakdowns here." />
            )}
          </section>

          {/* Custom comparison */}
          <section aria-label="Period comparison">
            <div className="mb-3 flex items-center gap-2">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Compare Periods</h2>
              <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-accent">
                Custom range comparison
              </span>
            </div>
            <ComparisonPicker
              currentFrom={range.from}
              onCompare={handleCompare}
              loading={compareLoading.current}
              error={compareError}
              compareFrom={compareFrom}
              compareTo={compareTo}
              setCompareFrom={setCompareFrom}
              setCompareTo={setCompareTo}
            />
            {compareData && <ComparisonChart data={compareData} palette={palette} />}
          </section>

          {/* Export buttons */}
          <section aria-label="Export analytics">
            <div className="mb-3 flex items-center gap-2">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Export</h2>
              <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-accent">
                Download CSV or PDF
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={() => void handleExport('csv')}
                disabled={!rangeValid || isInitialLoading || analyticsQuery.isFetching}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download CSV
              </Button>
              <Button
                variant="secondary"
                onClick={() => void handleExport('pdf')}
                disabled={!rangeValid || isInitialLoading || analyticsQuery.isFetching}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download PDF
              </Button>
            </div>
          </section>

          <div className="flex items-start gap-2.5 rounded-2xl border border-line bg-surface2/30 px-4 py-3.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            <p className="text-[11.5px] leading-relaxed text-muted">
              <span className="font-semibold text-ink/80">How this is calculated:</span> totals
              cover {rangeSummary} ({data.range.days} day{data.range.days === 1 ? '' : 's'}).
              Trend percentages compare against the immediately preceding period of the same
              length. Productivity score blends tasks completed on their due date (60%) with
              progress toward your daily focus goal (40%); days with no due tasks are scored on
              focus alone. Cancelled focus sessions are excluded. Streaks count consecutive days
              with at least one completed focus session.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
