import { z } from 'zod';
import { RECURRENCES, TASK_CATEGORIES, TASK_PRIORITIES } from '../constants';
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
  sort: z
    .enum(['dueDate', 'priority', 'createdAt', 'updatedAt', 'title'])
    .default('dueDate'),
  direction: z.enum(['asc', 'desc']).default('asc'),
});

export const taskStatsQuerySchema = z.object({
  today: optionalDateSchema,
});

export const taskIdParamsSchema = idParamSchema;

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type TaskListQuery = z.infer<typeof taskListQuerySchema>;
