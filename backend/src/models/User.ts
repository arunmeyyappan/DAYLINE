import mongoose, { Document, Schema } from 'mongoose';
import { UserSettings, TaskPriority, TaskStatus } from '@dayline/shared';

export interface IUserSettings extends Document {
  theme: 'light' | 'dark' | 'system';
  timezone: string;
  language: string;
  dateFormat: '12h' | '24h';
  weekStart: 0 | 1;
  notifications: {
    enabled: boolean;
    taskReminders: boolean;
    calendarAlerts: boolean;
    focusComplete: boolean;
    pcAlerts: boolean;
  };
  focus: {
    defaultFocusDuration: number;
    defaultShortBreak: number;
    defaultLongBreak: number;
    longBreakInterval: number;
    autoStartBreaks: boolean;
    autoStartFocus: boolean;
    dailyGoalMinutes: number;
    soundEnabled: boolean;
    soundVolume: number;
  };
  dashboard: {
    widgetOrder: string[];
    hiddenWidgets: string[];
    compactMode: boolean;
  };
}

export interface IUser extends Document {
  email: string;
  passwordHash: string;
  name: string;
  avatar?: string;
  settings: IUserSettings;
  lastLoginAt?: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const userSettingsSchema = new Schema<IUserSettings>({
  theme: { type: String, enum: ['light', 'dark', 'system'], default: 'system' },
  timezone: { type: String, default: 'UTC' },
  language: { type: String, default: 'en' },
  dateFormat: { type: String, enum: ['12h', '24h'], default: '24h' },
  weekStart: { type: Number, enum: [0, 1], default: 1 },
  notifications: {
    enabled: { type: Boolean, default: true },
    taskReminders: { type: Boolean, default: true },
    calendarAlerts: { type: Boolean, default: true },
    focusComplete: { type: Boolean, default: true },
    pcAlerts: { type: Boolean, default: true },
  },
  focus: {
    defaultFocusDuration: { type: Number, default: 25, min: 1, max: 120 },
    defaultShortBreak: { type: Number, default: 5, min: 1, max: 60 },
    defaultLongBreak: { type: Number, default: 15, min: 1, max: 120 },
    longBreakInterval: { type: Number, default: 4, min: 2, max: 10 },
    autoStartBreaks: { type: Boolean, default: false },
    autoStartFocus: { type: Boolean, default: false },
    dailyGoalMinutes: { type: Number, default: 120, min: 15, max: 480 },
    soundEnabled: { type: Boolean, default: true },
    soundVolume: { type: Number, default: 0.5, min: 0, max: 1 },
  },
  dashboard: {
    widgetOrder: [{ type: String }],
    hiddenWidgets: [{ type: String }],
    compactMode: { type: Boolean, default: false },
  },
}, { _id: false });

const userSchema = new Schema<IUser>({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  avatar: { type: String, trim: true },
  settings: { type: userSettingsSchema, default: () => ({}) },
  lastLoginAt: { type: Date },
  isActive: { type: Boolean, default: true },
}, {
  timestamps: true,
  toJSON: {
    transform: (_doc, ret: any) => {
      delete ret.passwordHash;
      return ret;
    },
  },
});

// Indexes
userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ isActive: 1 });

export const User = mongoose.model<IUser>('User', userSchema);