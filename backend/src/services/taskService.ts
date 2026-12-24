import { Types, type FilterQuery, type SortOrder } from 'mongoose';
import { FocusSession, Project, Task, type ITask } from '../models';
import type { TaskPriority } from '../constants';
import { AppError } from '../utils/AppError';
import {
  addDays,
  endOfWeek,
  localDateString,
  nextRecurrenceDate,
  startOfWeek,
} from '../utils/date';
import { parseQuickAdd, type ParsedQuickAdd } from '../utils/quickAdd';
import { buildPagination } from '../utils/response';
import type {
  BulkTaskInput,
  CreateTaskInput,
  QuickAddInput,
  TaskListQuery,
  UpdateTaskInput,
} from '../validators/taskValidators';
import { getSettings } from './settingsService';
import { recomputeDay } from './statsService';

const PRIORITY_RANK: Record<TaskPriority, number> = {
  low: 0,
  medium: 1,
  high: 2,
  urgent: 3,
};

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normaliseTags(tags: string[] | undefined): string[] | undefined {
  if (!tags) return undefined;
  const seen = new Set<string>();
  return tags
    .map((tag) => tag.trim())
    .filter((tag) => {
      const key = tag.toLowerCase();
      if (!tag || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

async function assertProjectOwnership(
  userId: string,
  projectId: string | null | undefined,
): Promise<void> {
  if (!projectId) return;
  const exists = await Project.exists({ _id: projectId, userId });
  if (!exists) {
    throw AppError.badRequest('The selected project does not exist.');
  }
}

async function assertDependencies(
  userId: string,
  dependsOn: string[] | undefined,
  selfId?: string,
): Promise<string[]> {
  if (!dependsOn) return [];
  const unique = Array.from(new Set(dependsOn));
  if (selfId && unique.includes(selfId)) {
    throw AppError.badRequest('A task cannot depend on itself.');
  }
  if (unique.length === 0) return [];
  const count = await Task.countDocuments({ _id: { $in: unique }, userId });
  if (count !== unique.length) {
    throw AppError.badRequest('One or more dependent tasks could not be found.');
  }
  return unique;
}

/**
 * Returns true when making `taskId` depend on `candidateIds` would create a
 * cycle (i.e. one of the candidates already depends on the task).
 */
async function wouldCreateCycle(
  userId: string,
  taskId: string,
  candidateIds: string[],
): Promise<boolean> {
  if (candidateIds.length === 0) return false;
  const visited = new Set<string>();
  let frontier = candidateIds;
  while (frontier.length > 0) {
    if (frontier.includes(taskId)) return true;
    const next = frontier.filter((id) => !visited.has(id));
    if (next.length === 0) return false;
    next.forEach((id) => visited.add(id));
    const docs = await Task.find({ userId, _id: { $in: next } })
      .select('dependsOn')
      .lean();
    frontier = docs.flatMap((doc) =>
      (doc.dependsOn ?? []).map((id) => String(id)),
    );
    if (visited.size > 500) return true;
  }
  return false;
}

async function nextOrder(userId: string): Promise<number> {
  const last = await Task.findOne({ userId }).sort({ order: -1 }).select('order').lean();
  return (last?.order ?? 0) + 1;
}

export type TaskJson = Record<string, unknown> & { id: string };

async function focusMinutesByTask(
  userId: string,
  taskIds: Types.ObjectId[],
): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (taskIds.length === 0) return map;
  const rows = await FocusSession.aggregate<{ _id: Types.ObjectId; minutes: number }>([
    {
      $match: {
        userId: new Types.ObjectId(userId),
        taskId: { $in: taskIds },
        type: 'focus',
        status: 'completed',
      },
    },
    { $group: { _id: '$taskId', minutes: { $sum: '$durationMinutes' } } },
  ]);
  for (const row of rows) {
    map.set(String(row._id), Math.round(row.minutes ?? 0));
  }
  return map;
}

/** Serialises tasks consistently, including actual focus minutes per task. */
export async function presentTasks(
  userId: string,
  tasks: ITask[],
): Promise<TaskJson[]> {
  const map = await focusMinutesByTask(
    userId,
    tasks.map((task) => task._id),
  );
  return tasks.map((task) => {
    const json = task.toJSON() as unknown as TaskJson;
    json.focusMinutes = map.get(String(task._id)) ?? 0;
    return json;
  });
}

export async function presentTask(userId: string, task: ITask): Promise<TaskJson> {
  const [json] = await presentTasks(userId, [task]);
  return json;
}

function buildSort(
  sort: TaskListQuery['sort'],
  direction: TaskListQuery['direction'],
  pendingFirst: boolean,
): Record<string, SortOrder> {
  const dir: SortOrder = direction === 'asc' ? 1 : -1;
  const base: Record<string, SortOrder> = {};
  if (pendingFirst) {
    base.status = -1; // pending before completed
  }
  switch (sort) {
    case 'priority':
      base.priorityRank = dir;
      base.dueDate = 1;
      base.dueTime = 1;
      break;
    case 'createdAt':
      base.createdAt = dir;
      break;
    case 'updatedAt':
      base.updatedAt = dir;
      break;
    case 'title':
      base.title = dir;
      break;
    case 'manual':
      base.order = dir;
      break;
    case 'dueDate':
    default:
      base.dueDate = dir;
      base.dueTime = dir;
      base.priorityRank = -1;
      break;
  }
  base._id = 1;
  return base;
}

export async function listTasks(
  userId: string,
  query: TaskListQuery,
  today: string,
) {
  const filter: FilterQuery<ITask> = { userId };

  switch (query.view) {
    case 'today':
      filter.dueDate = today;
      break;
    case 'upcoming':
      filter.status = 'pending';
      filter.dueDate = { $gt: today };
      break;
    case 'overdue':
      filter.status = 'pending';
      filter.dueDate = { $lt: today };
      break;
    case 'completed':
      filter.status = 'completed';
      break;
    case 'all':
    default:
      break;
  }

  if (query.dueDate) filter.dueDate = query.dueDate;
  if (query.priority) filter.priority = query.priority;
  if (query.category) filter.category = query.category;
  if (query.projectId) filter.projectId = query.projectId;
  if (query.stage) filter.stage = query.stage;
  if (query.tag) filter.tags = new RegExp(`^${escapeRegex(query.tag)}$`, 'i');
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [
      { title: pattern },
      { description: pattern },
      { tags: pattern },
      { 'subtasks.title': pattern },
    ];
  }

  const pendingFirst = query.view === 'today' || query.view === 'all';
  const sort = buildSort(query.sort, query.direction, pendingFirst);

  const [items, total] = await Promise.all([
    Task.find(filter)
      .sort(sort)
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    Task.countDocuments(filter),
  ]);

  return {
    items: await presentTasks(userId, items),
    pagination: buildPagination(query.page, query.limit, total),
  };
}

export async function getTask(userId: string, taskId: string) {
  const task = await Task.findOne({ _id: taskId, userId });
  if (!task) throw AppError.notFound('That task could not be found.');
  return task;
}

export async function getTaskStats(
  userId: string,
  today: string,
  timezone: string,
) {
  const settings = await getSettings(userId);
  const weekStart = startOfWeek(today, settings.weekStartsOn);
  const weekEnd = endOfWeek(today, settings.weekStartsOn);

  const [
    todayTotal,
    todayCompleted,
    pending,
    overdue,
    completedToday,
    completedThisWeek,
    dueThisWeek,
    completedDueThisWeek,
    total,
    completedAll,
  ] = await Promise.all([
    Task.countDocuments({ userId, dueDate: today }),
    Task.countDocuments({ userId, dueDate: today, status: 'completed' }),
    Task.countDocuments({ userId, status: 'pending' }),
    Task.countDocuments({
      userId,
      status: 'pending',
      dueDate: { $lt: today, $ne: null },
    }),
    Task.countDocuments({ userId, completedOn: today }),
    Task.countDocuments({
      userId,
      status: 'completed',
      completedOn: { $gte: weekStart, $lte: weekEnd },
    }),
    Task.countDocuments({ userId, dueDate: { $gte: weekStart, $lte: weekEnd } }),
    Task.countDocuments({
      userId,
      dueDate: { $gte: weekStart, $lte: weekEnd },
      status: 'completed',
    }),
    Task.countDocuments({ userId }),
    Task.countDocuments({ userId, status: 'completed' }),
  ]);

  const todayPercent =
    todayTotal > 0 ? Math.round((todayCompleted / todayTotal) * 100) : 0;
  const weeklyPercent =
    dueThisWeek > 0 ? Math.round((completedDueThisWeek / dueThisWeek) * 100) : 0;

  return {
    today,
    timezone,
    weekStart,
    weekEnd,
    todayTotal,
    todayCompleted,
    todayPending: Math.max(0, todayTotal - todayCompleted),
    todayPercent,
    pending,
    overdue,
    completedToday,
    completedThisWeek,
    dueThisWeek,
    completedDueThisWeek,
    weeklyPercent,
    total,
    completedAll,
  };
}

export async function createTask(
  userId: string,
  input: CreateTaskInput,
  timezone: string,
) {
  await assertProjectOwnership(userId, input.projectId);
  const dependsOn = await assertDependencies(userId, input.dependsOn);
  const doneOnCreate = input.stage === 'done';
  const now = new Date();

  const task = await Task.create({
    userId,
    title: input.title,
    description: input.description ?? '',
    dueDate: input.dueDate ?? null,
    dueTime: input.dueTime ?? null,
    priority: input.priority ?? 'medium',
    priorityRank: PRIORITY_RANK[input.priority ?? 'medium'],
    category: input.category ?? 'personal',
    projectId: input.projectId ?? null,
    tags: normaliseTags(input.tags) ?? [],
    estimateMinutes: input.estimateMinutes ?? null,
    order: await nextOrder(userId),
    stage: input.stage ?? 'todo',
    dependsOn,
    status: doneOnCreate ? 'completed' : 'pending',
    completedAt: doneOnCreate ? now : null,
    completedOn: doneOnCreate ? localDateString(now, timezone) : null,
    reminderAt: input.reminderAt ? new Date(input.reminderAt) : null,
    recurrence: input.recurrence ?? 'none',
    subtasks: (input.subtasks ?? []).map((subtask) => ({
      title: subtask.title,
      completed: subtask.completed ?? false,
    })),
  });

  if (task.dueDate) {
    const settings = await getSettings(userId);
    await recomputeDay(userId, task.dueDate, timezone, settings.dailyFocusGoalMinutes);
  }

  return task;
}

export async function updateTask(
  userId: string,
  taskId: string,
  input: UpdateTaskInput,
  timezone: string,
) {
  const task = await Task.findOne({ _id: taskId, userId });
  if (!task) throw AppError.notFound('That task could not be found.');

  await assertProjectOwnership(userId, input.projectId);

  if (input.dependsOn !== undefined) {
    const dependsOn = await assertDependencies(userId, input.dependsOn, taskId);
    if (await wouldCreateCycle(userId, taskId, dependsOn)) {
      throw AppError.badRequest('That dependency would create a circular reference.');
    }
    task.dependsOn = dependsOn.map((id) => new Types.ObjectId(id));
  }

  const previousDueDate = task.dueDate;
  const previousCompletedOn = task.completedOn;

  if (input.title !== undefined) task.title = input.title;
  if (input.description !== undefined) task.description = input.description;
  if (input.dueDate !== undefined) task.dueDate = input.dueDate;
  if (input.dueTime !== undefined) task.dueTime = input.dueTime;
  if (input.priority !== undefined) {
    task.priority = input.priority;
    task.priorityRank = PRIORITY_RANK[input.priority];
  }
  if (input.category !== undefined) task.category = input.category;
  if (input.projectId !== undefined) {
    task.projectId = input.projectId ? new Types.ObjectId(input.projectId) : null;
  }
  if (input.tags !== undefined) task.tags = normaliseTags(input.tags) ?? [];
  if (input.estimateMinutes !== undefined) task.estimateMinutes = input.estimateMinutes;
  if (input.reminderAt !== undefined) {
    task.reminderAt = input.reminderAt ? new Date(input.reminderAt) : null;
  }
  if (input.recurrence !== undefined) task.recurrence = input.recurrence;
  if (input.subtasks !== undefined) {
    task.subtasks = input.subtasks.map((subtask) => ({
      ...(subtask.id ? { _id: subtask.id } : {}),
      title: subtask.title,
      completed: subtask.completed ?? false,
    })) as unknown as ITask['subtasks'];
  }

  if (input.stage !== undefined) {
    task.stage = input.stage;
    if (input.stage === 'done' && task.status !== 'completed') {
      const now = new Date();
      task.status = 'completed';
      task.completedAt = now;
      task.completedOn = localDateString(now, timezone);
    } else if (input.stage !== 'done' && task.status === 'completed') {
      task.status = 'pending';
      task.completedAt = null;
      task.completedOn = null;
    }
  }

  if (task.dueTime && !task.dueDate) {
    throw AppError.badRequest('A due date is required when a due time is set.');
  }

  await task.save();

  const settings = await getSettings(userId);
  const datesToRecompute = new Set<string>();
  if (previousDueDate) datesToRecompute.add(previousDueDate);
  if (task.dueDate) datesToRecompute.add(task.dueDate);
  if (previousCompletedOn) datesToRecompute.add(previousCompletedOn);
  if (task.completedOn) datesToRecompute.add(task.completedOn);

  await Promise.all(
    Array.from(datesToRecompute).map((date) =>
      recomputeDay(userId, date, timezone, settings.dailyFocusGoalMinutes),
    ),
  );

  return task;
}

export async function completeTask(
  userId: string,
  taskId: string,
  timezone: string,
) {
  const task = await Task.findOne({ _id: taskId, userId });
  if (!task) throw AppError.notFound('That task could not be found.');

  if (task.status === 'completed') {
    return { task, nextTask: null };
  }

  if (task.dependsOn.length > 0) {
    const blocking = await Task.find({
      _id: { $in: task.dependsOn },
      userId,
      status: { $ne: 'completed' },
    }).select('title');
    if (blocking.length > 0) {
      throw AppError.conflict('Complete the dependent tasks first.', {
        code: 'DEPENDENCIES_INCOMPLETE',
        dependencies: blocking.map((dep) => ({ id: String(dep._id), title: dep.title })),
      });
    }
  }

  const now = new Date();
  task.status = 'completed';
  task.stage = 'done';
  task.completedAt = now;
  task.completedOn = localDateString(now, timezone);
  await task.save();

  let nextTask: ITask | null = null;
  if (task.recurrence !== 'none' && task.dueDate) {
    const nextDate = nextRecurrenceDate(task.dueDate, task.recurrence);
    if (nextDate) {
      const duplicate = await Task.exists({
        userId,
        title: task.title,
        dueDate: nextDate,
        status: 'pending',
      });
      if (!duplicate) {
        nextTask = await Task.create({
          userId,
          projectId: task.projectId ?? null,
          title: task.title,
          description: task.description,
          dueDate: nextDate,
          dueTime: task.dueTime ?? null,
          priority: task.priority,
          priorityRank: task.priorityRank,
          category: task.category,
          tags: task.tags,
          estimateMinutes: task.estimateMinutes ?? null,
          order: await nextOrder(userId),
          stage: 'todo',
          dependsOn: [],
          reminderAt: null,
          recurrence: task.recurrence,
          subtasks: task.subtasks.map((subtask) => ({
            title: subtask.title,
            completed: false,
          })),
        });
      }
    }
  }

  const settings = await getSettings(userId);
  await recomputeDay(
    userId,
    task.completedOn,
    timezone,
    settings.dailyFocusGoalMinutes,
  );

  return { task, nextTask };
}

export async function reopenTask(
  userId: string,
  taskId: string,
  timezone: string,
) {
  const task = await Task.findOne({ _id: taskId, userId });
  if (!task) throw AppError.notFound('That task could not be found.');
  if (task.status === 'pending') return task;

  const previousCompletedOn = task.completedOn;
  task.status = 'pending';
  task.stage = 'todo';
  task.completedAt = null;
  task.completedOn = null;
  await task.save();

  if (previousCompletedOn) {
    const settings = await getSettings(userId);
    await recomputeDay(
      userId,
      previousCompletedOn,
      timezone,
      settings.dailyFocusGoalMinutes,
    );
  }

  return task;
}

export async function deleteTask(
  userId: string,
  taskId: string,
  timezone: string,
) {
  const task = await Task.findOneAndDelete({ _id: taskId, userId });
  if (!task) throw AppError.notFound('That task could not be found.');

  await Task.updateMany(
    { userId, dependsOn: task._id },
    { $pull: { dependsOn: task._id } },
  );

  if (task.completedOn) {
    const settings = await getSettings(userId);
    await recomputeDay(
      userId,
      task.completedOn,
      timezone,
      settings.dailyFocusGoalMinutes,
    );
  }

  return task;
}

export async function quickAddTask(
  userId: string,
  input: QuickAddInput,
  timezone: string,
): Promise<{ task: ITask; parsed: ParsedQuickAdd }> {
  const today = input.today ?? localDateString(new Date(), timezone);
  const parsed = parseQuickAdd(input.text, today);
  const task = await createTask(
    userId,
    {
      title: parsed.title,
      dueDate: parsed.dueDate,
      dueTime: parsed.dueTime,
      priority: parsed.priority ?? undefined,
      tags: parsed.tags.length > 0 ? parsed.tags : undefined,
      estimateMinutes: parsed.estimateMinutes ?? undefined,
      recurrence: parsed.recurrence ?? undefined,
      projectId: input.projectId ?? undefined,
    },
    timezone,
  );
  return { task, parsed };
}

export function previewQuickAdd(text: string, today: string): ParsedQuickAdd {
  return parseQuickAdd(text, today);
}

export async function bulkTaskAction(
  userId: string,
  input: BulkTaskInput,
  timezone: string,
): Promise<{ action: BulkTaskInput['action']; affected: number }> {
  const ids = Array.from(new Set(input.ids));
  const tasks = await Task.find({ _id: { $in: ids }, userId });
  if (tasks.length !== ids.length) {
    throw AppError.notFound('One or more selected tasks could not be found.');
  }

  if (input.action === 'complete') {
    for (const task of tasks) {
      await completeTask(userId, String(task._id), timezone);
    }
    return { action: input.action, affected: tasks.length };
  }
  if (input.action === 'reopen') {
    for (const task of tasks) {
      await reopenTask(userId, String(task._id), timezone);
    }
    return { action: input.action, affected: tasks.length };
  }
  if (input.action === 'delete') {
    for (const task of tasks) {
      await deleteTask(userId, String(task._id), timezone);
    }
    return { action: input.action, affected: tasks.length };
  }

  const payload = input.payload ?? {};
  const updateInput: UpdateTaskInput = {
    ...(payload.priority !== undefined ? { priority: payload.priority } : {}),
    ...(payload.category !== undefined ? { category: payload.category } : {}),
    ...(payload.projectId !== undefined ? { projectId: payload.projectId } : {}),
    ...(payload.dueDate !== undefined ? { dueDate: payload.dueDate } : {}),
    ...(payload.dueTime !== undefined ? { dueTime: payload.dueTime } : {}),
    ...(payload.stage !== undefined ? { stage: payload.stage } : {}),
    ...(payload.estimateMinutes !== undefined
      ? { estimateMinutes: payload.estimateMinutes }
      : {}),
    ...(payload.recurrence !== undefined ? { recurrence: payload.recurrence } : {}),
  };
  if (Object.keys(updateInput).length === 0 && !payload.addTags && !payload.removeTags) {
    throw AppError.badRequest('Choose at least one change for the selected tasks.');
  }

  for (const task of tasks) {
    const update: UpdateTaskInput = { ...updateInput };
    if (payload.addTags || payload.removeTags) {
      const remove = new Set(
        (payload.removeTags ?? []).map((tag) => tag.toLowerCase()),
      );
      const tags = [
        ...task.tags.filter((tag) => !remove.has(tag.toLowerCase())),
        ...(payload.addTags ?? []),
      ];
      update.tags = normaliseTags(tags) ?? [];
    }
    await updateTask(userId, String(task._id), update, timezone);
  }
  return { action: input.action, affected: tasks.length };
}

export async function reorderTasks(
  userId: string,
  ids: string[],
): Promise<{ updated: number }> {
  const unique = Array.from(new Set(ids));
  const count = await Task.countDocuments({ _id: { $in: unique }, userId });
  if (count !== unique.length) {
    throw AppError.notFound('One or more selected tasks could not be found.');
  }
  await Task.bulkWrite(
    unique.map((id, index) => ({
      updateOne: {
        filter: { _id: id, userId },
        update: { $set: { order: index + 1 } },
      },
    })),
  );
  return { updated: unique.length };
}

export async function addDependency(
  userId: string,
  taskId: string,
  dependsOnId: string,
) {
  const task = await Task.findOne({ _id: taskId, userId });
  if (!task) throw AppError.notFound('That task could not be found.');
  if (taskId === dependsOnId) {
    throw AppError.badRequest('A task cannot depend on itself.');
  }
  const dependency = await Task.findOne({ _id: dependsOnId, userId });
  if (!dependency) {
    throw AppError.badRequest('The selected dependent task could not be found.');
  }
  if (task.dependsOn.some((id) => String(id) === dependsOnId)) return task;
  if (await wouldCreateCycle(userId, taskId, [dependsOnId])) {
    throw AppError.badRequest('That dependency would create a circular reference.');
  }
  task.dependsOn.push(new Types.ObjectId(dependsOnId));
  await task.save();
  return task;
}

export async function removeDependency(
  userId: string,
  taskId: string,
  dependsOnId: string,
) {
  const task = await Task.findOne({ _id: taskId, userId });
  if (!task) throw AppError.notFound('That task could not be found.');
  task.dependsOn = task.dependsOn.filter((id) => String(id) !== dependsOnId);
  await task.save();
  return task;
}

/** Returns the due-date window used by the client for the "today" view. */
export function todayWindow(today: string, weekStartsOn = 1) {
  return {
    today,
    tomorrow: addDays(today, 1),
    weekStart: startOfWeek(today, weekStartsOn),
  };
}
