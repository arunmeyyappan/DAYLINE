import { z } from 'zod';
import { FOCUS_TYPES } from '../constants';
import {
  dateSchema,
  enumFrom,
  idParamSchema,
  objectIdSchema,
  pageQuerySchema,
} from './common';

export const startFocusSchema = z.object({
  type: enumFrom(FOCUS_TYPES),
  plannedMinutes: z.coerce
    .number()
    .int()
    .min(1, 'Sessions must be at least one minute')
    .max(180, 'Sessions cannot exceed 180 minutes'),
  taskId: objectIdSchema.nullable().optional(),
});

export const focusHistoryQuerySchema = pageQuerySchema.extend({
  type: enumFrom(FOCUS_TYPES).optional(),
  status: z.enum(['running', 'paused', 'completed', 'cancelled']).optional(),
  from: dateSchema.optional(),
  to: dateSchema.optional(),
});

export const focusNoteSchema = z.object({
  note: z.string().trim().max(1000),
});

export const focusStatsQuerySchema = z.object({
  today: dateSchema,
});

export const focusIdParamsSchema = idParamSchema;

export type StartFocusInput = z.infer<typeof startFocusSchema>;
