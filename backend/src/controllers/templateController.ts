import { getUser } from '../middleware/auth';
import {
  applyTemplate,
  createTemplate,
  deleteTemplate,
  listTemplates,
  updateTemplate,
} from '../services/templateService';
import { presentTask } from '../services/taskService';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';
import type {
  ApplyTemplateInput,
  CreateTemplateInput,
  UpdateTemplateInput,
} from '../validators/templateValidators';

export const list = asyncHandler(async (req, res) => {
  const user = getUser(req);
  sendSuccess(res, { templates: await listTemplates(user.id) });
});

export const create = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const template = await createTemplate(user.id, req.body as CreateTemplateInput);
  sendSuccess(res, { template }, 201);
});

export const update = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const template = await updateTemplate(
    user.id,
    req.params.id,
    req.body as UpdateTemplateInput,
  );
  sendSuccess(res, { template });
});

export const remove = asyncHandler(async (req, res) => {
  const user = getUser(req);
  await deleteTemplate(user.id, req.params.id);
  sendSuccess(res, { deleted: true });
});

export const apply = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const task = await applyTemplate(
    user.id,
    req.params.id,
    req.body as ApplyTemplateInput,
    user.timezone,
  );
  sendSuccess(res, { task: await presentTask(user.id, task) }, 201);
});
