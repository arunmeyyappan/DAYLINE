import { Schema, model, type Document, type Types } from 'mongoose';
import {
  ACCENT_COLOR_IDS,
  DASHBOARD_WIDGET_IDS,
  DASHBOARD_WIDGET_SIZES,
  FONT_SCALES,
  type AccentColor,
  type DashboardWidgetId,
  type DashboardWidgetSize,
  type FontScale,
} from '../constants';
import { baseSchemaOptions } from './schemaOptions';

export interface DashboardWidgetPreference {
  id: DashboardWidgetId;
  visible: boolean;
  order: number;
  size: DashboardWidgetSize;
}

export interface FocusDurations {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  longBreakInterval: number;
  /** Automatically start a break when a focus block completes. */
  autoStartBreaks: boolean;
  /** Pause running focus sessions after a period of inactivity. */
  idleDetection: boolean;
}

export interface NotificationPreferences {
  taskReminders: boolean;
  eventReminders: boolean;
  focusReminders: boolean;
  browserNotifications: boolean;
}

export interface AccessibilityPreferences {
  reducedMotion: boolean;
  highContrast: boolean;
  fontScale: FontScale;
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
  accentColor: AccentColor;
  accessibility: AccessibilityPreferences;
  timezoneAutoSync: boolean;
  weekStartsOn: 0 | 1;
  timeFormat: '12h' | '24h';
  focus: FocusDurations;
  dailyFocusGoalMinutes: number;
  weeklyFocusGoalMinutes: number;
  notifications: NotificationPreferences;
  dashboardWidgets: DashboardWidgetPreference[];
  /** False until the user finishes or skips the first-run product tour. */
  onboardingCompleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const DEFAULT_WIDGET_SIZES: Partial<Record<DashboardWidgetId, DashboardWidgetSize>> = {
  summary: 'full',
  miniCalendar: 'medium',
};

export const DEFAULT_DASHBOARD_WIDGETS: DashboardWidgetPreference[] =
  DASHBOARD_WIDGET_IDS.map((id, index) => ({
    id,
    visible: true,
    order: index,
    size: DEFAULT_WIDGET_SIZES[id] ?? 'medium',
  }));

export function defaultSettings(): Partial<IUserSettings> {
  return {
    theme: 'light',
    accentColor: 'indigo',
    accessibility: {
      reducedMotion: false,
      highContrast: false,
      fontScale: 'md',
    },
    timezoneAutoSync: true,
    weekStartsOn: 1,
    timeFormat: '24h',
    focus: {
      focusMinutes: 25,
      shortBreakMinutes: 5,
      longBreakMinutes: 15,
      longBreakInterval: 4,
      autoStartBreaks: false,
      idleDetection: true,
    },
    dailyFocusGoalMinutes: 120,
    weeklyFocusGoalMinutes: 600,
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
    size: { type: String, enum: DASHBOARD_WIDGET_SIZES, default: 'medium' },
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
    accentColor: {
      type: String,
      enum: ACCENT_COLOR_IDS,
      default: 'indigo',
    },
    accessibility: {
      reducedMotion: { type: Boolean, default: false },
      highContrast: { type: Boolean, default: false },
      fontScale: { type: String, enum: FONT_SCALES, default: 'md' },
    },
    timezoneAutoSync: { type: Boolean, default: true },
    weekStartsOn: { type: Number, enum: [0, 1], default: 1 },
    timeFormat: { type: String, enum: ['12h', '24h'], default: '24h' },
    focus: {
      focusMinutes: { type: Number, min: 1, max: 180, default: 25 },
      shortBreakMinutes: { type: Number, min: 1, max: 60, default: 5 },
      longBreakMinutes: { type: Number, min: 1, max: 120, default: 15 },
      longBreakInterval: { type: Number, min: 2, max: 12, default: 4 },
      autoStartBreaks: { type: Boolean, default: false },
      idleDetection: { type: Boolean, default: true },
    },
    dailyFocusGoalMinutes: { type: Number, min: 15, max: 720, default: 120 },
    weeklyFocusGoalMinutes: { type: Number, min: 60, max: 5040, default: 600 },
    notifications: {
      taskReminders: { type: Boolean, default: true },
      eventReminders: { type: Boolean, default: true },
      focusReminders: { type: Boolean, default: true },
      browserNotifications: { type: Boolean, default: false },
    },
    dashboardWidgets: {
      type: [widgetSchema],
      default: () => DEFAULT_DASHBOARD_WIDGETS.map((w) => ({ ...w })),
    },
    onboardingCompleted: { type: Boolean, default: false },
  },
  baseSchemaOptions,
);

export const UserSettings = model<IUserSettings>(
  'UserSettings',
  userSettingsSchema,
);
