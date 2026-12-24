import { z } from 'zod';
import { HABIT_FREQUENCIES, TASK_CATEGORIES } from '../constants';
import { dateSchema, enumFrom, idParamSchema, optionalDateSchema } from './common';

const habitFields = {
  name: z.string().trim().min(1, 'Give the habit a name').max(120),
  description: z.string().max(1000).optional(),
  frequency: enumFrom(HABIT_FREQUENCIES).optional(),
  targetPerWeek: z.number().int().min(1).max(7).optional(),
  category: enumFrom(TASK_CATEGORIES).optional(),
};

export const createHabitSchema = z.object(habitFields);

export const updateHabitSchema = z
  .object({
    ...habitFields,
    name: z.string().trim().min(1).max(120).optional(),
    archived: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Nothing to update.',
  });

export const habitIdParamsSchema = idParamSchema;

export const toggleHabitSchema = z.object({ date: dateSchema });

export const habitListQuerySchema = z.object({
  today: optionalDateSchema,
  includeArchived: z
    .union([z.boolean(), z.string()])
    .transform((value) => value === true || value === 'true')
    .optional(),
});

export type CreateHabitInput = z.infer<typeof createHabitSchema>;
export type UpdateHabitInput = z.infer<typeof updateHabitSchema>;
export type HabitListQuery = z.infer<typeof habitListQuerySchema>;
