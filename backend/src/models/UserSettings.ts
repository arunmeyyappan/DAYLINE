import { Schema, model, type Document, type Types } from 'mongoose';
import {
  DASHBOARD_WIDGET_IDS,
  type DashboardWidgetId,
} from '../constants';
import { baseSchemaOptions } from './schemaOptions';

export interface DashboardWidgetPreference {
  id: DashboardWidgetId;
  visible: boolean;
  order: number;
}

export interface FocusDurations {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  longBreakInterval: number;
}

export interface NotificationPreferences {
  taskReminders: boolean;
  eventReminders: boolean;
  focusReminders: boolean;
  browserNotifications: boolean;
}

export type SettingsTheme =
  | 'light'
  | 'dark'
  | 'system'
  | 'sunrise'
  | 'ocean'
  | 'midnight';

export interface IUserSettings extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  theme: SettingsTheme;
  weekStartsOn: 0 | 1;
  timeFormat: '12h' | '24h';
  focus: FocusDurations;
  dailyFocusGoalMinutes: number;
  notifications: NotificationPreferences;
  dashboardWidgets: DashboardWidgetPreference[];
  /** False until the user finishes or skips the first-run product tour. */
  onboardingCompleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const DEFAULT_DASHBOARD_WIDGETS: DashboardWidgetPreference[] =
  DASHBOARD_WIDGET_IDS.map((id, index) => ({
    id,
    visible: true,
    order: index,
  }));

export function defaultSettings(): Partial<IUserSettings> {
  return {
    theme: 'light',
    weekStartsOn: 1,
    timeFormat: '24h',
    focus: {
      focusMinutes: 25,
      shortBreakMinutes: 5,
      longBreakMinutes: 15,
      longBreakInterval: 4,
    },
    dailyFocusGoalMinutes: 120,
    notifications: {
      taskReminders: true,
      eventReminders: true,
      focusReminders: true,
      browserNotifications: false,
    },
    dashboardWidgets: DEFAULT_DASHBOARD_WIDGETS.map((widget) => ({ ...widget })),
    onboardingCompleted: false,
  };
}

const widgetSchema = new Schema<DashboardWidgetPreference>(
  {
    id: { type: String, enum: DASHBOARD_WIDGET_IDS, required: true },
    visible: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { _id: false },
);

const userSettingsSchema = new Schema<IUserSettings>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    theme: {
      type: String,
      enum: ['light', 'dark', 'system', 'sunrise', 'ocean', 'midnight'],
      default: 'light',
    },
    weekStartsOn: { type: Number, enum: [0, 1], default: 1 },
    timeFormat: { type: String, enum: ['12h', '24h'], default: '24h' },
    focus: {
      focusMinutes: { type: Number, min: 1, max: 180, default: 25 },
      shortBreakMinutes: { type: Number, min: 1, max: 60, default: 5 },
      longBreakMinutes: { type: Number, min: 1, max: 120, default: 15 },
      longBreakInterval: { type: Number, min: 2, max: 12, default: 4 },
    },
    dailyFocusGoalMinutes: { type: Number, min: 15, max: 720, default: 120 },
    notifications: {
      taskReminders: { type: Boolean, default: true },
      eventReminders: { type: Boolean, default: true },
      focusReminders: { type: Boolean, default: true },
      browserNotifications: { type: Boolean, default: false },
    },
    dashboardWidgets: { type: [widgetSchema], default: () => DEFAULT_DASHBOARD_WIDGETS.map((w) => ({ ...w })) },
    onboardingCompleted: { type: Boolean, default: false },
  },
  baseSchemaOptions,
);

export const UserSettings = model<IUserSettings>(
  'UserSettings',
  userSettingsSchema,
);
