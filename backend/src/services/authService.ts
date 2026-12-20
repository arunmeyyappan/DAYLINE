import bcrypt from 'bcryptjs';
import {
  CalendarEvent,
  DailyStatistics,
  FocusSession,
  Note,
  Notification,
  Project,
  Task,
  User,
  UserSettings,
} from '../models';
import { AppError } from '../utils/AppError';
import type { LoginInput, RegisterInput } from '../validators/authValidators';
import { createNotification } from './notificationService';
import { getSettings, serialiseSettings } from './settingsService';

const SALT_ROUNDS = 12;

export function serialiseUser(user: {
  _id: unknown;
  id?: string;
  name: string;
  email: string;
  timezone: string;
  createdAt: Date;
}) {
  return {
    id: user.id ?? String(user._id),
    name: user.name,
    email: user.email,
    timezone: user.timezone,
    createdAt: user.createdAt,
  };
}

export async function registerUser(input: RegisterInput) {
  const existing = await User.exists({ email: input.email });
  if (existing) {
    throw AppError.conflict('An account with that email already exists.');
  }

  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
  const user = await User.create({
    name: input.name,
    email: input.email,
    passwordHash,
    timezone: input.timezone ?? 'UTC',
  });

  await UserSettings.create({ userId: user.id });
  const settings = await getSettings(user.id);
  await createNotification(user.id, {
    type: 'system',
    title: 'Welcome to DAYLINE',
    body: 'Your day starts here. Add a task, plan an event, or start your first focus session.',
    link: '/',
  });

  return { user: serialiseUser(user), settings: serialiseSettings(settings) };
}

export async function loginUser(input: LoginInput) {
  const user = await User.findOne({ email: input.email }).select('+passwordHash');
  if (!user) {
    throw AppError.unauthorized('Email or password is incorrect.');
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw AppError.unauthorized('Email or password is incorrect.');
  }

  const settings = await getSettings(user.id);
  return { user: serialiseUser(user), settings: serialiseSettings(settings) };
}

export async function getCurrentUser(userId: string) {
  const user = await User.findById(userId);
  if (!user) throw AppError.unauthorized('This account no longer exists.');
  const settings = await getSettings(userId);
  return { user: serialiseUser(user), settings: serialiseSettings(settings) };
}

export async function updateProfile(
  userId: string,
  input: { name?: string; timezone?: string },
) {
  const user = await User.findById(userId);
  if (!user) throw AppError.unauthorized('This account no longer exists.');

  if (input.name !== undefined) user.name = input.name;
  if (input.timezone !== undefined) user.timezone = input.timezone;
  await user.save();

  return serialiseUser(user);
}

export async function deleteAccount(userId: string, password: string) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw AppError.unauthorized('This account no longer exists.');

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw AppError.unauthorized('That password is incorrect.');
  }

  await Promise.all([
    Task.deleteMany({ userId }),
    Project.deleteMany({ userId }),
    CalendarEvent.deleteMany({ userId }),
    FocusSession.deleteMany({ userId }),
    DailyStatistics.deleteMany({ userId }),
    Note.deleteMany({ userId }),
    Notification.deleteMany({ userId }),
    UserSettings.deleteMany({ userId }),
  ]);
  await User.deleteOne({ _id: userId });
}
