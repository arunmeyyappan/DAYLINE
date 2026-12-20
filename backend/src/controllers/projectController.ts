import { getUser } from '../middleware/auth';
import {
  createProject,
  deleteProject,
  listProjects,
  updateProject,
} from '../services/projectService';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';

export const list = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const projects = await listProjects(user.id);
  sendSuccess(res, { projects });
});

export const create = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const project = await createProject(user.id, req.body);
  sendSuccess(res, { project }, 201);
});

export const update = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const project = await updateProject(user.id, req.params.id, req.body);
  sendSuccess(res, { project });
});

export const remove = asyncHandler(async (req, res) => {
  const user = getUser(req);
  await deleteProject(user.id, req.params.id);
  sendSuccess(res, { deleted: true });
});
