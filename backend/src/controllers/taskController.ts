import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { Task as TaskModel, Project } from '../models';
import { AppError } from '../middleware/errorHandler';
import { AuthenticatedRequest } from '../middleware/auth';
import { createTaskSchema, updateTaskSchema, taskFiltersSchema } from '../utils/validationSchemas';
import { ApiResponse, PaginatedResponse, Task, TaskStatus, TaskPriority } from '@dayline/shared';

const toTaskResponse = (task: any): Task => ({
  id: task._id.toString(),
  userId: task.userId.toString(),
  title: task.title,
  description: task.description,
  status: task.status,
  priority: task.priority,
  dueDate: task.dueDate,
  startDate: task.startDate,
  completedAt: task.completedAt,
  projectId: task.projectId?.toString(),
  tags: task.tags,
  reminders: task.reminders,
  recurrence: task.recurrence,
  estimatedMinutes: task.estimatedMinutes,
  actualMinutes: task.actualMinutes,
  order: task.order,
  source: task.source,
  externalId: task.externalId,
  lastSyncedAt: task.lastSyncedAt,
  createdAt: task.createdAt,
  updatedAt: task.updatedAt,
});

export const getTasks = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const userId = req.user._id;
  const filters = taskFiltersSchema.parse(req.query);
  
  const { page, limit, sortBy, sortOrder, ...queryFilters } = filters;
  
  const query: any = { userId };
  
  if (queryFilters.status) query.status = queryFilters.status;
  if (queryFilters.priority) query.priority = queryFilters.priority;
  if (queryFilters.projectId) query.projectId = new mongoose.Types.ObjectId(queryFilters.projectId);
  if (queryFilters.tags && queryFilters.tags.length > 0) query.tags = { $in: queryFilters.tags };
  
  // Category filters
  const now = new Date();
  const startOfToday = new Date(now.setHours(0, 0, 0, 0));
  const endOfToday = new Date(now.setHours(23, 59, 59, 999));
  
  if (queryFilters.category === 'today') {
    query.$or = [
      { dueDate: { $gte: startOfToday, $lte: endOfToday } },
      { status: 'in_progress' },
    ];
  } else if (queryFilters.category === 'upcoming') {
    query.dueDate = { $gt: endOfToday };
    query.status = { $ne: 'completed' };
  } else if (queryFilters.category === 'overdue') {
    query.dueDate = { $lt: startOfToday };
    query.status = { $ne: 'completed' };
  } else if (queryFilters.category === 'completed') {
    query.status = 'completed';
  }
  
  if (queryFilters.search) {
    query.$text = { $search: queryFilters.search };
  }
  
  if (queryFilters.startDate || queryFilters.endDate) {
    query.dueDate = {};
    if (queryFilters.startDate) query.dueDate.$gte = queryFilters.startDate;
    if (queryFilters.endDate) query.dueDate.$lte = queryFilters.endDate;
  }
  
  const sort: any = {};
  if (sortBy) {
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;
  } else {
    sort.order = 1;
    sort.dueDate = 1;
    sort.createdAt = -1;
  }
  
  const skip = (page - 1) * limit;
  
  const [tasks, total] = await Promise.all([
    TaskModel.find(query).sort(sort).skip(skip).limit(limit).lean(),
    TaskModel.countDocuments(query),
  ]);
  
  const response: PaginatedResponse<Task> = {
    success: true,
    data: tasks.map(toTaskResponse),
    meta: {
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1,
      },
      timestamp: new Date(),
    },
  };
  
  res.json(response);
};

export const getTask = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const task = await TaskModel.findOne({ _id: req.params.id, userId: req.user._id }).lean();
  
  if (!task) {
    throw new AppError(404, 'TASK_NOT_FOUND', 'Task not found');
  }
  
  res.json({ success: true, data: toTaskResponse(task) });
};

export const createTask = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const data = createTaskSchema.parse(req.body);
  
  // If projectId provided, verify ownership
  if (data.projectId) {
    const project = await Project.findOne({ _id: data.projectId, userId: req.user._id });
    if (!project) {
      throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
    }
  }
  
  // Get max order for new task
  const maxOrderTask = await TaskModel.findOne({ userId: req.user._id }).sort({ order: -1 }).lean();
  const order = (maxOrderTask?.order || 0) + 1;
  
  const task = await TaskModel.create({
    ...data,
    userId: req.user._id,
    order,
    projectId: data.projectId ? new mongoose.Types.ObjectId(data.projectId) : undefined,
  });
  
  // Update project task count
  if (data.projectId) {
    await Project.findByIdAndUpdate(data.projectId, { $inc: { taskCount: 1 } });
  }
  
  res.status(201).json({ success: true, data: toTaskResponse(task) });
};

export const updateTask = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const data = updateTaskSchema.parse(req.body);
  
  const task = await TaskModel.findOne({ _id: req.params.id, userId: req.user._id });
  if (!task) {
    throw new AppError(404, 'TASK_NOT_FOUND', 'Task not found');
  }
  
  // Handle project change
  const oldProjectId = task.projectId?.toString();
  const newProjectId = data.projectId;
  
  if (oldProjectId !== newProjectId) {
    if (oldProjectId) {
      await Project.findByIdAndUpdate(oldProjectId, { $inc: { taskCount: -1 } });
    }
    if (newProjectId) {
      const project = await Project.findOne({ _id: newProjectId, userId: req.user._id });
      if (!project) {
        throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
      }
      await Project.findByIdAndUpdate(newProjectId, { $inc: { taskCount: 1 } });
    }
  }
  
  // Handle completion
  const wasCompleted = task.status === 'completed';
  const isCompleted = (data as any).status === 'completed';
  
  if (!wasCompleted && isCompleted) {
    task.completedAt = new Date();
  } else if (wasCompleted && !isCompleted && (data as any).status !== 'completed') {
    task.completedAt = undefined;
  }
  
  Object.assign(task, data);
  if (data.projectId) {
    task.projectId = new mongoose.Types.ObjectId(data.projectId);
  } else if (data.projectId === null) {
    task.projectId = undefined;
  }
  
  await task.save();
  
  res.json({ success: true, data: toTaskResponse(task) });
};

export const deleteTask = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const task = await TaskModel.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  
  if (!task) {
    throw new AppError(404, 'TASK_NOT_FOUND', 'Task not found');
  }
  
  // Update project task count
  if (task.projectId) {
    await Project.findByIdAndUpdate(task.projectId, { $inc: { taskCount: -1 } });
  }
  
  res.json({ success: true, message: 'Task deleted' });
};

export const completeTask = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const task = await TaskModel.findOne({ _id: req.params.id, userId: req.user._id });
  
  if (!task) {
    throw new AppError(404, 'TASK_NOT_FOUND', 'Task not found');
  }
  
  task.status = 'completed';
  task.completedAt = new Date();
  await task.save();
  
  res.json({ success: true, data: toTaskResponse(task) });
};

export const reorderTasks = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { taskIds } = req.body; // Array of task IDs in new order
  
  if (!Array.isArray(taskIds)) {
    throw new AppError(400, 'INVALID_DATA', 'taskIds must be an array');
  }
  
  const bulkOps = taskIds.map((id, index) => ({
    updateOne: {
      filter: { _id: id, userId: req.user._id },
      update: { $set: { order: index } },
    },
  }));
  
  await TaskModel.bulkWrite(bulkOps);
  
  res.json({ success: true, message: 'Tasks reordered' });
};

export const getTaskStats = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const userId = req.user._id;
  const now = new Date();
  const startOfToday = new Date(now.setHours(0, 0, 0, 0));
  const endOfToday = new Date(now.setHours(23, 59, 59, 999));
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - now.getDay());
  startOfWeek.setHours(0, 0, 0, 0);
  
  const [
    total,
    completed,
    pending,
    overdue,
    todayCompleted,
    todayTotal,
    weeklyData,
  ] = await Promise.all([
    TaskModel.countDocuments({ userId }),
    TaskModel.countDocuments({ userId, status: 'completed' }),
    TaskModel.countDocuments({ userId, status: { $ne: 'completed' } }),
    TaskModel.countDocuments({ userId, dueDate: { $lt: startOfToday }, status: { $ne: 'completed' } }),
    TaskModel.countDocuments({ userId, status: 'completed', completedAt: { $gte: startOfToday, $lte: endOfToday } }),
    TaskModel.countDocuments({ userId, $or: [{ dueDate: { $gte: startOfToday, $lte: endOfToday } }, { status: 'in_progress' }] }),
    TaskModel.aggregate([
      { $match: { userId: new mongoose.Types.ObjectId(userId.toString()), createdAt: { $gte: startOfWeek } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } }, total: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
  ]);
  
  const completionRate = total > 0 ? (completed / total) * 100 : 0;
  
  res.json({
    success: true,
    data: {
      total,
      completed,
      pending,
      overdue,
      todayCompleted,
      todayTotal,
      completionRate: Math.round(completionRate * 100) / 100,
      weeklyCompletion: weeklyData.map(d => ({ date: d._id, completed: d.completed, total: d.total })),
    },
  });
};