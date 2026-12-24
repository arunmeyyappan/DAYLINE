import { getUser } from '../middleware/auth';
import {
  addDependency,
  bulkTaskAction,
  completeTask,
  createTask,
  deleteTask,
  getTask,
  getTaskStats,
  listTasks,
  presentTask,
  previewQuickAdd,
  quickAddTask,
  removeDependency,
  reorderTasks,
  reopenTask,
  updateTask,
} from '../services/taskService';
import { localDateString } from '../utils/date';
import { asyncHandler } from '../utils/asyncHandler';
import { sendPaginated, sendSuccess } from '../utils/response';
import type {
  BulkTaskInput,
  CreateTaskInput,
  QuickAddInput,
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
  sendSuccess(res, { task: await presentTask(user.id, task) });
});

export const create = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const task = await createTask(
    user.id,
    req.body as CreateTaskInput,
    user.timezone,
  );
  sendSuccess(res, { task: await presentTask(user.id, task) }, 201);
});

export const update = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const task = await updateTask(
    user.id,
    req.params.id,
    req.body as UpdateTaskInput,
    user.timezone,
  );
  sendSuccess(res, { task: await presentTask(user.id, task) });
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
    task: await presentTask(user.id, result.task),
    nextTask: result.nextTask ? await presentTask(user.id, result.nextTask) : null,
  });
});

export const reopen = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const task = await reopenTask(user.id, req.params.id, user.timezone);
  sendSuccess(res, { task: await presentTask(user.id, task) });
});

export const quickAdd = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const result = await quickAddTask(
    user.id,
    req.body as QuickAddInput,
    user.timezone,
  );
  sendSuccess(
    res,
    { task: await presentTask(user.id, result.task), parsed: result.parsed },
    201,
  );
});

export const quickAddPreview = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const body = req.body as QuickAddInput;
  const today = body.today ?? localDateString(new Date(), user.timezone);
  sendSuccess(res, { parsed: previewQuickAdd(body.text, today) });
});

export const bulk = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const result = await bulkTaskAction(
    user.id,
    req.body as BulkTaskInput,
    user.timezone,
  );
  sendSuccess(res, result);
});

export const reorder = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const result = await reorderTasks(user.id, (req.body as { ids: string[] }).ids);
  sendSuccess(res, result);
});

export const addTaskDependency = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const task = await addDependency(
    user.id,
    req.params.id,
    (req.body as { dependsOnId: string }).dependsOnId,
  );
  sendSuccess(res, { task: await presentTask(user.id, task) });
});

export const removeTaskDependency = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const task = await removeDependency(
    user.id,
    req.params.id,
    req.params.dependsOnId,
  );
  sendSuccess(res, { task: await presentTask(user.id, task) });
});
