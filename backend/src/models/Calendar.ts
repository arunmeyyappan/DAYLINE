import mongoose, { Document, Schema } from 'mongoose';

export interface ICalendar extends Document {
  userId: mongoose.Types.ObjectId;
  name: string;
  description?: string;
  color: string;
  isPrimary: boolean;
  isVisible: boolean;
  source: 'local' | 'google';
  externalId?: string;
  accessRole?: 'owner' | 'writer' | 'reader' | 'freeBusyReader';
  createdAt: Date;
  updatedAt: Date;
}

const calendarSchema = new Schema<ICalendar>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, trim: true, maxlength: 500 },
  color: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
  isPrimary: { type: Boolean, default: false },
  isVisible: { type: Boolean, default: true },
  source: { type: String, enum: ['local', 'google'], default: 'local' },
  externalId: { type: String, trim: true },
  accessRole: { type: String, enum: ['owner', 'writer', 'reader', 'freeBusyReader'] },
}, {
  timestamps: true,
});

calendarSchema.index({ userId: 1, isPrimary: 1 });
calendarSchema.index({ externalId: 1 }, { sparse: true });

export const Calendar = mongoose.model<ICalendar>('Calendar', calendarSchema);