import { Schema, model, type Document, type Types } from 'mongoose';
import {
  RECURRENCES,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STAGES,
  type Recurrence,
  type TaskCategory,
  type TaskPriority,
  type TaskStage,
} from '../constants';
import { baseSchemaOptions } from './schemaOptions';

export interface ISubtask {
  _id: Types.ObjectId;
  title: string;
  completed: boolean;
}

export interface ITask extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  projectId?: Types.ObjectId | null;
  title: string;
  description: string;
  dueDate?: string | null;
  dueTime?: string | null;
  priority: TaskPriority;
  category: TaskCategory;
  priorityRank: number;
  tags: string[];
  estimateMinutes?: number | null;
  order: number;
  stage: TaskStage;
  dependsOn: Types.ObjectId[];
  reminderAt?: Date | null;
  recurrence: Recurrence;
  status: 'pending' | 'completed';
  completedAt?: Date | null;
  completedOn?: string | null;
  subtasks: ISubtask[];
  createdAt: Date;
  updatedAt: Date;
}

const subtaskSchema = new Schema<ISubtask>(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    completed: { type: Boolean, default: false },
  },
  { _id: true },
);

const taskSchema = new Schema<ITask>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      default: null,
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: '', maxlength: 4000 },
    dueDate: {
      type: String,
      default: null,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    dueTime: {
      type: String,
      default: null,
      match: /^([01]\d|2[0-3]):[0-5]\d$/,
    },
    priority: { type: String, enum: TASK_PRIORITIES, default: 'medium' },
    priorityRank: { type: Number, default: 1, min: 0, max: 3 },
    category: { type: String, enum: TASK_CATEGORIES, default: 'personal' },
    tags: { type: [String], default: [] },
    estimateMinutes: { type: Number, default: null, min: 1, max: 1440 },
    order: { type: Number, default: 0 },
    stage: { type: String, enum: TASK_STAGES, default: 'todo' },
    dependsOn: {
      type: [{ type: Schema.Types.ObjectId, ref: 'Task' }],
      default: [],
    },
    reminderAt: { type: Date, default: null },
    recurrence: { type: String, enum: RECURRENCES, default: 'none' },
    status: { type: String, enum: ['pending', 'completed'], default: 'pending' },
    completedAt: { type: Date, default: null },
    completedOn: {
      type: String,
      default: null,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    subtasks: { type: [subtaskSchema], default: [] },
  },
  {
    ...baseSchemaOptions,
    toJSON: {
      virtuals: false,
      transform: (_doc, ret: Record<string, unknown>) => {
        if (ret._id) {
          ret.id = String(ret._id);
          delete ret._id;
        }
        if (Array.isArray(ret.subtasks)) {
          ret.subtasks = (ret.subtasks as Record<string, unknown>[]).map((subtask) => ({
            id: String(subtask._id),
            title: subtask.title,
            completed: Boolean(subtask.completed),
          }));
        }
        if (Array.isArray(ret.dependsOn)) {
          ret.dependsOn = (ret.dependsOn as unknown[]).map((id) => String(id));
        }
        return ret;
      },
    },
  },
);

taskSchema.index({ userId: 1, status: 1, dueDate: 1 });
taskSchema.index({ userId: 1, dueDate: 1 });
taskSchema.index({ userId: 1, completedOn: 1 });
taskSchema.index({ userId: 1, updatedAt: -1 });
taskSchema.index({ userId: 1, stage: 1, order: 1 });

export const Task = model<ITask>('Task', taskSchema);
