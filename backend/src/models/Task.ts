import mongoose, { Document, Schema } from 'mongoose';
import { TaskPriority, TaskStatus } from '@dayline/shared';

export interface ITaskReminder {
  id: string;
  offsetMinutes: number;
  triggered: boolean;
}

export interface ITaskRecurrence {
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';
  interval: number;
  daysOfWeek?: number[];
  dayOfMonth?: number;
  endDate?: Date;
  occurrences?: number;
}

export interface ITask extends Document {
  userId: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate?: Date;
  startDate?: Date;
  completedAt?: Date;
  projectId?: mongoose.Types.ObjectId;
  tags: string[];
  reminders: ITaskReminder[];
  recurrence?: ITaskRecurrence;
  estimatedMinutes?: number;
  actualMinutes?: number;
  order: number;
  source: 'local' | 'microsoft_todo';
  externalId?: string;
  lastSyncedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const taskReminderSchema = new Schema<ITaskReminder>({
  id: { type: String, required: true },
  offsetMinutes: { type: Number, required: true },
  triggered: { type: Boolean, default: false },
}, { _id: false });

const taskRecurrenceSchema = new Schema<ITaskRecurrence>({
  frequency: { type: String, enum: ['daily', 'weekly', 'monthly', 'yearly', 'custom'], required: true },
  interval: { type: Number, default: 1, min: 1 },
  daysOfWeek: [{ type: Number, min: 0, max: 6 }],
  dayOfMonth: { type: Number, min: 1, max: 31 },
  endDate: { type: Date },
  occurrences: { type: Number, min: 1 },
}, { _id: false });

const taskSchema = new Schema<ITask>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 200 },
  description: { type: String, trim: true, maxlength: 5000 },
  status: { type: String, enum: ['pending', 'in_progress', 'completed', 'cancelled'], default: 'pending', index: true },
  priority: { type: String, enum: ['low', 'medium', 'high', 'urgent'], default: 'medium' },
  dueDate: { type: Date, index: true },
  startDate: { type: Date },
  completedAt: { type: Date },
  projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
  tags: [{ type: String, trim: true, maxlength: 50 }],
  reminders: [taskReminderSchema],
  recurrence: taskRecurrenceSchema,
  estimatedMinutes: { type: Number, min: 0 },
  actualMinutes: { type: Number, min: 0 },
  order: { type: Number, default: 0 },
  source: { type: String, enum: ['local', 'microsoft_todo'], default: 'local' },
  externalId: { type: String, trim: true },
  lastSyncedAt: { type: Date },
}, {
  timestamps: true,
});

// Compound indexes
taskSchema.index({ userId: 1, status: 1, dueDate: 1 });
taskSchema.index({ userId: 1, projectId: 1, status: 1 });
taskSchema.index({ userId: 1, createdAt: -1 });
taskSchema.index({ externalId: 1 }, { sparse: true });

export const Task = mongoose.model<ITask>('Task', taskSchema);