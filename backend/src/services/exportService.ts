import {
  CalendarEvent,
  FocusSession,
  Habit,
  Note,
  Notification,
  Project,
  Task,
  TaskTemplate,
} from '../models';
import { getSettings, serialiseSettings } from './settingsService';

function toPlain(doc: Record<string, unknown>): Record<string, unknown> {
  const { _id, __v, userId, passwordHash, ...rest } = doc;
  void __v;
  void passwordHash;
  void userId;
  const output: Record<string, unknown> = {};
  if (_id !== undefined) output.id = String(_id);
  for (const [key, value] of Object.entries(rest)) {
    output[key] = value;
  }
  if (Array.isArray(output.subtasks)) {
    output.subtasks = (output.subtasks as Record<string, unknown>[]).map((subtask) => {
      const { _id: subtaskId, ...subtaskRest } = subtask;
      return { id: subtaskId ? String(subtaskId) : undefined, ...subtaskRest };
    });
  }
  if (Array.isArray(output.dependsOn)) {
    output.dependsOn = (output.dependsOn as unknown[]).map((id) => String(id));
  }
  return output;
}

export async function exportUserData(userId: string, account: Record<string, unknown>) {
  const [
    settings,
    tasks,
    projects,
    events,
    focusSessions,
    notes,
    habits,
    taskTemplates,
    notifications,
  ] = await Promise.all([
    getSettings(userId),
    Task.find({ userId }).sort({ dueDate: 1, order: 1 }).lean(),
    Project.find({ userId }).sort({ name: 1 }).lean(),
    CalendarEvent.find({ userId }).sort({ date: 1, startTime: 1 }).lean(),
    FocusSession.find({ userId }).sort({ startedAt: -1 }).lean(),
    Note.find({ userId }).sort({ updatedAt: -1 }).lean(),
    Habit.find({ userId }).sort({ order: 1 }).lean(),
    TaskTemplate.find({ userId }).sort({ updatedAt: -1 }).lean(),
    Notification.find({ userId }).sort({ createdAt: -1 }).lean(),
  ]);

  return {
    format: 'dayline-export',
    version: 1,
    exportedAt: new Date().toISOString(),
    account,
    settings: serialiseSettings(settings),
    counts: {
      tasks: tasks.length,
      projects: projects.length,
      events: events.length,
      focusSessions: focusSessions.length,
      notes: notes.length,
      habits: habits.length,
      taskTemplates: taskTemplates.length,
      notifications: notifications.length,
    },
    tasks: tasks.map((doc) => toPlain(doc as unknown as Record<string, unknown>)),
    projects: projects.map((doc) => toPlain(doc as unknown as Record<string, unknown>)),
    events: events.map((doc) => toPlain(doc as unknown as Record<string, unknown>)),
    focusSessions: focusSessions.map((doc) =>
      toPlain(doc as unknown as Record<string, unknown>),
    ),
    notes: notes.map((doc) => toPlain(doc as unknown as Record<string, unknown>)),
    habits: habits.map((doc) => toPlain(doc as unknown as Record<string, unknown>)),
    taskTemplates: taskTemplates.map((doc) =>
      toPlain(doc as unknown as Record<string, unknown>),
    ),
    notifications: notifications.map((doc) =>
      toPlain(doc as unknown as Record<string, unknown>),
    ),
  };
}
