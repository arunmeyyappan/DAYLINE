import { z } from 'zod';
import { TIME_PATTERN, isValidDateString } from '../utils/date';

/** Builds a Zod enum from a readonly string tuple. */
export function enumFrom<T extends string>(values: readonly T[]) {
  return z.enum(values as unknown as [T, ...T[]]);
}

export const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid identifier');

export const dateSchema = z
  .string()
  .refine(isValidDateString, 'Use a valid date (YYYY-MM-DD)');

export const timeSchema = z
  .string()
  .regex(TIME_PATTERN, 'Use a valid time (HH:mm)');

export const optionalDateSchema = dateSchema.nullable().optional();
export const optionalTimeSchema = timeSchema.nullable().optional();

export const idParamSchema = z.object({ id: objectIdSchema });

export const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

export const rangeQuerySchema = z
  .object({
    from: dateSchema,
    to: dateSchema,
  })
  .superRefine((value, ctx) => {
    if (value.from > value.to) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'The start date must be before the end date.',
        path: ['from'],
      });
    }
  });

export const dashboardWidgetSchema = z.object({
  id: enumFrom([
    'progress',
    'schedule',
    'timer',
    'productivity',
    'upcoming',
    'quickActions',
    'summary',
    'notes',
    'miniCalendar',
    'goals',
  ] as const),
  visible: z.boolean(),
  order: z.number().int().min(0).max(50),
  size: z.enum(['small', 'medium', 'large', 'full']).optional(),
});
