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

export const analyticsExportQuerySchema = z
  .object({
    from: dateSchema,
    to: dateSchema,
    format: z.enum(['csv', 'pdf']).default('csv'),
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

export const analyticsCompareQuerySchema = z
  .object({
    from: dateSchema,
    to: dateSchema,
    compareFrom: dateSchema,
    compareTo: dateSchema,
  })
  .superRefine((value, ctx) => {
    if (value.from > value.to) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'The start date must be before the end date.',
        path: ['from'],
      });
    }
    if (value.compareFrom > value.compareTo) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'The comparison start date must be before the comparison end date.',
        path: ['compareFrom'],
      });
    }
    const span = (from: string, to: string) =>
      Math.round(
        (new Date(`${to}T00:00:00.000Z`).getTime() -
          new Date(`${from}T00:00:00.000Z`).getTime()) /
          86_400_000,
      ) + 1;
    if (span(value.from, value.to) > 366) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Please choose a range of one year or less.',
        path: ['from'],
      });
    }
    if (span(value.compareFrom, value.compareTo) > 366) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Please choose a comparison range of one year or less.',
        path: ['compareFrom'],
      });
    }
  });
