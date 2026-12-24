import { Schema, model, type Document, type Types } from 'mongoose';
import {
  RECURRENCES,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  type Recurrence,
  type TaskCategory,
  type TaskPriority,
} from '../constants';
import { baseSchemaOptions } from './schemaOptions';

export interface ITaskTemplate extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  name: string;
  title: string;
  description: string;
  priority: TaskPriority;
  category: TaskCategory;
  projectId?: Types.ObjectId | null;
  tags: string[];
  estimateMinutes?: number | null;
  recurrence: Recurrence;
  dueOffsetDays?: number | null;
  subtasks: Array<{ _id: Types.ObjectId; title: string }>;
  createdAt: Date;
  updatedAt: Date;
}

const templateSubtaskSchema = new Schema(
  { title: { type: String, required: true, trim: true, maxlength: 200 } },
  { _id: true },
);

const taskTemplateSchema = new Schema<ITaskTemplate>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: '', maxlength: 4000 },
    priority: { type: String, enum: TASK_PRIORITIES, default: 'medium' },
    category: { type: String, enum: TASK_CATEGORIES, default: 'personal' },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', default: null },
    tags: { type: [String], default: [] },
    estimateMinutes: { type: Number, default: null, min: 1, max: 1440 },
    recurrence: { type: String, enum: RECURRENCES, default: 'none' },
    dueOffsetDays: { type: Number, default: null, min: 0, max: 365 },
    subtasks: { type: [templateSubtaskSchema], default: [] },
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
          }));
        }
        return ret;
      },
    },
  },
);

taskTemplateSchema.index({ userId: 1, updatedAt: -1 });

export const TaskTemplate = model<ITaskTemplate>('TaskTemplate', taskTemplateSchema);
