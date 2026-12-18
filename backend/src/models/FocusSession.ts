import mongoose, { Document, Schema } from 'mongoose';

export type FocusSessionType = 'focus' | 'short_break' | 'long_break';
export type FocusSessionStatus = 'running' | 'paused' | 'completed' | 'interrupted' | 'cancelled';

export interface IFocusSession extends Document {
  userId: mongoose.Types.ObjectId;
  type: FocusSessionType;
  status: FocusSessionStatus;
  plannedDuration: number;
  actualDuration?: number;
  startedAt: Date;
  endedAt?: Date;
  pausedAt?: Date;
  totalPausedDuration: number;
  taskId?: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId;
  notes?: string;
  isManualEntry: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const focusSessionSchema = new Schema<IFocusSession>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['focus', 'short_break', 'long_break'], required: true },
  status: { type: String, enum: ['running', 'paused', 'completed', 'interrupted', 'cancelled'], required: true },
  plannedDuration: { type: Number, required: true, min: 1, max: 480 },
  actualDuration: { type: Number, min: 0 },
  startedAt: { type: Date, required: true },
  endedAt: { type: Date },
  pausedAt: { type: Date },
  totalPausedDuration: { type: Number, default: 0, min: 0 },
  taskId: { type: Schema.Types.ObjectId, ref: 'Task', index: true },
  projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
  notes: { type: String, trim: true, maxlength: 2000 },
  isManualEntry: { type: Boolean, default: false },
}, {
  timestamps: true,
});

focusSessionSchema.index({ userId: 1, startedAt: -1 });
focusSessionSchema.index({ userId: 1, type: 1, status: 1 });
focusSessionSchema.index({ userId: 1, taskId: 1 });
focusSessionSchema.index({ userId: 1, projectId: 1 });

export const FocusSession = mongoose.model<IFocusSession>('FocusSession', focusSessionSchema);