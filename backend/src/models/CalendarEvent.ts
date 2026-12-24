import { Schema, model, type Document, type Types } from 'mongoose';
import { EVENT_CATEGORIES, RECURRENCES, type Recurrence, type TaskCategory } from '../constants';
import { baseSchemaOptions } from './schemaOptions';

export interface ICalendarEvent extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  title: string;
  description: string;
  /** Start date (`YYYY-MM-DD`). For recurring events this is the series start. */
  date: string;
  /** Inclusive end date for multi-day events, or null for single-day events. */
  endDate: string | null;
  startTime: string;
  endTime: string;
  allDay: boolean;
  location: string;
  category: TaskCategory;
  reminderMinutes: number | null;
  recurrence: Recurrence;
  /** Last date an occurrence may fall on, or null for an open-ended series. */
  recurrenceEndDate: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const eventSchema = new Schema<ICalendarEvent>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: '', maxlength: 4000 },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    endDate: {
      type: String,
      default: null,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    startTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    endTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    allDay: { type: Boolean, default: false },
    location: { type: String, default: '', maxlength: 200 },
    category: { type: String, enum: EVENT_CATEGORIES, default: 'personal' },
    reminderMinutes: { type: Number, default: null, min: 0, max: 10080 },
    recurrence: { type: String, enum: RECURRENCES, default: 'none' },
    recurrenceEndDate: {
      type: String,
      default: null,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
  },
  baseSchemaOptions,
);

eventSchema.index({ userId: 1, date: 1, startTime: 1 });
eventSchema.index({ userId: 1, recurrence: 1, date: 1 });

export const CalendarEvent = model<ICalendarEvent>(
  'CalendarEvent',
  eventSchema,
);
