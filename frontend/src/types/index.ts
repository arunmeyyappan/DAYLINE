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
  | 'notes'
  | 'miniCalendar'
  | 'goals';

export type WidgetSize = 'small' | 'medium' | 'large' | 'full';

export type AccentColor =
  | 'indigo'
  | 'violet'
  | 'emerald'
  | 'rose'
  | 'amber'
  | 'sky'
  | 'teal';

export type FontScale = 'sm' | 'md' | 'lg';

export interface AccessibilityPreferences {
  reducedMotion: boolean;
  highContrast: boolean;
  fontScale: FontScale;
}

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
  emailVerified: boolean;
  /** False for Google-only accounts (no password set). */
  hasPassword: boolean;
  /** Whether a Google identity is linked to this account. */
  hasGoogle: boolean;
  /** Cloudinary URL of the profile photo, or null when none is set. */
  avatarUrl: string | null;
  createdAt: string;
}

export interface AuthSessionInfo {
  id: string;
  userAgent: string;
  ip: string;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  current: boolean;
}

export interface AuthAuditEvent {
  id: string;
  action: string;
  success: boolean;
  ip: string;
  userAgent: string;
  createdAt: string;
}

export interface OtpConfig {
  length: number;
  expiresInMinutes: number;
  maxAttempts: number;
  resendCooldownSeconds: number;
}

export interface DashboardWidgetPreference {
  id: WidgetId;
  visible: boolean;
  order: number;
  /** Widget width span; defaults to medium when omitted by older clients. */
  size?: WidgetSize;
}

export interface FocusSettings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  longBreakInterval: number;
  /** Start the suggested break automatically when a focus block completes. */
  autoStartBreaks: boolean;
  /** Pause a running timer after a period with no user activity. */
  idleDetection: boolean;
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
  accentColor: AccentColor;
  accessibility: AccessibilityPreferences;
  timezoneAutoSync: boolean;
  weekStartsOn: 0 | 1;
  timeFormat: TimeFormat;
  focus: FocusSettings;
  dailyFocusGoalMinutes: number;
  weeklyFocusGoalMinutes: number;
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

export type TaskStage = 'todo' | 'doing' | 'done';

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
  estimateMinutes: number | null;
  focusMinutes: number;
  order: number;
  stage: TaskStage;
  dependsOn: string[];
  reminderAt: string | null;
  recurrence: Recurrence;
  status: 'pending' | 'completed';
  completedAt: string | null;
  completedOn: string | null;
  subtasks: Subtask[];
  createdAt: string;
  updatedAt: string;
}

export interface TaskTemplate {
  id: string;
  userId: string;
  name: string;
  title: string;
  description: string;
  priority: TaskPriority;
  category: TaskCategory;
  projectId: string | null;
  tags: string[];
  estimateMinutes: number | null;
  recurrence: Recurrence;
  dueOffsetDays: number | null;
  subtasks: Array<{ id: string; title: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface HabitDay {
  date: string;
  completed: boolean;
}

export interface Habit {
  id: string;
  userId: string;
  name: string;
  description: string;
  frequency: 'daily' | 'weekdays' | 'weekly';
  targetPerWeek: number;
  category: TaskCategory;
  completedDates: string[];
  archived: boolean;
  order: number;
  currentStreak: number;
  bestStreak: number;
  completedToday: boolean;
  completedThisWeek: number;
  last7Days: HabitDay[];
  createdAt: string;
  updatedAt: string;
}

export interface HabitInputPayload {
  name: string;
  description?: string;
  frequency?: Habit['frequency'];
  targetPerWeek?: number;
  category?: TaskCategory;
}

export type TaskPriorityStage = TaskStage;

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
  estimateMinutes?: number | null;
  stage?: TaskStage;
  dependsOn?: string[];
}

export interface CalendarEvent {
  id: string;
  userId: string;
  title: string;
  description: string;
  date: string;
  /** Inclusive end date for multi-day events, or null for single-day events. */
  endDate: string | null;
  startTime: string;
  endTime: string;
  allDay: boolean;
  location: string;
  category: TaskCategory;
  reminderMinutes: number | null;
  recurrence: Recurrence;
  recurrenceEndDate: string | null;
  /** Present on virtual occurrences expanded from a recurring series. */
  seriesDate?: string;
  seriesEndDate?: string | null;
  isRecurringOccurrence?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EventInputPayload {
  title: string;
  description?: string;
  date: string;
  endDate?: string | null;
  startTime?: string;
  endTime?: string;
  allDay?: boolean;
  location?: string;
  category?: TaskCategory;
  reminderMinutes?: number | null;
  recurrence?: Recurrence;
  recurrenceEndDate?: string | null;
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
  weekGoalMinutes: number;
  weekGoalPercent: number;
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

export interface AnalyticsProject {
  projectId: string;
  name: string;
  color: string;
  archived: boolean;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  completedInRange: number;
  dueInRange: number;
  focusMinutes: number;
  completionRate: number | null;
}

export interface AnalyticsHeatmapDay {
  date: string;
  focusMinutes: number;
  tasksCompleted: number;
  score: number;
  focusPercent: number;
  level: number;
}

export interface AnalyticsHeatmap {
  range: { from: string; to: string; days: number };
  goalMinutes: number;
  maxFocusMinutes: number;
  activeDays: number;
  days: AnalyticsHeatmapDay[];
}

export interface AnalyticsGoalDay {
  date: string;
  focusMinutes: number;
  tasksCompleted: number;
  goalMinutes: number;
  percent: number;
  met: boolean;
}

export interface AnalyticsGoalWeek {
  weekStart: string;
  focusMinutes: number;
  tasksCompleted: number;
  goalMinutes: number;
  percent: number;
  met: boolean;
  daysTracked: number;
}

export interface AnalyticsGoalTrends {
  range: { from: string; to: string; days: number };
  dailyGoalMinutes: number;
  weeklyGoalMinutes: number;
  days: AnalyticsGoalDay[];
  weeks: AnalyticsGoalWeek[];
  summary: {
    totalFocusMinutes: number;
    averageDailyFocusMinutes: number;
    daysMet: number;
    daysTracked: number;
    dailyAdherencePercent: number;
    weeksMet: number;
    totalWeeks: number;
    weeklyAdherencePercent: number;
  };
}

export interface AnalyticsCompareMetric {
  key: string;
  label: string;
  current: number;
  comparison: number;
  change: number | null;
}

export interface AnalyticsCompare {
  current: {
    range: { from: string; to: string; days: number };
    summary: AnalyticsOverview['summary'];
    hasData: boolean;
  };
  comparison: {
    range: { from: string; to: string; days: number };
    summary: AnalyticsOverview['summary'];
    hasData: boolean;
  };
  deltas: {
    tasksCompleted: number | null;
    focusMinutes: number | null;
    totalScheduledMinutes: number | null;
    averageScore: number | null;
    totalSessions: number | null;
  };
  metrics: AnalyticsCompareMetric[];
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
  projects?: AnalyticsProject[];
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
