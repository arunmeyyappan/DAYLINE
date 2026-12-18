import mongoose, { Document, Schema } from 'mongoose';

export interface IEventReminder {
  id: string;
  offsetMinutes: number;
  triggered: boolean;
}

export interface IEventRecurrence {
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  interval: number;
  daysOfWeek?: number[];
  dayOfMonth?: number;
  endDate?: Date;
  occurrences?: number;
  rrule?: string;
}

export interface IEventAttendee {
  email: string;
  name?: string;
  status: 'needsAction' | 'accepted' | 'declined' | 'tentative';
}

export interface ICalendarEvent extends Document {
  userId: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  location?: string;
  startTime: Date;
  endTime: Date;
  allDay: boolean;
  color: string;
  calendarId: mongoose.Types.ObjectId;
  reminders: IEventReminder[];
  recurrence?: IEventRecurrence;
  attendees?: IEventAttendee[];
  source: 'local' | 'google';
  externalId?: string;
  lastSyncedAt?: Date;
  isCancelled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const eventReminderSchema = new Schema<IEventReminder>({
  id: { type: String, required: true },
  offsetMinutes: { type: Number, required: true },
  triggered: { type: Boolean, default: false },
}, { _id: false });

const eventRecurrenceSchema = new Schema<IEventRecurrence>({
  frequency: { type: String, enum: ['daily', 'weekly', 'monthly', 'yearly'], required: true },
  interval: { type: Number, default: 1, min: 1 },
  daysOfWeek: [{ type: Number, min: 0, max: 6 }],
  dayOfMonth: { type: Number, min: 1, max: 31 },
  endDate: { type: Date },
  occurrences: { type: Number, min: 1 },
  rrule: { type: String },
}, { _id: false });

const eventAttendeeSchema = new Schema<IEventAttendee>({
  email: { type: String, required: true, lowercase: true },
  name: { type: String, trim: true },
  status: { type: String, enum: ['needsAction', 'accepted', 'declined', 'tentative'], default: 'needsAction' },
}, { _id: false });

const calendarEventSchema = new Schema<ICalendarEvent>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 200 },
  description: { type: String, trim: true, maxlength: 5000 },
  location: { type: String, trim: true, maxlength: 500 },
  startTime: { type: Date, required: true, index: true },
  endTime: { type: Date, required: true },
  allDay: { type: Boolean, default: false },
  color: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
  calendarId: { type: Schema.Types.ObjectId, ref: 'Calendar', required: true, index: true },
  reminders: [eventReminderSchema],
  recurrence: eventRecurrenceSchema,
  attendees: [eventAttendeeSchema],
  source: { type: String, enum: ['local', 'google'], default: 'local' },
  externalId: { type: String, trim: true },
  lastSyncedAt: { type: Date },
  isCancelled: { type: Boolean, default: false },
}, {
  timestamps: true,
});

// Validation
calendarEventSchema.pre('validate', function(next) {
  if (this.endTime <= this.startTime) {
    this.invalidate('endTime', 'End time must be after start time');
  }
  next();
});

// Compound indexes
calendarEventSchema.index({ userId: 1, startTime: 1, endTime: 1 });
calendarEventSchema.index({ userId: 1, calendarId: 1, startTime: 1 });
calendarEventSchema.index({ externalId: 1 }, { sparse: true });

export const CalendarEvent = mongoose.model<ICalendarEvent>('CalendarEvent', calendarEventSchema);