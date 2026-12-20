import { z } from 'zod';
import { EVENT_CATEGORIES } from '../constants';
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
  startTime: timeSchema,
  endTime: timeSchema,
  location: z.string().trim().max(200).optional(),
  category: enumFrom(EVENT_CATEGORIES).optional(),
  reminderMinutes: z.number().int().min(0).max(10080).nullable().optional(),
};

export const createEventSchema = z
  .object(eventFields)
  .superRefine((value, ctx) => {
    if (value.endTime <= value.startTime) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'The end time must be after the start time.',
        path: ['endTime'],
      });
    }
  });

export const updateEventSchema = z
  .object({
    ...eventFields,
    title: z.string().trim().min(1).max(200).optional(),
    date: dateSchema.optional(),
    startTime: timeSchema.optional(),
    endTime: timeSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Nothing to update.',
  });

export const eventRangeQuerySchema = rangeQuerySchema;
export const eventIdParamsSchema = idParamSchema;

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
