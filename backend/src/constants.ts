export const TASK_CATEGORIES = [
  'work',
  'development',
  'learning',
  'personal',
  'college',
  'health',
  'errands',
  'other',
] as const;

export const TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;

export const RECURRENCES = [
  'none',
  'daily',
  'weekdays',
  'weekly',
  'monthly',
] as const;

export const EVENT_CATEGORIES = TASK_CATEGORIES;

export const FOCUS_TYPES = ['focus', 'short_break', 'long_break'] as const;

export const DASHBOARD_WIDGET_IDS = [
  'progress',
  'schedule',
  'timer',
  'productivity',
  'upcoming',
  'quickActions',
  'summary',
  'notes',
] as const;

export type TaskCategory = (typeof TASK_CATEGORIES)[number];
export type TaskPriority = (typeof TASK_PRIORITIES)[number];
export type Recurrence = (typeof RECURRENCES)[number];
export type FocusType = (typeof FOCUS_TYPES)[number];
export type DashboardWidgetId = (typeof DASHBOARD_WIDGET_IDS)[number];

export const CATEGORY_LABELS: Record<TaskCategory, string> = {
  work: 'Work',
  development: 'Development',
  learning: 'Learning',
  personal: 'Personal',
  college: 'College',
  health: 'Health',
  errands: 'Errands',
  other: 'Other',
};

export const CATEGORY_COLORS: Record<TaskCategory, string> = {
  work: '#8B78F6',
  development: '#5BA7F7',
  learning: '#E8A34D',
  personal: '#48B88A',
  college: '#E36C78',
  health: '#3FC1B0',
  errands: '#B98AF0',
  other: '#9A9AA8',
};
