import { getUser } from '../middleware/auth';
import {
  completeTask,
  createTask,
  deleteTask,
  getTask,
  getTaskStats,
  listTasks,
  reopenTask,
  updateTask,
} from '../services/taskService';
import { localDateString } from '../utils/date';
import { asyncHandler } from '../utils/asyncHandler';
import { sendPaginated, sendSuccess } from '../utils/response';
import type {
  CreateTaskInput,
  TaskListQuery,
  UpdateTaskInput,
} from '../validators/taskValidators';

export const list = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const query = req.query as unknown as TaskListQuery;
  const today = query.today ?? localDateString(new Date(), user.timezone);
  const result = await listTasks(user.id, query, today);
  sendPaginated(res, result.items, result.pagination);
});

export const stats = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const query = req.query as { today?: string };
  const today = query.today ?? localDateString(new Date(), user.timezone);
  const result = await getTaskStats(user.id, today, user.timezone);
  sendSuccess(res, result);
});

export const getOne = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const task = await getTask(user.id, req.params.id);
  sendSuccess(res, { task });
});

export const create = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const task = await createTask(
    user.id,
    req.body as CreateTaskInput,
    user.timezone,
  );
  sendSuccess(res, { task }, 201);
});

export const update = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const task = await updateTask(
    user.id,
    req.params.id,
    req.body as UpdateTaskInput,
    user.timezone,
  );
  sendSuccess(res, { task });
});

export const remove = asyncHandler(async (req, res) => {
  const user = getUser(req);
  await deleteTask(user.id, req.params.id, user.timezone);
  sendSuccess(res, { deleted: true });
});

export const complete = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const result = await completeTask(user.id, req.params.id, user.timezone);
  sendSuccess(res, {
    task: result.task,
    nextTask: result.nextTask,
  });
});

export const reopen = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const task = await reopenTask(user.id, req.params.id, user.timezone);
  sendSuccess(res, { task });
});
