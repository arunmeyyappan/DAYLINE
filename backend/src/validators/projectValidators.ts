import { z } from 'zod';
import { idParamSchema } from './common';

export const createProjectSchema = z.object({
  name: z.string().trim().min(1, 'Name your project').max(60),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour such as #8B78F6')
    .optional(),
});

export const updateProjectSchema = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    color: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour such as #8B78F6')
      .optional(),
    archived: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Nothing to update.',
  });

export const projectIdParamsSchema = idParamSchema;

export const createNoteSchema = z.object({
  title: z.string().trim().max(120).optional(),
  content: z.string().trim().min(1, 'Write something first').max(10000),
  pinned: z.boolean().optional(),
});

export const updateNoteSchema = z
  .object({
    title: z.string().trim().max(120).optional(),
    content: z.string().trim().min(1).max(10000).optional(),
    pinned: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Nothing to update.',
  });

export const noteIdParamsSchema = idParamSchema;
