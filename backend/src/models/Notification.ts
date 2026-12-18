import mongoose, { Document, Schema } from 'mongoose';

export type NotificationType = 
  | 'task_due'
  | 'task_overdue'
  | 'event_starting'
  | 'event_reminder'
  | 'focus_complete'
  | 'break_complete'
  | 'pc_connected'
  | 'pc_disconnected'
  | 'pc_alert'
  | 'sync_complete'
  | 'sync_error'
  | 'system';

export interface INotification extends Document {
  userId: mongoose.Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  isRead: boolean;
  readAt?: Date;
  actionUrl?: string;
  priority: 'low' | 'normal' | 'high';
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: [
    'task_due', 'task_overdue', 'event_starting', 'event_reminder',
    'focus_complete', 'break_complete', 'pc_connected', 'pc_disconnected',
    'pc_alert', 'sync_complete', 'sync_error', 'system'
  ], required: true },
  title: { type: String, required: true, trim: true, maxlength: 100 },
  message: { type: String, required: true, trim: true, maxlength: 500 },
  data: { type: Schema.Types.Mixed },
  isRead: { type: Boolean, default: false, index: true },
  readAt: { type: Date },
  actionUrl: { type: String, trim: true },
  priority: { type: String, enum: ['low', 'normal', 'high'], default: 'normal' },
}, {
  timestamps: true,
});

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, type: 1 });

export const Notification = mongoose.model<INotification>('Notification', notificationSchema);