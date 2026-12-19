import { z } from 'zod';
import { TaskPriority, TaskStatus, TaskCategory } from '@dayline/shared';

export const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  name: z.string().min(2, 'Name must be at least 2 characters').max(100),
});

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
});

export const updateProfileSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  avatar: z.string().url().optional(),
});

export const userSettingsSchema = z.object({
  theme: z.enum(['light', 'dark', 'system']).optional(),
  timezone: z.string().optional(),
  language: z.string().optional(),
  dateFormat: z.enum(['12h', '24h']).optional(),
  weekStart: z.union([z.literal(0), z.literal(1)]).optional(),
  notifications: z.object({
    enabled: z.boolean().optional(),
    taskReminders: z.boolean().optional(),
    calendarAlerts: z.boolean().optional(),
    focusComplete: z.boolean().optional(),
    pcAlerts: z.boolean().optional(),
  }).optional(),
  focus: z.object({
    defaultFocusDuration: z.number().int().min(1).max(120).optional(),
    defaultShortBreak: z.number().int().min(1).max(60).optional(),
    defaultLongBreak: z.number().int().min(1).max(120).optional(),
    longBreakInterval: z.number().int().min(2).max(10).optional(),
    autoStartBreaks: z.boolean().optional(),
    autoStartFocus: z.boolean().optional(),
    dailyGoalMinutes: z.number().int().min(15).max(480).optional(),
    soundEnabled: z.boolean().optional(),
    soundVolume: z.number().min(0).max(1).optional(),
  }).optional(),
  dashboard: z.object({
    widgetOrder: z.array(z.string()).optional(),
    hiddenWidgets: z.array(z.string()).optional(),
    compactMode: z.boolean().optional(),
  }).optional(),
});

export const createTaskSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  description: z.string().max(5000).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  dueDate: z.coerce.date().optional(),
  startDate: z.coerce.date().optional(),
  projectId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  tags: z.array(z.string().max(50)).default([]),
  reminders: z.array(z.object({
    id: z.string(),
    offsetMinutes: z.number().int(),
    triggered: z.boolean().default(false),
  })).default([]),
  recurrence: z.object({
    frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly', 'custom']),
    interval: z.number().int().min(1).default(1),
    daysOfWeek: z.array(z.number().int().min(0).max(6)).optional(),
    dayOfMonth: z.number().int().min(1).max(31).optional(),
    endDate: z.coerce.date().optional(),
    occurrences: z.number().int().min(1).optional(),
  }).optional(),
  estimatedMinutes: z.number().int().min(0).optional(),
});

export const updateTaskSchema = createTaskSchema.partial();

export const taskFiltersSchema = z.object({
  status: z.enum(['pending', 'in_progress', 'completed', 'cancelled']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  projectId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  category: z.enum(['today', 'upcoming', 'overdue', 'completed', 'all']).optional(),
  search: z.string().optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  tags: z.array(z.string()).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const createProjectSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  icon: z.string().optional(),
});

export const updateProjectSchema = createProjectSchema.partial();

export const createEventSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(5000).optional(),
  location: z.string().max(500).optional(),
  startTime: z.coerce.date(),
  endTime: z.coerce.date(),
  allDay: z.boolean().default(false),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  calendarId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  reminders: z.array(z.object({
    id: z.string(),
    offsetMinutes: z.number().int(),
    triggered: z.boolean().default(false),
  })).default([]),
  recurrence: z.object({
    frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
    interval: z.number().int().min(1).default(1),
    daysOfWeek: z.array(z.number().int().min(0).max(6)).optional(),
    dayOfMonth: z.number().int().min(1).max(31).optional(),
    endDate: z.coerce.date().optional(),
    occurrences: z.number().int().min(1).optional(),
    rrule: z.string().optional(),
  }).optional(),
  attendees: z.array(z.object({
    email: z.string().email(),
    name: z.string().optional(),
    status: z.enum(['needsAction', 'accepted', 'declined', 'tentative']).default('needsAction'),
  })).optional(),
}).refine(data => data.endTime > data.startTime, {
  message: 'End time must be after start time',
  path: ['endTime'],
});

export const updateEventSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200).optional(),
  description: z.string().max(5000).optional(),
  location: z.string().max(500).optional(),
  startTime: z.coerce.date().optional(),
  endTime: z.coerce.date().optional(),
  allDay: z.boolean().default(false).optional(),
  calendarId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  reminders: z.array(z.object({
    id: z.string(),
    offsetMinutes: z.number().int(),
    triggered: z.boolean().default(false),
  })).default([]).optional(),
  recurrence: z.object({
    frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
    interval: z.number().int().min(1).default(1),
    daysOfWeek: z.array(z.number().int().min(0).max(6)).optional(),
    dayOfMonth: z.number().int().min(1).max(31).optional(),
    endDate: z.coerce.date().optional(),
    occurrences: z.number().int().min(1).optional(),
    rrule: z.string().optional(),
  }).optional(),
  attendees: z.array(z.object({
    email: z.string().email(),
    name: z.string().optional(),
    status: z.enum(['needsAction', 'accepted', 'declined', 'tentative']).default('needsAction'),
  })).optional(),
}).refine(data => !data.startTime || !data.endTime || data.endTime > data.startTime, {
  message: 'End time must be after start time',
  path: ['endTime'],
});

export const eventFiltersSchema = z.object({
  calendarId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const createCalendarSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  isPrimary: z.boolean().default(false),
  isVisible: z.boolean().default(true),
});

export const updateCalendarSchema = createCalendarSchema.partial();

export const createFocusSessionSchema = z.object({
  type: z.enum(['focus', 'short_break', 'long_break']),
  taskId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  projectId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  plannedDuration: z.number().int().min(1).max(480).optional(),
});

export const updateFocusSessionSchema = z.object({
  status: z.enum(['running', 'paused', 'completed', 'interrupted', 'cancelled']).optional(),
  actualDuration: z.number().int().min(0).optional(),
  endedAt: z.coerce.date().optional(),
  notes: z.string().max(2000).optional(),
});

export const focusSessionFiltersSchema = z.object({
  type: z.enum(['focus', 'short_break', 'long_break']).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  taskId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  projectId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const createNoteSchema = z.object({
  title: z.string().min(1).max(200),
  content: z.string().max(50000),
  tags: z.array(z.string().max(50)).default([]),
  isPinned: z.boolean().default(false),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
});

export const updateNoteSchema = createNoteSchema.partial();

export const noteFiltersSchema = z.object({
  tags: z.array(z.string()).optional(),
  search: z.string().optional(),
  isPinned: z.boolean().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const notificationFiltersSchema = z.object({
  isRead: z.boolean().optional(),
  type: z.enum([
    'task_due', 'task_overdue', 'event_starting', 'event_reminder',
    'focus_complete', 'break_complete', 'pc_connected', 'pc_disconnected',
    'pc_alert', 'sync_complete', 'sync_error', 'system'
  ]).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const deviceRegisterSchema = z.object({
  deviceId: z.string().min(1),
  type: z.enum(['windows', 'android', 'ios', 'web', 'unknown']),
  name: z.string().min(1).max(100),
  platform: z.string().optional(),
  platformVersion: z.string().optional(),
  appVersion: z.string().optional(),
  publicKey: z.string().optional(),
});

export const pcActionSchema = z.object({
  actionId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  payload: z.record(z.unknown()).optional(),
});