import { Schema, model, type Document, type Types } from 'mongoose';
import { FOCUS_TYPES, type FocusType } from '../constants';
import { baseSchemaOptions } from './schemaOptions';

export type FocusStatus = 'running' | 'paused' | 'completed' | 'cancelled';

export interface IFocusSession extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  taskId?: Types.ObjectId | null;
  type: FocusType;
  plannedMinutes: number;
  startedAt: Date;
  endedAt?: Date | null;
  pausedAt?: Date | null;
  totalPausedMs: number;
  durationMinutes: number;
  status: FocusStatus;
  date: string;
  note: string;
  createdAt: Date;
  updatedAt: Date;
}

const focusSessionSchema = new Schema<IFocusSession>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    taskId: { type: Schema.Types.ObjectId, ref: 'Task', default: null },
    type: { type: String, enum: FOCUS_TYPES, required: true },
    plannedMinutes: { type: Number, required: true, min: 1, max: 180 },
    startedAt: { type: Date, required: true },
    endedAt: { type: Date, default: null },
    pausedAt: { type: Date, default: null },
    totalPausedMs: { type: Number, default: 0, min: 0 },
    durationMinutes: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['running', 'paused', 'completed', 'cancelled'],
      default: 'running',
      required: true,
    },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    note: { type: String, default: '', maxlength: 1000 },
  },
  baseSchemaOptions,
);

focusSessionSchema.index({ userId: 1, startedAt: -1 });
focusSessionSchema.index({ userId: 1, date: 1, status: 1 });
focusSessionSchema.index({ userId: 1, status: 1 });

export const FocusSession = model<IFocusSession>(
  'FocusSession',
  focusSessionSchema,
);
