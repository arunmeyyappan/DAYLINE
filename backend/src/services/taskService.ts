import { Types, type FilterQuery, type SortOrder } from 'mongoose';
import { Project, Task, type ITask } from '../models';
import type { TaskPriority } from '../constants';
import { AppError } from '../utils/AppError';
import {
  addDays,
  endOfWeek,
  localDateString,
  nextRecurrenceDate,
  startOfWeek,
} from '../utils/date';
import { buildPagination } from '../utils/response';
import type {
  CreateTaskInput,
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
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [
      { title: pattern },
      { description: pattern },
      { tags: pattern },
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
    items,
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

  const now = new Date();
  task.status = 'completed';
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

/** Returns the due-date window used by the client for the "today" view. */
export function todayWindow(today: string, weekStartsOn = 1) {
  return {
    today,
    tomorrow: addDays(today, 1),
    weekStart: startOfWeek(today, weekStartsOn),
  };
}
