import bcrypt from 'bcryptjs';
import {
  AuthAuditLog,
  AuthSession,
  CalendarEvent,
  DailyStatistics,
  FocusSession,
  Note,
  Notification,
  OtpCode,
  OtpRateLimit,
  Project,
  Task,
  User,
  UserSettings,
} from '../models';
import { env } from '../config/env';
import { destroyCloudinaryAsset } from '../utils/cloudinaryConfig';
import { AppError } from '../utils/AppError';
import type { LoginInput, RegisterInput } from '../validators/authValidators';
import { createNotification } from './notificationService';
import { getSettings, serialiseSettings } from './settingsService';
import {
  consumeOtp,
  issueOtp,
  reserveOtpRateLimit,
  startRegistrationOtp,
} from './otpService';
import { revokeAllSessions } from './sessionService';

const SALT_ROUNDS = 12;

export function serialiseUser(user: {
  _id: unknown;
  id?: string;
  name: string;
  email: string;
  timezone: string;
  createdAt: Date;
  passwordHash?: string;
  avatarUrl?: string;
  emailVerified?: boolean;
  googleId?: string;
}) {
  return {
    id: user.id ?? String(user._id),
    name: user.name,
    email: user.email,
    timezone: user.timezone,
    emailVerified: Boolean(user.emailVerified),
    hasPassword: Boolean(user.passwordHash),
    hasGoogle: Boolean(user.googleId),
    avatarUrl: user.avatarUrl ?? null,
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

/**
 * Starts registration: validates the email is free, hashes the password and
 * stores the pending account alongside the emailed OTP. No User row is created
 * until the OTP is verified.
 */
export async function startRegistration(input: RegisterInput) {
  const email = input.email.trim().toLowerCase();
  const existing = await User.findOne({ email }).select(
    '+passwordHash emailVerified googleId',
  );

  // Already-verified or Google-linked accounts cannot be registered again.
  if (existing && (existing.emailVerified || existing.googleId)) {
    throw AppError.conflict('An account with that email already exists.');
  }

  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
  return startRegistrationOtp({
    name: input.name,
    email,
    passwordHash,
    timezone: input.timezone ?? 'UTC',
  });
}

/** Creates (or completes a legacy unverified) account after OTP verification. */
export async function completeRegistration(pending: {
  email: string;
  name: string;
  passwordHash: string;
  timezone: string;
}) {
  const email = pending.email.trim().toLowerCase();
  const existing = await User.findOne({ email }).select('+passwordHash googleId emailVerified');

  if (existing) {
    if (existing.googleId) {
      throw AppError.conflict(
        'That email is linked to a Google account. Continue with Google instead.',
      );
    }
    if (existing.emailVerified) {
      throw AppError.conflict('An account with that email already exists. Please sign in.');
    }
    // Complete a legacy account that never finished email verification.
    existing.name = pending.name;
    existing.passwordHash = pending.passwordHash;
    existing.timezone = pending.timezone;
    existing.emailVerified = true;
    await existing.save();
    const settings = await getSettings(existing.id);
    return { user: serialiseUser(existing), settings: serialiseSettings(settings) };
  }

  const user = await User.create({
    name: pending.name,
    email,
    passwordHash: pending.passwordHash,
    timezone: pending.timezone,
    emailVerified: true,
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

  if (!user.emailVerified) {
    throw new AppError(
      403,
      'EMAIL_NOT_VERIFIED',
      'Verify your email address before signing in.',
      { email: user.email, needsVerification: true },
    );
  }

  const settings = await getSettings(user.id);
  return { user: serialiseUser(user), settings: serialiseSettings(settings) };
}

/* -------------------------------------------------------------------------- */
/* OTP login, password reset / change, email change, email verification       */
/* -------------------------------------------------------------------------- */

/** Starts passwordless sign-in via email OTP. Always responds generically. */
export async function startLoginOtp(email: string) {
  const normalized = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalized }).select('emailVerified');
  if (user && user.emailVerified) {
    await issueOtp(normalized, 'login');
  } else {
    // Unknown or unverified addresses follow the same throttle path and
    // receive the same response, preventing account enumeration.
    await reserveOtpRateLimit(normalized, 'login');
  }
  return { sent: true, expiresInMinutes: env.otp.expiresInMinutes };
}

export async function verifyLoginOtp(email: string, code: string) {
  const normalized = email.trim().toLowerCase();
  await consumeOtp(normalized, 'login', code);
  const user = await User.findOne({ email: normalized }).select(
    '+passwordHash googleId emailVerified',
  );
  if (!user || !user.emailVerified) {
    throw AppError.unauthorized('Email or verification code is incorrect.');
  }
  const settings = await getSettings(user.id);
  return { user: serialiseUser(user), settings: serialiseSettings(settings) };
}

/** Starts password reset via email OTP. Always responds generically. */
export async function startPasswordReset(email: string) {
  const normalized = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalized }).select('+passwordHash emailVerified');
  if (user?.passwordHash && user.emailVerified) {
    await issueOtp(normalized, 'password_reset');
  } else {
    await reserveOtpRateLimit(normalized, 'password_reset');
  }
  return { sent: true, expiresInMinutes: env.otp.expiresInMinutes };
}

export async function resetPasswordWithOtp(
  email: string,
  code: string,
  newPassword: string,
) {
  const normalized = email.trim().toLowerCase();
  await consumeOtp(normalized, 'password_reset', code);
  const user = await User.findOne({ email: normalized }).select('+passwordHash');
  if (!user) {
    throw AppError.badRequest('That reset code is invalid or has expired.');
  }
  user.passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  // Receiving the code proves control of the email address.
  user.emailVerified = true;
  await user.save();
  await revokeAllSessions(user.id);
  return { reset: true };
}

export async function changePassword(
  userId: string,
  input: { currentPassword?: string; newPassword: string },
  currentTokenId?: string,
) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw AppError.unauthorized('This account no longer exists.');

  if (user.passwordHash) {
    if (!input.currentPassword) {
      throw AppError.unprocessable('Enter your current password.');
    }
    const valid = await bcrypt.compare(input.currentPassword, user.passwordHash);
    if (!valid) {
      throw AppError.unauthorized('Your current password is incorrect.');
    }
  }
  user.passwordHash = await bcrypt.hash(input.newPassword, SALT_ROUNDS);
  await user.save();
  // Sign out every other device, keeping the current session alive.
  await revokeAllSessions(user.id, currentTokenId);
  return serialiseUser(user);
}

export async function startEmailChange(
  userId: string,
  newEmail: string,
  password?: string,
) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw AppError.unauthorized('This account no longer exists.');

  if (user.passwordHash) {
    if (!password) throw AppError.unprocessable('Enter your password to confirm.');
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw AppError.unauthorized('That password is incorrect.');
  }

  const normalized = newEmail.trim().toLowerCase();
  if (normalized === user.email) {
    throw AppError.unprocessable('That is already your email address.');
  }
  const taken = await User.findOne({ email: normalized }).select('_id');
  if (taken) {
    throw AppError.conflict('That email address is already in use.');
  }

  const result = await issueOtp(normalized, 'email_change', { pendingUserId: userId });
  return { email: result.email, expiresInMinutes: result.expiresInMinutes };
}

export async function confirmEmailChange(userId: string, newEmail: string, code: string) {
  const normalized = newEmail.trim().toLowerCase();
  await consumeOtp(normalized, 'email_change', code, { expectedUserId: userId });

  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw AppError.unauthorized('This account no longer exists.');

  const taken = await User.findOne({ email: normalized, _id: { $ne: userId } }).select('_id');
  if (taken) {
    throw AppError.conflict('That email address is already in use.');
  }

  user.email = normalized;
  user.emailVerified = true;
  await user.save();
  return serialiseUser(user);
}

/** Sends a verification code to an unverified account. Always generic. */
export async function startEmailVerification(email: string) {
  const normalized = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalized }).select('emailVerified');
  if (user && !user.emailVerified) {
    await issueOtp(normalized, 'email_verification');
  } else {
    await reserveOtpRateLimit(normalized, 'email_verification');
  }
  return { sent: true, expiresInMinutes: env.otp.expiresInMinutes };
}

export async function verifyEmailWithOtp(email: string, code: string) {
  const normalized = email.trim().toLowerCase();
  await consumeOtp(normalized, 'email_verification', code);
  const user = await User.findOne({ email: normalized }).select(
    '+passwordHash googleId emailVerified',
  );
  if (!user) throw AppError.badRequest('That verification code is invalid or has expired.');
  if (!user.emailVerified) {
    user.emailVerified = true;
    await user.save();
  }
  const settings = await getSettings(user.id);
  return { user: serialiseUser(user), settings: serialiseSettings(settings) };
}

/* -------------------------------------------------------------------------- */
/* Google linking                                                             */
/* -------------------------------------------------------------------------- */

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
        // A Google-verified email counts as a verified email address.
        if (!existing.emailVerified) existing.emailVerified = true;
        await existing.save();
      }
      user = existing;
    } else {
      user = await User.create({
        name: normaliseGoogleName(profile.name, email),
        email,
        googleId: profile.googleId,
        timezone: 'UTC',
        emailVerified: true,
      });
      created = true;
    }
  }

  const settings = created
    ? await provisionWorkspace(user.id)
    : await getSettings(user.id);

  return { user: serialiseUser(user), settings: serialiseSettings(settings) };
}

/** Links a Google identity to an already signed-in account. */
export async function linkGoogleToUser(userId: string, profile: GoogleProfile) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw AppError.unauthorized('This account no longer exists.');

  const email = profile.email.trim().toLowerCase();
  if (user.email !== email) {
    throw new AppError(
      409,
      'GOOGLE_EMAIL_MISMATCH',
      'Use the Google account whose email matches your DAYLINE email address.',
    );
  }
  if (user.googleId && user.googleId !== profile.googleId) {
    throw AppError.conflict(
      'Your account is already linked to a different Google account. Unlink it first.',
    );
  }
  const linkedElsewhere = await User.findOne({
    googleId: profile.googleId,
    _id: { $ne: userId },
  }).select('_id');
  if (linkedElsewhere) {
    throw AppError.conflict('That Google account is already linked to another DAYLINE account.');
  }

  user.googleId = profile.googleId;
  user.emailVerified = true;
  await user.save();
  return serialiseUser(user);
}

/** Unlinks Google; password accounts keep signing in with their password. */
export async function unlinkGoogle(userId: string) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw AppError.unauthorized('This account no longer exists.');
  if (!user.googleId) {
    throw AppError.badRequest('Google is not linked to this account.');
  }
  if (!user.passwordHash) {
    throw AppError.unprocessable(
      'Set a password before unlinking Google so you can still sign in.',
    );
  }
  user.googleId = undefined;
  await user.save();
  return serialiseUser(user);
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
    OtpCode.deleteMany({ email: user.email }),
    OtpRateLimit.deleteMany({ email: user.email }),
    AuthSession.deleteMany({ userId }),
    AuthAuditLog.deleteMany({ userId }),
  ]);
  await User.deleteOne({ _id: userId });

  // Destroy the user's Cloudinary avatar so no orphaned assets remain.
  // Best-effort: a failure here must not roll back account deletion.
  if (user.avatarPublicId) {
    void destroyCloudinaryAsset(user.avatarPublicId);
  }
}
