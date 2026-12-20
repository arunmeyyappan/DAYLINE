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
  passwordHash?: string;
}) {
  return {
    id: user.id ?? String(user._id),
    name: user.name,
    email: user.email,
    timezone: user.timezone,
    hasPassword: Boolean(user.passwordHash),
    createdAt: user.createdAt,
  };
}

/** Creates default settings and a welcome notification for a new account. */
async function provisionWorkspace(userId: string) {
  await UserSettings.create({ userId });
  const settings = await getSettings(userId);
  await createNotification(userId, {
    type: 'system',
    title: 'Welcome to DAYLINE',
    body: 'Your day starts here. Add a task, plan an event, or start your first focus session.',
    link: '/',
  });
  return settings;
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

  const settings = await provisionWorkspace(user.id);
  return { user: serialiseUser(user), settings: serialiseSettings(settings) };
}

export async function loginUser(input: LoginInput) {
  const user = await User.findOne({ email: input.email }).select('+passwordHash');
  if (!user) {
    throw AppError.unauthorized('Email or password is incorrect.');
  }

  const passwordHash = user.passwordHash;
  if (!passwordHash) {
    throw AppError.unauthorized(
      'This account uses Google Sign-In. Continue with Google instead.',
    );
  }

  const valid = await bcrypt.compare(input.password, passwordHash);
  if (!valid) {
    throw AppError.unauthorized('Email or password is incorrect.');
  }

  const settings = await getSettings(user.id);
  return { user: serialiseUser(user), settings: serialiseSettings(settings) };
}

export interface GoogleProfile {
  googleId: string;
  email: string;
  name?: string;
}

function normaliseGoogleName(name: string | undefined, email: string): string {
  const trimmed = (name ?? '').trim();
  const candidate = trimmed.length >= 2 ? trimmed : email.split('@')[0] || 'Google User';
  return candidate.slice(0, 60);
}

/**
 * Signs in a user via a verified Google profile.
 *
 * - Existing Google-linked accounts sign straight in.
 * - An existing email/password account with the same verified email is linked
 *   to Google (keeping its data and password login available).
 * - Otherwise a new Google-only account is provisioned with clean defaults.
 */
export async function loginWithGoogleProfile(profile: GoogleProfile) {
  const email = profile.email.trim().toLowerCase();

  let user = await User.findOne({ googleId: profile.googleId }).select('+passwordHash');
  let created = false;

  if (!user) {
    const existing = await User.findOne({ email }).select('+passwordHash');
    if (existing) {
      if (existing.googleId && existing.googleId !== profile.googleId) {
        throw AppError.conflict(
          'That email is already linked to a different Google account.',
        );
      }
      if (!existing.googleId) {
        existing.googleId = profile.googleId;
        await existing.save();
      }
      user = existing;
    } else {
      user = await User.create({
        name: normaliseGoogleName(profile.name, email),
        email,
        googleId: profile.googleId,
        timezone: 'UTC',
      });
      created = true;
    }
  }

  const settings = created
    ? await provisionWorkspace(user.id)
    : await getSettings(user.id);

  return { user: serialiseUser(user), settings: serialiseSettings(settings) };
}

export async function getCurrentUser(userId: string) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw AppError.unauthorized('This account no longer exists.');
  const settings = await getSettings(userId);
  return { user: serialiseUser(user), settings: serialiseSettings(settings) };
}

export async function updateProfile(
  userId: string,
  input: { name?: string; timezone?: string },
) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw AppError.unauthorized('This account no longer exists.');

  if (input.name !== undefined) user.name = input.name;
  if (input.timezone !== undefined) user.timezone = input.timezone;
  await user.save();

  return serialiseUser(user);
}

export async function deleteAccount(userId: string, password?: string) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw AppError.unauthorized('This account no longer exists.');

  // Password-based accounts must confirm their password. Google-only accounts
  // have no password; their authenticated session is the confirmation.
  const passwordHash = user.passwordHash;
  if (passwordHash) {
    if (!password) {
      throw AppError.unprocessable('Enter your password to confirm.');
    }
    const valid = await bcrypt.compare(password, passwordHash);
    if (!valid) {
      throw AppError.unauthorized('That password is incorrect.');
    }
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
