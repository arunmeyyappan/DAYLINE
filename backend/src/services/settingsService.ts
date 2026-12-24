import type { HydratedDocument, Types } from 'mongoose';
import {
  DEFAULT_DASHBOARD_WIDGETS,
  UserSettings,
  defaultSettings,
  type IUserSettings,
} from '../models';
import type { UpdateSettingsInput } from '../validators/settingsValidators';

export type UserId = string | Types.ObjectId;
export type SettingsDocument = HydratedDocument<IUserSettings>;

/**
 * Guarantees every known widget is present exactly once, so newly added
 * widgets appear for existing accounts without losing their ordering.
 */
function normaliseSettings(settings: SettingsDocument): SettingsDocument {
  const stored = new Map(settings.dashboardWidgets.map((widget) => [widget.id, widget]));
  const merged = DEFAULT_DASHBOARD_WIDGETS.map((widget, defaultIndex) => {
    const existing = stored.get(widget.id);
    return {
      id: widget.id,
      visible: existing ? existing.visible : widget.visible,
      order: existing ? existing.order : widget.order,
      size: existing?.size ?? widget.size,
      // Stored widgets win ties against widgets being added by default.
      missing: existing ? 0 : 1,
      defaultIndex,
    };
  })
    .sort(
      (a, b) =>
        a.order - b.order ||
        a.missing - b.missing ||
        a.defaultIndex - b.defaultIndex,
    )
    .map((widget, index) => ({
      id: widget.id,
      visible: widget.visible,
      order: index,
      size: widget.size,
    }));
  settings.dashboardWidgets = merged;
  return settings;
}

export async function getSettings(userId: UserId): Promise<SettingsDocument> {
  const existing = await UserSettings.findOne({ userId });
  if (existing) {
    return normaliseSettings(existing);
  }
  const created = await UserSettings.create({ userId, ...defaultSettings() });
  return normaliseSettings(created);
}

export async function updateSettings(
  userId: UserId,
  input: UpdateSettingsInput,
): Promise<SettingsDocument> {
  const settings = await getSettings(userId);

  if (input.theme !== undefined) settings.theme = input.theme;
  if (input.accentColor !== undefined) settings.accentColor = input.accentColor;
  if (input.accessibility) {
    Object.assign(settings.accessibility, input.accessibility);
  }
  if (input.timezoneAutoSync !== undefined) {
    settings.timezoneAutoSync = input.timezoneAutoSync;
  }
  if (input.weekStartsOn !== undefined) settings.weekStartsOn = input.weekStartsOn;
  if (input.timeFormat !== undefined) settings.timeFormat = input.timeFormat;
  if (input.dailyFocusGoalMinutes !== undefined) {
    settings.dailyFocusGoalMinutes = input.dailyFocusGoalMinutes;
  }
  if (input.weeklyFocusGoalMinutes !== undefined) {
    settings.weeklyFocusGoalMinutes = input.weeklyFocusGoalMinutes;
  }
  if (input.focus) {
    Object.assign(settings.focus, input.focus);
  }
  if (input.notifications) {
    Object.assign(settings.notifications, input.notifications);
  }
  if (input.onboardingCompleted !== undefined) {
    settings.onboardingCompleted = input.onboardingCompleted;
  }
  if (input.dashboardWidgets) {
    const seen = new Set<string>();
    settings.dashboardWidgets = input.dashboardWidgets
      .filter((widget) => {
        if (seen.has(widget.id)) return false;
        seen.add(widget.id);
        return true;
      })
      .sort((a, b) => a.order - b.order)
      .map((widget, index) => ({
        ...widget,
        order: index,
        size: widget.size ?? 'medium',
      }));
  }

  await settings.save();
  const normalised = normaliseSettings(settings);
  await normalised.save();
  return normalised;
}

export function serialiseSettings(settings: SettingsDocument) {
  return {
    id: settings.id,
    theme: settings.theme,
    accentColor: settings.accentColor ?? 'indigo',
    accessibility: {
      reducedMotion: Boolean(settings.accessibility?.reducedMotion),
      highContrast: Boolean(settings.accessibility?.highContrast),
      fontScale: settings.accessibility?.fontScale ?? 'md',
    },
    timezoneAutoSync: settings.timezoneAutoSync !== false,
    weekStartsOn: settings.weekStartsOn,
    timeFormat: settings.timeFormat,
    focus: {
      focusMinutes: settings.focus.focusMinutes,
      shortBreakMinutes: settings.focus.shortBreakMinutes,
      longBreakMinutes: settings.focus.longBreakMinutes,
      longBreakInterval: settings.focus.longBreakInterval,
      autoStartBreaks: Boolean(settings.focus.autoStartBreaks),
      idleDetection: settings.focus.idleDetection !== false,
    },
    dailyFocusGoalMinutes: settings.dailyFocusGoalMinutes,
    weeklyFocusGoalMinutes: settings.weeklyFocusGoalMinutes ?? 600,
    notifications: {
      taskReminders: settings.notifications.taskReminders,
      eventReminders: settings.notifications.eventReminders,
      focusReminders: settings.notifications.focusReminders,
      browserNotifications: settings.notifications.browserNotifications,
    },
    dashboardWidgets: settings.dashboardWidgets.map((widget) => ({
      id: widget.id,
      visible: widget.visible,
      order: widget.order,
      size: widget.size ?? 'medium',
    })),
    onboardingCompleted: Boolean(settings.onboardingCompleted),
  };
}
