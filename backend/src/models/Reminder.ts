import { Schema, model, type Document, type Types } from 'mongoose';
import { baseSchemaOptions } from './schemaOptions';

export type ReminderKind = 'task' | 'event' | 'focus';

export interface IReminder extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  kind: ReminderKind;
  /** Reference to the source document (Task, CalendarEvent, etc.) */
  refId: Types.ObjectId;
  /** When the reminder should fire (UTC) */
  fireAt: Date;
  /** The user's timezone at time of creation (for rescheduling if DST changes) */
  timezone: string;
  /** Whether the reminder has been sent */
  sent: boolean;
  /** Number of send attempts */
  attempts: number;
  /** Last error message if send failed */
  lastError?: string | null;
  /** When the reminder was sent (if sent) */
  sentAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const reminderSchema = new Schema<IReminder>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    kind: {
      type: String,
      enum: ['task', 'event', 'focus'],
      required: true,
    },
    refId: {
      type: Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    fireAt: {
      type: Date,
      required: true,
      index: true,
    },
    timezone: {
      type: String,
      required: true,
    },
    sent: { type: Boolean, default: false },
    attempts: { type: Number, default: 0 },
    lastError: { type: String, default: null },
    sentAt: { type: Date, default: null },
  },
  baseSchemaOptions,
);

reminderSchema.index({ userId: 1, fireAt: 1 });
reminderSchema.index({ fireAt: 1, sent: 1 });

export const Reminder = model<IReminder>('Reminder', reminderSchema);