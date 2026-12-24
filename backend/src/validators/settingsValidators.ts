import { z } from 'zod';
import { dashboardWidgetSchema } from './common';

const focusDurationsSchema = z
  .object({
    focusMinutes: z.number().int().min(1).max(180),
    shortBreakMinutes: z.number().int().min(1).max(60),
    longBreakMinutes: z.number().int().min(1).max(120),
    longBreakInterval: z.number().int().min(2).max(12),
    autoStartBreaks: z.boolean(),
    idleDetection: z.boolean(),
  })
  .partial();

const notificationPreferencesSchema = z
  .object({
    taskReminders: z.boolean(),
    eventReminders: z.boolean(),
    focusReminders: z.boolean(),
    browserNotifications: z.boolean(),
  })
  .partial();

export const SETTINGS_THEMES = [
  'light',
  'dark',
  'system',
  'sunrise',
  'ocean',
  'midnight',
] as const;

export const ACCENT_COLORS = [
  'indigo',
  'violet',
  'emerald',
  'rose',
  'amber',
  'sky',
  'teal',
] as const;

const accessibilitySchema = z
  .object({
    reducedMotion: z.boolean(),
    highContrast: z.boolean(),
    fontScale: z.enum(['sm', 'md', 'lg']),
  })
  .partial();

export const updateSettingsSchema = z
  .object({
    theme: z.enum(SETTINGS_THEMES).optional(),
    accentColor: z.enum(ACCENT_COLORS).optional(),
    accessibility: accessibilitySchema.optional(),
    timezoneAutoSync: z.boolean().optional(),
    weekStartsOn: z.union([z.literal(0), z.literal(1)]).optional(),
    timeFormat: z.enum(['12h', '24h']).optional(),
    focus: focusDurationsSchema.optional(),
    dailyFocusGoalMinutes: z.number().int().min(15).max(720).optional(),
    weeklyFocusGoalMinutes: z.number().int().min(60).max(5040).optional(),
    notifications: notificationPreferencesSchema.optional(),
    dashboardWidgets: z.array(dashboardWidgetSchema).max(30).optional(),
    onboardingCompleted: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Nothing to update.',
  });

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
