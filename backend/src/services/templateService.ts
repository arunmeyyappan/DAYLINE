import { Project, TaskTemplate, type ITaskTemplate } from '../models';
import { AppError } from '../utils/AppError';
import { addDays, localDateString } from '../utils/date';
import { createTask } from './taskService';
import type {
  ApplyTemplateInput,
  CreateTemplateInput,
  UpdateTemplateInput,
} from '../validators/templateValidators';

async function assertProject(userId: string, projectId?: string | null) {
  if (!projectId) return;
  const exists = await Project.exists({ _id: projectId, userId });
  if (!exists) throw AppError.badRequest('The selected project does not exist.');
}

export async function listTemplates(userId: string) {
  return TaskTemplate.find({ userId }).sort({ updatedAt: -1 });
}

export async function getTemplate(userId: string, templateId: string) {
  const template = await TaskTemplate.findOne({ _id: templateId, userId });
  if (!template) throw AppError.notFound('That template could not be found.');
  return template;
}

export async function createTemplate(userId: string, input: CreateTemplateInput) {
  await assertProject(userId, input.projectId);
  return TaskTemplate.create({
    userId,
    name: input.name,
    title: input.title,
    description: input.description ?? '',
    priority: input.priority ?? 'medium',
    category: input.category ?? 'personal',
    projectId: input.projectId ?? null,
    tags: input.tags ?? [],
    estimateMinutes: input.estimateMinutes ?? null,
    recurrence: input.recurrence ?? 'none',
    dueOffsetDays: input.dueOffsetDays ?? null,
    subtasks: (input.subtasks ?? []).map((subtask) => ({ title: subtask.title })),
  });
}

export async function updateTemplate(
  userId: string,
  templateId: string,
  input: UpdateTemplateInput,
) {
  const template = await getTemplate(userId, templateId);
  await assertProject(userId, input.projectId);
  if (input.name !== undefined) template.name = input.name;
  if (input.title !== undefined) template.title = input.title;
  if (input.description !== undefined) template.description = input.description;
  if (input.priority !== undefined) template.priority = input.priority;
  if (input.category !== undefined) template.category = input.category;
  if (input.projectId !== undefined) {
    template.projectId = input.projectId as unknown as ITaskTemplate['projectId'];
  }
  if (input.tags !== undefined) template.tags = input.tags;
  if (input.estimateMinutes !== undefined) {
    template.estimateMinutes = input.estimateMinutes;
  }
  if (input.recurrence !== undefined) template.recurrence = input.recurrence;
  if (input.dueOffsetDays !== undefined) template.dueOffsetDays = input.dueOffsetDays;
  if (input.subtasks !== undefined) {
    template.subtasks = input.subtasks.map((subtask) => ({
      title: subtask.title,
    })) as unknown as ITaskTemplate['subtasks'];
  }
  await template.save();
  return template;
}

export async function deleteTemplate(userId: string, templateId: string) {
  const template = await TaskTemplate.findOneAndDelete({ _id: templateId, userId });
  if (!template) throw AppError.notFound('That template could not be found.');
  return template;
}

export async function applyTemplate(
  userId: string,
  templateId: string,
  input: ApplyTemplateInput,
  timezone: string,
) {
  const template = await getTemplate(userId, templateId);
  const today = localDateString(new Date(), timezone);
  let dueDate: string | null | undefined = input.dueDate ?? undefined;
  if (dueDate === undefined && template.dueOffsetDays !== null && template.dueOffsetDays !== undefined) {
    dueDate = addDays(today, template.dueOffsetDays);
  }
  return createTask(
    userId,
    {
      title: template.title,
      description: template.description,
      priority: template.priority,
      category: template.category,
      projectId:
        input.projectId !== undefined
          ? input.projectId
          : template.projectId
            ? String(template.projectId)
            : null,
      tags: template.tags,
      estimateMinutes: template.estimateMinutes ?? null,
      recurrence: template.recurrence,
      dueDate: dueDate ?? null,
      subtasks: template.subtasks.map((subtask) => ({ title: subtask.title })),
    },
    timezone,
  );
}
