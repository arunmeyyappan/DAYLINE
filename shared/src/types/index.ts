/**
 * DAYLINE - Shared Type Definitions
 * Core types used across frontend, backend, and windows-agent
 */

// ============================================
// Base Types
// ============================================

export interface BaseEntity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserSettings {
  theme: 'light' | 'dark' | 'system';
  timezone: string;
  language: string;
  dateFormat: '12h' | '24h';
  weekStart: 0 | 1; // 0 = Sunday, 1 = Monday
  notifications: {
    enabled: boolean;
    taskReminders: boolean;
    calendarAlerts: boolean;
    focusComplete: boolean;
    pcAlerts: boolean;
  };
  focus: {
    defaultFocusDuration: number; // minutes
    defaultShortBreak: number;
    defaultLongBreak: number;
    longBreakInterval: number; // sessions
    autoStartBreaks: boolean;
    autoStartFocus: boolean;
    dailyGoalMinutes: number;
    soundEnabled: boolean;
    soundVolume: number; // 0-1
  };
  dashboard: {
    widgetOrder: string[];
    hiddenWidgets: string[];
    compactMode: boolean;
  };
}

// ============================================
// User & Authentication
// ============================================

export interface User extends BaseEntity {
  email: string;
  name: string;
  avatar?: string;
  settings: UserSettings;
  lastLoginAt?: Date;
  isActive: boolean;
}

export interface Device extends BaseEntity {
  userId: string;
  name: string;
  type: 'windows' | 'android' | 'ios' | 'web' | 'unknown';
  platform?: string;
  platformVersion?: string;
  appVersion?: string;
  deviceId: string; // Unique hardware/browser fingerprint
  publicKey?: string; // For device pairing encryption
  lastSeenAt: Date;
  isOnline: boolean;
  isTrusted: boolean;
  pushToken?: string; // For mobile push notifications
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface JWTPayload {
  sub: string; // userId
  deviceId: string;
  type: 'access' | 'refresh';
  iat: number;
  exp: number;
}

// ============================================
// Tasks
// ============================================

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled';
export type TaskCategory = 'today' | 'upcoming' | 'overdue' | 'completed' | 'all';

export interface Task extends BaseEntity {
  userId: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate?: Date;
  startDate?: Date;
  completedAt?: Date;
  projectId?: string;
  tags: string[];
  reminders: TaskReminder[];
  recurrence?: TaskRecurrence;
  estimatedMinutes?: number;
  actualMinutes?: number;
  order: number; // For drag-and-drop ordering
  source: 'local' | 'microsoft_todo';
  externalId?: string; // For sync with external services
  lastSyncedAt?: Date;
}

export interface TaskReminder {
  id: string;
  offsetMinutes: number; // Minutes before due date (negative = before)
  triggered: boolean;
}

export interface TaskRecurrence {
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';
  interval: number; // Every N periods
  daysOfWeek?: number[]; // 0-6 for weekly
  dayOfMonth?: number; // 1-31 for monthly
  endDate?: Date;
  occurrences?: number;
}

export interface TaskStats {
  total: number;
  completed: number;
  pending: number;
  overdue: number;
  todayCompleted: number;
  todayTotal: number;
  completionRate: number;
  weeklyCompletion: Array<{ date: string; completed: number; total: number }>;
}

// ============================================
// Projects
// ============================================

export interface Project extends BaseEntity {
  userId: string;
  name: string;
  description?: string;
  color: string; // Hex color
  icon?: string; // Lucide icon name
  isArchived: boolean;
  taskCount: number;
  order: number;
}

// ============================================
// Calendar & Events
// ============================================

export interface CalendarEvent extends BaseEntity {
  userId: string;
  title: string;
  description?: string;
  location?: string;
  startTime: Date;
  endTime: Date;
  allDay: boolean;
  color: string;
  calendarId: string;
  reminders: EventReminder[];
  recurrence?: EventRecurrence;
  attendees?: EventAttendee[];
  source: 'local' | 'google';
  externalId?: string;
  lastSyncedAt?: Date;
  isCancelled: boolean;
}

export interface EventReminder {
  id: string;
  offsetMinutes: number;
  triggered: boolean;
}

export interface EventRecurrence {
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  interval: number;
  daysOfWeek?: number[];
  dayOfMonth?: number;
  endDate?: Date;
  occurrences?: number;
  rrule?: string; // RFC 5545 RRULE string
}

export interface EventAttendee {
  email: string;
  name?: string;
  status: 'needsAction' | 'accepted' | 'declined' | 'tentative';
}

export interface Calendar extends BaseEntity {
  userId: string;
  name: string;
  description?: string;
  color: string;
  isPrimary: boolean;
  isVisible: boolean;
  source: 'local' | 'google';
  externalId?: string;
  accessRole?: 'owner' | 'writer' | 'reader' | 'freeBusyReader';
}

export interface TimelineEvent {
  event: CalendarEvent;
  isCurrent: boolean;
  isUpcoming: boolean;
  isPast: boolean;
  progress: number; // 0-1, progress through event
}

// ============================================
// Focus Sessions
// ============================================

export type FocusSessionType = 'focus' | 'short_break' | 'long_break';
export type FocusSessionStatus = 'running' | 'paused' | 'completed' | 'interrupted' | 'cancelled';

export interface FocusSession extends BaseEntity {
  userId: string;
  type: FocusSessionType;
  status: FocusSessionStatus;
  plannedDuration: number; // minutes
  actualDuration?: number; // minutes
  startedAt: Date;
  endedAt?: Date;
  pausedAt?: Date;
  totalPausedDuration: number; // milliseconds
  taskId?: string;
  projectId?: string;
  notes?: string;
  isManualEntry: boolean;
}

export interface FocusState {
  sessionId?: string;
  type: FocusSessionType;
  status: FocusSessionStatus;
  plannedDuration?: number; // minutes
  plannedEndTime?: Date; // Server timestamp for persistence
  remainingMs: number;
  elapsedMs: number;
  completedSessions: number; // Focus sessions completed in current cycle
}

export interface FocusStats {
  todayFocusMinutes: number;
  todaySessions: number;
  weeklyFocusMinutes: number;
  weeklySessions: number;
  monthlyFocusMinutes: number;
  currentStreak: number; // Days
  longestStreak: number;
  dailyGoalMinutes: number;
  completionPercentage: number;
  sessionsByType: Record<FocusSessionType, number>;
  averageSessionLength: number;
  history: Array<{
    date: string;
    focusMinutes: number;
    sessions: number;
  }>;
}

// ============================================
// Notes
// ============================================

export interface Note extends BaseEntity {
  userId: string;
  title: string;
  content: string; // Markdown or plain text
  tags: string[];
  isPinned: boolean;
  color?: string;
  attachments?: NoteAttachment[];
}

export interface NoteAttachment {
  id: string;
  name: string;
  type: string;
  url: string;
  size: number;
}

// ============================================
// Notifications
// ============================================

export type NotificationType =
  | 'task_due'
  | 'task_overdue'
  | 'event_starting'
  | 'event_reminder'
  | 'focus_complete'
  | 'break_complete'
  | 'pc_connected'
  | 'pc_disconnected'
  | 'pc_alert'
  | 'sync_complete'
  | 'sync_error'
  | 'system';

export interface Notification extends BaseEntity {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  isRead: boolean;
  readAt?: Date;
  actionUrl?: string;
  priority: 'low' | 'normal' | 'high';
}

// ============================================
// PC Monitoring
// ============================================

export interface SystemMetrics {
  timestamp: Date;
  cpu: {
    usage: number; // 0-100
    cores: number;
    model: string;
    speed: number; // MHz
    temperatures?: number[]; // Per core
  };
  memory: {
    total: number; // bytes
    used: number; // bytes
    free: number; // bytes
    active: number;
    available: number;
    swapTotal: number;
    swapUsed: number;
  };
  disks: Array<{
    device: string;
    mount: string;
    fstype: string;
    total: number;
    used: number;
    free: number;
    usedPercent: number;
  }>;
  network: {
    interfaces: Array<{
      name: string;
      ip4: string;
      ip6: string;
      mac: string;
      speed: number; // Mbps
      rxBytes: number;
      txBytes: number;
      rxSec: number; // bytes/sec
      txSec: number;
    }>;
  };
  battery?: {
    percentage: number; // 0-100
    charging: boolean;
    timeRemaining?: number; // minutes
    capacity: number; // Wh
    cycleCount: number;
  };
  os: {
    platform: string;
    distro: string;
    release: string;
    kernel: string;
    arch: string;
    uptime: number; // seconds
    hostname: string;
  };
  processes: {
    total: number;
    running: number;
    sleeping: number;
    topCpu: Array<{ pid: number; name: string; cpu: number; mem: number }>;
    topMem: Array<{ pid: number; name: string; cpu: number; mem: number }>;
  };
}

export interface PCStatus {
  deviceId: string;
  name: string;
  isOnline: boolean;
  lastHeartbeat: Date;
  metrics?: SystemMetrics;
  agentVersion: string;
  capabilities: string[]; // Supported actions
}

export interface PCAction {
  id: string;
  type: 'open_app' | 'open_url' | 'notify' | 'custom';
  label: string;
  description?: string;
  icon: string;
  payload: Record<string, unknown>;
  requiresConfirmation: boolean;
}

// ============================================
// Integrations
// ============================================

export interface IntegrationConfig {
  id: string;
  userId: string;
  type: 'google_calendar' | 'microsoft_todo';
  isConnected: boolean;
  connectedAt?: Date;
  lastSyncAt?: Date;
  lastSyncStatus: 'success' | 'error' | 'pending' | 'never';
  lastSyncError?: string;
  settings: Record<string, unknown>;
  // Encrypted tokens stored separately
}

export interface GoogleCalendarTokens {
  accessToken: string;
  refreshToken: string;
  expiryDate: number;
  scope: string;
}

export interface MicrosoftTodoTokens {
  accessToken: string;
  refreshToken: string;
  expiryDate: number;
  scope: string;
}

// ============================================
// WebSocket Events
// ============================================

export interface SocketEvents {
  // Connection
  'device:connected': { deviceId: string; userId: string };
  'device:disconnected': { deviceId: string; userId: string };

  // System metrics
  'system:metrics': SystemMetrics;
  'system:heartbeat': { deviceId: string; timestamp: Date };

  // Tasks
  'task:created': Task;
  'task:updated': Task;
  'task:completed': { taskId: string; userId: string };
  'task:deleted': { taskId: string; userId: string };

  // Calendar
  'calendar:event-created': CalendarEvent;
  'calendar:event-updated': CalendarEvent;
  'calendar:event-deleted': { eventId: string; userId: string };

  // Focus
  'focus:started': FocusSession;
  'focus:paused': { sessionId: string; userId: string };
  'focus:resumed': { sessionId: string; userId: string };
  'focus:completed': FocusSession;

  // Notifications
  'notification:new': Notification;

  // PC Actions
  'pc:action-request': { actionId: string; payload: Record<string, unknown> };
  'pc:action-response': { actionId: string; success: boolean; result?: unknown; error?: string };
}

// Client -> Server events
export interface ClientSocketEvents {
  'auth': { token: string };
  'device:register': { deviceId: string; type: Device['type']; name: string };
  'focus:start': { type: FocusSessionType; taskId?: string; projectId?: string };
  'focus:pause': { sessionId: string };
  'focus:resume': { sessionId: string };
  'focus:complete': { sessionId: string; notes?: string };
  'pc:action-execute': { actionId: string; payload: Record<string, unknown> };
  'pc:request-metrics': { deviceId: string };
  'subscribe': { channels: string[] };
  'unsubscribe': { channels: string[] };
}

// Server -> Client events
export interface ServerSocketEvents extends SocketEvents {
  'auth:success': { user: User };
  'auth:error': { message: string };
  'error': { code: string; message: string };
  'sync:full': {
    tasks: Task[];
    events: CalendarEvent[];
    projects: Project[];
    notes: Note[];
    settings: UserSettings;
    focusStats: FocusStats;
  };
  'sync:delta': {
    tasks?: { created: Task[]; updated: Task[]; deleted: string[] };
    events?: { created: CalendarEvent[]; updated: CalendarEvent[]; deleted: string[] };
    notes?: { created: Note[]; updated: Note[]; deleted: string[] };
  };
}

// ============================================
// API Types
// ============================================

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta?: {
    pagination?: PaginationMeta;
    timestamp: Date;
  };
}

export interface PaginationParams {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  meta: ApiResponse['meta'] & {
    pagination: PaginationMeta;
  };
}

// ============================================
// Query Keys (for TanStack Query)
// ============================================

export const queryKeys = {
  user: ['user'] as const,
  settings: ['user', 'settings'] as const,
  devices: ['devices'] as const,
  device: (id: string) => ['devices', id] as const,
  tasks: (filters?: TaskFilters) => ['tasks', filters] as const,
  task: (id: string) => ['tasks', id] as const,
  taskStats: ['tasks', 'stats'] as const,
  projects: ['projects'] as const,
  project: (id: string) => ['projects', id] as const,
  events: (filters?: EventFilters) => ['events', filters] as const,
  event: (id: string) => ['events', id] as const,
  calendars: ['calendars'] as const,
  calendar: (id: string) => ['calendars', id] as const,
  focusSessions: (filters?: FocusSessionFilters) => ['focus', 'sessions', filters] as const,
  focusStats: ['focus', 'stats'] as const,
  focusState: ['focus', 'state'] as const,
  notes: (filters?: NoteFilters) => ['notes', filters] as const,
  note: (id: string) => ['notes', id] as const,
  notifications: (filters?: NotificationFilters) => ['notifications', filters] as const,
  unreadCount: ['notifications', 'unread'] as const,
  pcStatus: ['pc', 'status'] as const,
  pcMetrics: (deviceId: string, range?: MetricRange) => ['pc', 'metrics', deviceId, range] as const,
  integrations: ['integrations'] as const,
  integration: (id: string) => ['integrations', id] as const,
} as const;

export interface TaskFilters {
  status?: TaskStatus;
  priority?: TaskPriority;
  projectId?: string;
  category?: TaskCategory;
  search?: string;
  startDate?: Date;
  endDate?: Date;
  tags?: string[];
}

export interface EventFilters {
  calendarId?: string;
  startDate?: Date;
  endDate?: Date;
  search?: string;
}

export interface FocusSessionFilters {
  type?: FocusSessionType;
  startDate?: Date;
  endDate?: Date;
  taskId?: string;
  projectId?: string;
}

export interface NoteFilters {
  tags?: string[];
  search?: string;
  isPinned?: boolean;
}

export interface NotificationFilters {
  isRead?: boolean;
  type?: NotificationType;
  startDate?: Date;
  endDate?: Date;
}

export type MetricRange = '1h' | '6h' | '24h' | '7d' | '30d';