import { z } from 'zod';
import { EVENT_CATEGORIES, RECURRENCES } from '../constants';
import {
  dateSchema,
  enumFrom,
  idParamSchema,
  rangeQuerySchema,
  timeSchema,
} from './common';

const eventFields = {
  title: z.string().trim().min(1, 'Give your event a title').max(200),
  description: z.string().max(4000).optional(),
  date: dateSchema,
  endDate: dateSchema.nullable().optional(),
  startTime: timeSchema.optional(),
  endTime: timeSchema.optional(),
  allDay: z.boolean().optional(),
  location: z.string().trim().max(200).optional(),
  category: enumFrom(EVENT_CATEGORIES).optional(),
  reminderMinutes: z.number().int().min(0).max(10080).nullable().optional(),
  recurrence: enumFrom(RECURRENCES).optional(),
  recurrenceEndDate: dateSchema.nullable().optional(),
};

type EventRefineShape = {
  date?: string;
  endDate?: string | null;
  startTime?: string;
  endTime?: string;
  allDay?: boolean;
  recurrence?: string;
  recurrenceEndDate?: string | null;
};

function refineEvent(
  value: EventRefineShape,
  ctx: z.RefinementCtx,
  requireTimes: boolean,
) {
  const allDay = value.allDay === true;
  if (!allDay) {
    if (requireTimes && value.startTime === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Pick a start time.',
        path: ['startTime'],
      });
    }
    if (requireTimes && value.endTime === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Pick an end time.',
        path: ['endTime'],
      });
    }
    if (
      value.startTime !== undefined &&
      value.endTime !== undefined &&
      value.endTime <= value.startTime
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'The end time must be after the start time.',
        path: ['endTime'],
      });
    }
  }
  if (value.date && value.endDate && value.endDate < value.date) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'The end date must be on or after the start date.',
      path: ['endDate'],
    });
  }
  if (value.date && value.recurrenceEndDate && value.recurrenceEndDate < value.date) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'The repeat end date must be on or after the start date.',
      path: ['recurrenceEndDate'],
    });
  }
}

export const createEventSchema = z
  .object(eventFields)
  .superRefine((value, ctx) => refineEvent(value, ctx, true));

export const updateEventSchema = z
  .object({
    ...eventFields,
    title: z.string().trim().min(1).max(200).optional(),
    date: dateSchema.optional(),
  })
  .superRefine((value, ctx) => refineEvent(value, ctx, false))
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Nothing to update.',
  });

export const importEventsSchema = z.object({
  ics: z.string().min(1, 'Paste or upload an ICS calendar.').max(1_000_000),
});

export const eventRangeQuerySchema = rangeQuerySchema;
export const eventIdParamsSchema = idParamSchema;

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type ImportEventsInput = z.infer<typeof importEventsSchema>;
