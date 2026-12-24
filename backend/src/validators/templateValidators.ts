import { z } from 'zod';
import { RECURRENCES, TASK_CATEGORIES, TASK_PRIORITIES } from '../constants';
import {
  enumFrom,
  idParamSchema,
  objectIdSchema,
  optionalDateSchema,
} from './common';

const templateFields = {
  name: z.string().trim().min(1, 'Give the template a name').max(120),
  title: z.string().trim().min(1, 'Give the task a title').max(200),
  description: z.string().max(4000).optional(),
  priority: enumFrom(TASK_PRIORITIES).optional(),
  category: enumFrom(TASK_CATEGORIES).optional(),
  projectId: objectIdSchema.nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(24)).max(10).optional(),
  estimateMinutes: z.number().int().min(1).max(1440).nullable().optional(),
  recurrence: enumFrom(RECURRENCES).optional(),
  dueOffsetDays: z.number().int().min(0).max(365).nullable().optional(),
  subtasks: z
    .array(z.object({ title: z.string().trim().min(1).max(200) }))
    .max(50)
    .optional(),
};

export const createTemplateSchema = z.object(templateFields);

export const updateTemplateSchema = z
  .object({
    ...templateFields,
    name: z.string().trim().min(1).max(120).optional(),
    title: z.string().trim().min(1).max(200).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Nothing to update.',
  });

export const templateIdParamsSchema = idParamSchema;

export const applyTemplateSchema = z.object({
  dueDate: optionalDateSchema,
  projectId: objectIdSchema.nullable().optional(),
});

export type CreateTemplateInput = z.infer<typeof createTemplateSchema>;
export type UpdateTemplateInput = z.infer<typeof updateTemplateSchema>;
export type ApplyTemplateInput = z.infer<typeof applyTemplateSchema>;
