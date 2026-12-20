import { z } from 'zod';
import { dashboardWidgetSchema } from './common';

const focusDurationsSchema = z
  .object({
    focusMinutes: z.number().int().min(1).max(180),
    shortBreakMinutes: z.number().int().min(1).max(60),
    longBreakMinutes: z.number().int().min(1).max(120),
    longBreakInterval: z.number().int().min(2).max(12),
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

export const updateSettingsSchema = z
  .object({
    theme: z.enum(['light', 'dark', 'system']).optional(),
    weekStartsOn: z.union([z.literal(0), z.literal(1)]).optional(),
    timeFormat: z.enum(['12h', '24h']).optional(),
    focus: focusDurationsSchema.optional(),
    dailyFocusGoalMinutes: z.number().int().min(15).max(720).optional(),
    notifications: notificationPreferencesSchema.optional(),
    dashboardWidgets: z.array(dashboardWidgetSchema).max(20).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Nothing to update.',
  });

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
