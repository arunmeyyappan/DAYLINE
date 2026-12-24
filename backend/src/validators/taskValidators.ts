import { z } from 'zod';
import {
  RECURRENCES,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STAGES,
} from '../constants';
import {
  enumFrom,
  idParamSchema,
  objectIdSchema,
  optionalDateSchema,
  optionalTimeSchema,
  pageQuerySchema,
} from './common';

const subtaskSchema = z.object({
  id: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid subtask identifier')
    .optional(),
  title: z.string().trim().min(1, 'Subtask needs a title').max(200),
  completed: z.boolean().optional(),
});

const baseTaskFields = {
  title: z.string().trim().min(1, 'Give your task a title').max(200),
  description: z.string().max(4000).optional(),
  dueDate: optionalDateSchema,
  dueTime: optionalTimeSchema,
  priority: enumFrom(TASK_PRIORITIES).optional(),
  category: enumFrom(TASK_CATEGORIES).optional(),
  projectId: objectIdSchema.nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(24)).max(10).optional(),
  reminderAt: z
    .string()
    .datetime({ offset: true, message: 'Reminder must be a valid ISO date' })
    .nullable()
    .optional(),
  recurrence: enumFrom(RECURRENCES).optional(),
  subtasks: z.array(subtaskSchema).max(50).optional(),
  estimateMinutes: z.number().int().min(1).max(1440).nullable().optional(),
  stage: enumFrom(TASK_STAGES).optional(),
  dependsOn: z.array(objectIdSchema).max(20).optional(),
};

export const createTaskSchema = z
  .object(baseTaskFields)
  .superRefine((value, ctx) => {
    if (value.dueTime && !value.dueDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'A due date is required when a due time is set.',
        path: ['dueDate'],
      });
    }
  });

export const updateTaskSchema = z
  .object({
    ...baseTaskFields,
    title: z.string().trim().min(1).max(200).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Nothing to update.',
  })
  .superRefine((value, ctx) => {
    if (value.dueTime && value.dueDate === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'A due date is required when a due time is set.',
        path: ['dueDate'],
      });
    }
  });

export const taskListQuerySchema = pageQuerySchema.extend({
  view: z
    .enum(['today', 'upcoming', 'overdue', 'completed', 'all'])
    .default('all'),
  today: optionalDateSchema,
  /** Exact due-date filter (used by the calendar timeline for daily deadlines). */
  dueDate: optionalDateSchema,
  search: z.string().trim().max(120).optional(),
  priority: enumFrom(TASK_PRIORITIES).optional(),
  category: enumFrom(TASK_CATEGORIES).optional(),
  projectId: objectIdSchema.optional(),
  tag: z.string().trim().max(24).optional(),
  stage: enumFrom(TASK_STAGES).optional(),
  sort: z
    .enum(['dueDate', 'priority', 'createdAt', 'updatedAt', 'title', 'manual'])
    .default('dueDate'),
  direction: z.enum(['asc', 'desc']).default('asc'),
});

export const taskStatsQuerySchema = z.object({
  today: optionalDateSchema,
});

export const taskIdParamsSchema = idParamSchema;

export const quickAddSchema = z.object({
  text: z.string().trim().min(1, 'Type something to add').max(500),
  today: optionalDateSchema,
  projectId: objectIdSchema.nullable().optional(),
});

export const bulkTaskSchema = z.object({
  action: z.enum(['complete', 'reopen', 'delete', 'update']),
  ids: z.array(objectIdSchema).min(1).max(100),
  payload: z
    .object({
      priority: enumFrom(TASK_PRIORITIES).optional(),
      category: enumFrom(TASK_CATEGORIES).optional(),
      projectId: objectIdSchema.nullable().optional(),
      dueDate: optionalDateSchema,
      dueTime: optionalTimeSchema,
      stage: enumFrom(TASK_STAGES).optional(),
      estimateMinutes: z.number().int().min(1).max(1440).nullable().optional(),
      addTags: z.array(z.string().trim().min(1).max(24)).max(10).optional(),
      removeTags: z.array(z.string().trim().min(1).max(24)).max(10).optional(),
      recurrence: enumFrom(RECURRENCES).optional(),
    })
    .optional(),
});

export const reorderTasksSchema = z.object({
  ids: z.array(objectIdSchema).min(1).max(500),
});

export const dependencyBodySchema = z.object({
  dependsOnId: objectIdSchema,
});

export const dependencyParamsSchema = idParamSchema.extend({
  dependsOnId: objectIdSchema,
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type TaskListQuery = z.infer<typeof taskListQuerySchema>;
export type QuickAddInput = z.infer<typeof quickAddSchema>;
export type BulkTaskInput = z.infer<typeof bulkTaskSchema>;
