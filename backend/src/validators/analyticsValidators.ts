import { z } from 'zod';
import { dateSchema, pageQuerySchema, rangeQuerySchema } from './common';

export const analyticsRangeQuerySchema = rangeQuerySchema;

export const analyticsSeriesQuerySchema = z
  .object({
    from: dateSchema,
    to: dateSchema,
    granularity: z.enum(['day', 'week']).default('day'),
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

export const notificationListQuerySchema = pageQuerySchema.extend({
  unreadOnly: z
    .union([z.literal('true'), z.literal('false')])
    .optional()
    .transform((value) => value === 'true'),
});

export const analyticsDateQuerySchema = z.object({ date: dateSchema });
