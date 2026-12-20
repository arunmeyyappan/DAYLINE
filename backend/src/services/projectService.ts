import { Types } from 'mongoose';
import { Project, Task } from '../models';
import { AppError } from '../utils/AppError';

export async function listProjects(userId: string) {
  const projects = await Project.find({ userId, archived: false }).sort({ name: 1 });
  if (projects.length === 0) return [];
  const counts = await Task.aggregate<{
    _id: Types.ObjectId;
    pending: number;
    completed: number;
  }>([
    {
      $match: {
        userId: new Types.ObjectId(userId),
        projectId: { $in: projects.map((project) => project._id) },
      },
    },
    {
      $group: {
        _id: '$projectId',
        pending: {
          $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] },
        },
        completed: {
          $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
        },
      },
    },
  ]);

  const countMap = new Map(counts.map((entry) => [String(entry._id), entry]));

  return projects.map((project) => {
    const entry = countMap.get(project.id);
    return {
      ...project.toJSON(),
      pendingCount: entry?.pending ?? 0,
      completedCount: entry?.completed ?? 0,
    };
  });
}

export async function createProject(
  userId: string,
  input: { name: string; color?: string },
) {
  const duplicate = await Project.exists({ userId, name: input.name });
  if (duplicate) {
    throw AppError.conflict('You already have a project with that name.');
  }
  return Project.create({
    userId,
    name: input.name,
    color: input.color ?? '#8B78F6',
  });
}

export async function updateProject(
  userId: string,
  projectId: string,
  input: { name?: string; color?: string; archived?: boolean },
) {
  const project = await Project.findOne({ _id: projectId, userId });
  if (!project) throw AppError.notFound('That project could not be found.');

  if (input.name !== undefined) project.name = input.name;
  if (input.color !== undefined) project.color = input.color;
  if (input.archived !== undefined) project.archived = input.archived;
  await project.save();
  return project;
}

export async function deleteProject(userId: string, projectId: string) {
  const project = await Project.findOneAndDelete({ _id: projectId, userId });
  if (!project) throw AppError.notFound('That project could not be found.');

  await Task.updateMany({ userId, projectId }, { $set: { projectId: null } });
  return project;
}
