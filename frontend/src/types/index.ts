export type TaskCategory =
  | 'work'
  | 'development'
  | 'learning'
  | 'personal'
  | 'college'
  | 'health'
  | 'errands'
  | 'other';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export type Recurrence = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly';

export type FocusType = 'focus' | 'short_break' | 'long_break';

export type WidgetId =
  | 'progress'
  | 'schedule'
  | 'timer'
  | 'productivity'
  | 'upcoming'
  | 'quickActions'
  | 'summary'
  | 'notes';

export type SettingsTheme =
  | 'light'
  | 'dark'
  | 'system'
  | 'sunrise'
  | 'ocean'
  | 'midnight';

/** Legacy alias kept for compatibility; prefer SettingsTheme. */
export type ThemeMode = SettingsTheme;

export type TimeFormat = '12h' | '24h';

export interface User {
  id: string;
  name: string;
  email: string;
  timezone: string;
  /** False for Google-only accounts (no password set). */
  hasPassword: boolean;
  /** Cloudinary URL of the profile photo, or null when none is set. */
  avatarUrl: string | null;
  createdAt: string;
}

export interface DashboardWidgetPreference {
  id: WidgetId;
  visible: boolean;
  order: number;
}

export interface FocusSettings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  longBreakInterval: number;
}

export interface NotificationPreferences {
  taskReminders: boolean;
  eventReminders: boolean;
  focusReminders: boolean;
  browserNotifications: boolean;
}

export interface Settings {
  id: string;
  theme: ThemeMode;
  weekStartsOn: 0 | 1;
  timeFormat: TimeFormat;
  focus: FocusSettings;
  dailyFocusGoalMinutes: number;
  notifications: NotificationPreferences;
  dashboardWidgets: DashboardWidgetPreference[];
  /** True once the user finishes or skips the first-run product tour. */
  onboardingCompleted: boolean;
}

export interface Project {
  id: string;
  userId: string;
  name: string;
  color: string;
  archived: boolean;
  pendingCount: number;
  completedCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface Task {
  id: string;
  userId: string;
  projectId: string | null;
  title: string;
  description: string;
  dueDate: string | null;
  dueTime: string | null;
  priority: TaskPriority;
  priorityRank: number;
  category: TaskCategory;
  tags: string[];
  reminderAt: string | null;
  recurrence: Recurrence;
  status: 'pending' | 'completed';
  completedAt: string | null;
  completedOn: string | null;
  subtasks: Subtask[];
  createdAt: string;
  updatedAt: string;
}

export interface TaskStats {
  today: string;
  timezone: string;
  weekStart: string;
  weekEnd: string;
  todayTotal: number;
  todayCompleted: number;
  todayPending: number;
  todayPercent: number;
  pending: number;
  overdue: number;
  completedToday: number;
  completedThisWeek: number;
  dueThisWeek: number;
  completedDueThisWeek: number;
  weeklyPercent: number;
  total: number;
  completedAll: number;
}

export interface TaskInputPayload {
  title: string;
  description?: string;
  dueDate?: string | null;
  dueTime?: string | null;
  priority?: TaskPriority;
  category?: TaskCategory;
  projectId?: string | null;
  tags?: string[];
  reminderAt?: string | null;
  recurrence?: Recurrence;
  subtasks?: Array<{ id?: string; title: string; completed?: boolean }>;
}

export interface CalendarEvent {
  id: string;
  userId: string;
  title: string;
  description: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  category: TaskCategory;
  reminderMinutes: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface EventInputPayload {
  title: string;
  description?: string;
  date: string;
  startTime: string;
  endTime: string;
  location?: string;
  category?: TaskCategory;
  reminderMinutes?: number | null;
}

export interface FocusTaskRef {
  id: string;
  title: string;
  category: TaskCategory;
}

export interface FocusSession {
  id: string;
  userId: string;
  taskId: string | FocusTaskRef | null;
  type: FocusType;
  plannedMinutes: number;
  startedAt: string;
  endedAt: string | null;
  pausedAt: string | null;
  totalPausedMs: number;
  durationMinutes: number;
  status: 'running' | 'paused' | 'completed' | 'cancelled';
  date: string;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActiveFocus {
  session: FocusSession;
  remainingSeconds: number;
  endsAt: string | null;
  serverNow: string;
}

export interface FocusStats {
  today: string;
  todayMinutes: number;
  todaySessions: number;
  weekStart: string;
  weekMinutes: number;
  weekSessions: number;
  currentStreak: number;
  bestStreak: number;
  goalMinutes: number;
  goalPercent: number;
}

export interface AnalyticsDay {
  date: string;
  tasksDue: number;
  tasksCompleted: number;
  tasksCompletedDue: number;
  focusMinutes: number;
  scheduledMinutes: number;
  score: number;
}

export interface AnalyticsCategory {
  category: TaskCategory;
  label: string;
  color: string;
  focusMinutes: number;
  scheduledMinutes: number;
  totalMinutes: number;
}

export interface AnalyticsInsights {
  mostProductiveDay: {
    date: string;
    score: number;
    focusMinutes: number;
    tasksCompleted: number;
  } | null;
  averageDailyFocusMinutes: number;
  taskCompletionRate: number | null;
  bestFocusStreak: number;
  mostActiveCategory: {
    category: TaskCategory;
    label: string;
    minutes: number;
    focusMinutes: number;
  } | null;
  activeDays: number;
}

export interface AnalyticsOverview {
  range: { from: string; to: string; days: number };
  summary: {
    totalTasksCompleted: number;
    totalFocusMinutes: number;
    totalSessions: number;
    totalScheduledMinutes: number;
    averageScore: number;
    currentStreak: number;
    bestStreak: number;
    tasks: {
      total: number;
      completed: number;
      pending: number;
      overdue: number;
      completionRate: number | null;
    };
    comparison: {
      tasksCompletedChange: number | null;
      focusMinutesChange: number | null;
    };
  };
  series: AnalyticsDay[];
  categories: AnalyticsCategory[];
  insights: AnalyticsInsights;
  hasData: boolean;
}

export interface Note {
  id: string;
  userId: string;
  title: string;
  content: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  type: 'system' | 'focus' | 'task' | 'event';
  title: string;
  body: string;
  link: string;
  read: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export interface Paginated<T> {
  items: T[];
  pagination: Pagination;
}

export interface NotificationListResponse extends Paginated<AppNotification> {
  unreadCount: number;
}

export interface DailySnapshot {
  date: string;
  tasksDue: number;
  tasksCompleted: number;
  focusMinutes: number;
  focusSessions: number;
  scheduledMinutes: number;
  productivityScore: number;
}

export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  error?: ApiErrorPayload;
}
