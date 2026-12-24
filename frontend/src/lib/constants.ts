import type {
  AccentColor,
  DashboardWidgetPreference,
  FocusType,
  FontScale,
  TaskCategory,
  TaskPriority,
  TimeFormat,
  WidgetId,
  WidgetSize,
} from '../types';

export const CATEGORY_META: Record<
  TaskCategory,
  { label: string; color: string }
> = {
  work: { label: 'Work', color: '#8B78F6' },
  development: { label: 'Development', color: '#5BA7F7' },
  learning: { label: 'Learning', color: '#E8A34D' },
  personal: { label: 'Personal', color: '#48B88A' },
  college: { label: 'College', color: '#E36C78' },
  health: { label: 'Health', color: '#3FC1B0' },
  errands: { label: 'Errands', color: '#B98AF0' },
  other: { label: 'Other', color: '#9A9AA8' },
};

export const CATEGORY_OPTIONS = Object.entries(CATEGORY_META).map(
  ([value, meta]) => ({ value: value as TaskCategory, label: meta.label }),
);

export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; rank: number }
> = {
  low: { label: 'Low', rank: 0 },
  medium: { label: 'Medium', rank: 1 },
  high: { label: 'High', rank: 2 },
  urgent: { label: 'Urgent', rank: 3 },
};

export const PRIORITY_OPTIONS = (
  Object.keys(PRIORITY_META) as TaskPriority[]
).map((value) => ({ value, label: PRIORITY_META[value].label }));

export const RECURRENCE_OPTIONS = [
  { value: 'none', label: 'Does not repeat' },
  { value: 'daily', label: 'Every day' },
  { value: 'weekdays', label: 'Every weekday' },
  { value: 'weekly', label: 'Every week' },
  { value: 'monthly', label: 'Every month' },
] as const;

export const FOCUS_PRESETS = [
  {
    id: 'classic',
    label: 'Classic',
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    longBreakInterval: 4,
  },
  {
    id: 'deep',
    label: 'Deep work',
    focusMinutes: 50,
    shortBreakMinutes: 10,
    longBreakMinutes: 20,
    longBreakInterval: 3,
  },
  {
    id: 'sprint',
    label: 'Sprint',
    focusMinutes: 15,
    shortBreakMinutes: 3,
    longBreakMinutes: 10,
    longBreakInterval: 4,
  },
  {
    id: 'ultradian',
    label: 'Ultradian',
    focusMinutes: 90,
    shortBreakMinutes: 20,
    longBreakMinutes: 30,
    longBreakInterval: 2,
  },
] as const;

export const FOCUS_MODE_META: Record<
  FocusType,
  { label: string; shortLabel: string; blurb: string }
> = {
  focus: {
    label: 'Focus',
    shortLabel: 'Focus',
    blurb: 'One thing at a time. Protect this block.',
  },
  short_break: {
    label: 'Short break',
    shortLabel: 'Short break',
    blurb: 'Step away, stretch, breathe.',
  },
  long_break: {
    label: 'Long break',
    shortLabel: 'Long break',
    blurb: 'You earned a proper reset.',
  },
};

export const WIDGET_META: Record<
  WidgetId,
  { label: string; description: string }
> = {
  progress: {
    label: 'Daily Progress',
    description: "Today's tasks and completion ring.",
  },
  schedule: {
    label: "Today's Schedule",
    description: 'Your next activity with a live countdown.',
  },
  timer: {
    label: 'Focus Timer',
    description: 'Live timer controls and a shortcut to the Focus Room.',
  },
  productivity: {
    label: 'Daily Productivity',
    description: 'Focus time, sessions, score and streak.',
  },
  upcoming: {
    label: 'Upcoming Activities',
    description: 'Events on the horizon, in chronological order.',
  },
  quickActions: {
    label: 'Quick Actions',
    description: 'One-tap shortcuts for common actions.',
  },
  summary: {
    label: 'Daily Summary',
    description: 'A concise, data-driven snapshot of your day.',
  },
  notes: {
    label: 'Notes',
    description: 'Quick notes and pinned thoughts.',
  },
  miniCalendar: {
    label: 'Mini Calendar',
    description: 'A compact month view with your busy days highlighted.',
  },
  goals: {
    label: 'Goal Progress',
    description: 'Daily focus goal, streak and this week at a glance.',
  },
};

export const DEFAULT_WIDGET_SIZES: Partial<Record<WidgetId, WidgetSize>> = {
  summary: 'full',
  miniCalendar: 'medium',
};

export const DEFAULT_WIDGETS: DashboardWidgetPreference[] = (
  Object.keys(WIDGET_META) as WidgetId[]
).map((id, index) => ({
  id,
  visible: true,
  order: index,
  size: DEFAULT_WIDGET_SIZES[id] ?? 'medium',
}));

export const WIDGET_SIZE_OPTIONS: Array<{ value: WidgetSize; label: string }> = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
  { value: 'full', label: 'Full width' },
];

export const ACCENT_COLOR_OPTIONS: Array<{
  id: AccentColor;
  label: string;
  swatch: string;
}> = [
  { id: 'indigo', label: 'Indigo', swatch: '#8B78F6' },
  { id: 'violet', label: 'Violet', swatch: '#A855F7' },
  { id: 'emerald', label: 'Emerald', swatch: '#10B981' },
  { id: 'rose', label: 'Rose', swatch: '#F43F5E' },
  { id: 'amber', label: 'Amber', swatch: '#F59E0B' },
  { id: 'sky', label: 'Sky', swatch: '#0EA5E9' },
  { id: 'teal', label: 'Teal', swatch: '#14B8A6' },
];

export const FONT_SCALE_OPTIONS: Array<{ value: FontScale; label: string }> = [
  { value: 'sm', label: 'Compact' },
  { value: 'md', label: 'Default' },
  { value: 'lg', label: 'Large' },
];

export const REMINDER_OPTIONS = [
  { value: '', label: 'No reminder' },
  { value: '0', label: 'At start time' },
  { value: '5', label: '5 minutes before' },
  { value: '10', label: '10 minutes before' },
  { value: '15', label: '15 minutes before' },
  { value: '30', label: '30 minutes before' },
  { value: '60', label: '1 hour before' },
  { value: '1440', label: '1 day before' },
];

export const PROJECT_COLORS = [
  '#8B78F6',
  '#5BA7F7',
  '#48B88A',
  '#E8A34D',
  '#E36C78',
  '#3FC1B0',
  '#B98AF0',
  '#F0789A',
];

export function formatMinutes(totalMinutes: number): string {
  const minutes = Math.max(0, Math.round(totalMinutes));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.ceil(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/** Formats an HH:mm string for display, honouring the 12h/24h preference. */
export function formatTimeValue(
  time: string,
  format: TimeFormat = '24h',
): string {
  if (format === '24h') return time;
  const [hours, minutes] = time.split(':').map(Number);
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 || 12;
  return `${hour12}:${String(minutes).padStart(2, '0')} ${suffix}`;
}

export function formatTimeRange(
  start: string,
  end: string,
  format: TimeFormat = '24h',
): string {
  return `${formatTimeValue(start, format)} – ${formatTimeValue(end, format)}`;
}

export function formatReminderLabel(minutes: number): string {
  if (minutes === 0) return 'At start';
  if (minutes < 60) return `${minutes} min before`;
  if (minutes === 60) return '1 hour before';
  if (minutes === 1440) return '1 day before';
  return `${Math.round(minutes / 60)} hours before`;
}

export const CHART_PALETTES = {
  light: {
    accent: '#8B78F6',
    accentSoft: '#A8A0FF',
    success: '#48B88A',
    warning: '#E8A34D',
    danger: '#E36C78',
    grid: '#E8E8EF',
    axis: '#777783',
    surface: '#FFFFFF',
    ink: '#17171D',
  },
  dark: {
    accent: '#A18AFF',
    accentSoft: '#7770E8',
    success: '#5CC79B',
    warning: '#F0B468',
    danger: '#EE7D88',
    grid: 'rgba(255,255,255,0.08)',
    axis: '#999AAA',
    surface: '#141620',
    ink: '#F6F6FA',
  },
} as const;

export const TIMEZONE_FALLBACKS = [
  'UTC',
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Paris',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Australia/Sydney',
];
