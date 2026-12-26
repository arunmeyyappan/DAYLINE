import bcrypt from 'bcryptjs';
import { createTransport } from 'nodemailer';
import { randomInt } from 'node:crypto';
import { OtpCode, OtpRateLimit, type OtpPurpose } from '../models';
import { AppError } from '../utils/AppError';
import { env } from '../config/env';

function generateCode(length: number): string {
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += String(randomInt(0, 10));
  }
  return code;
}

function buildTransport() {
  if (!env.smtp.configured) return null;
  return createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.port === 465,
    auth: { user: env.smtp.user, pass: env.smtp.pass },
  });
}

const HOUR_MS = 60 * 60 * 1000;

interface RateClaim {
  release: () => Promise<void>;
}

/**
 * Atomically reserves a send slot for this email+purpose. Concurrent resend
 * requests race on a single conditional `findOneAndUpdate`, so only one can
 * pass the cooldown or hourly cap.
 */
export async function claimOtpRateLimit(
  email: string,
  purpose: OtpPurpose,
): Promise<RateClaim> {
  const normalized = email.trim().toLowerCase();
  const key = `${purpose}:${normalized}`;
  const now = new Date();
  const windowStart = new Date(now.getTime() - HOUR_MS);

  try {
    await OtpRateLimit.updateOne(
      { key },
      {
        $setOnInsert: {
          key,
          email: normalized,
          purpose,
          nextAllowedAt: new Date(0),
          windowStartedAt: now,
          count: 0,
        },
      },
      { upsert: true },
    );
  } catch (error) {
    // Two simultaneous first-time requests may race the upsert; the loser can
    // safely continue against the document the winner created.
    if (!(typeof error === 'object' && error !== null && 'code' in error && (error as { code?: number }).code === 11000)) {
      throw error;
    }
  }

  await OtpRateLimit.updateOne(
    { key, windowStartedAt: { $lte: windowStart } },
    { $set: { windowStartedAt: now, count: 0 } },
  );

  const cooldownMs = Math.max(0, env.otp.resendCooldownSeconds) * 1000;
  const nextAllowedAt = new Date(now.getTime() + cooldownMs);

  const claimed = await OtpRateLimit.findOneAndUpdate(
    {
      key,
      nextAllowedAt: { $lte: now },
      count: { $lt: env.otp.maxPerHour },
    },
    { $set: { nextAllowedAt }, $inc: { count: 1 } },
    { new: true },
  );

  if (!claimed) {
    const current = await OtpRateLimit.findOne({ key });
    if (current && current.nextAllowedAt.getTime() > now.getTime()) {
      const waitSeconds = Math.max(1, Math.ceil((current.nextAllowedAt.getTime() - now.getTime()) / 1000));
      throw AppError.tooManyRequests(
        `Please wait ${waitSeconds} seconds before requesting a new code.`,
      );
    }
    throw AppError.tooManyRequests(
      'Too many verification codes have been requested for this email. Please try again later.',
    );
  }

  return {
    release: async () => {
      await OtpRateLimit.updateOne(
        { key },
        { $set: { nextAllowedAt: new Date(0) }, $inc: { count: -1 } },
      );
    },
  };
}

/**
 * Reserves a rate-limit slot without sending a code. Used for enumeration-safe
 * flows when the address does not belong to an eligible account.
 */
export async function reserveOtpRateLimit(email: string, purpose: OtpPurpose): Promise<void> {
  await claimOtpRateLimit(email, purpose);
  // Intentionally keep the slot consumed so unknown addresses still obey the
  // same per-email throttle as real accounts.
}

export interface PendingRegistration {
  name: string;
  passwordHash: string;
  timezone: string;
}

export interface IssueOtpOptions {
  pending?: PendingRegistration;
  pendingUserId?: string;
}

/**
 * Creates or replaces the single OTP record for this email+purpose (validating
 * and consuming the rate-limit slot first), then emails the code.
 */
export async function issueOtp(
  email: string,
  purpose: OtpPurpose,
  options: IssueOtpOptions = {},
) {
  const normalized = email.trim().toLowerCase();
  const claim = await claimOtpRateLimit(normalized, purpose);

  const code = generateCode(env.otp.length);
  const codeHash = await bcrypt.hash(code, 10);
  const expiresAt = new Date(Date.now() + env.otp.expiresInMinutes * 60 * 1000);
  const pending = options.pending;

  const setFields: Record<string, unknown> = {
    code: codeHash,
    attempts: 0,
    usedAt: null,
    expiresAt,
  };
  const unsetFields: Record<string, ''> = {};
  if (pending) {
    setFields.pendingName = pending.name;
    setFields.pendingPasswordHash = pending.passwordHash;
    setFields.pendingTimezone = pending.timezone;
  } else {
    unsetFields.pendingName = '';
    unsetFields.pendingPasswordHash = '';
    unsetFields.pendingTimezone = '';
  }
  if (options.pendingUserId) {
    setFields.pendingUserId = options.pendingUserId;
  } else {
    unsetFields.pendingUserId = '';
  }

  const update: Record<string, unknown> = { $set: setFields };
  if (Object.keys(unsetFields).length > 0) update.$unset = unsetFields;

  const record = await OtpCode.findOneAndUpdate({ email: normalized, purpose }, update, {
    upsert: true,
    new: true,
    setDefaultsOnInsert: true,
  });

  try {
    await sendOtpEmail(normalized, code, purpose);
  } catch (error) {
    // Roll back so a mail-server failure doesn't leave a stuck pending
    // registration, trigger the resend cooldown, or consume the hourly cap.
    await OtpCode.deleteOne({ _id: record?._id });
    await claim.release();
    // eslint-disable-next-line no-console
    console.error('[otp] failed to send verification email', error);
    throw new AppError(
      502,
      'EMAIL_SEND_FAILED',
      'We could not send the verification email right now. Please try again shortly.',
    );
  }

  return { email: normalized, expiresInMinutes: env.otp.expiresInMinutes };
}

export interface ConsumedOtp {
  email: string;
  pendingName?: string;
  pendingPasswordHash?: string;
  pendingTimezone?: string;
  pendingUserId?: string;
}

/** Validates and consumes the OTP for this email+purpose. */
export async function consumeOtp(
  email: string,
  purpose: OtpPurpose,
  code: string,
  options: { expectedUserId?: string } = {},
): Promise<ConsumedOtp> {
  const normalized = email.trim().toLowerCase();
  const record = await OtpCode.findOne({ email: normalized, purpose });

  if (!record) {
    throw AppError.notFound('No verification code was sent to this address. Request a new one.');
  }
  if (record.usedAt) {
    throw AppError.badRequest('That verification code has already been used. Request a new one.');
  }
  if (record.expiresAt < new Date()) {
    throw AppError.unprocessable('This verification code has expired. Request a new one.');
  }
  if (record.attempts >= env.otp.maxAttempts) {
    throw AppError.tooManyRequests('Too many failed attempts. Request a new code.');
  }
  if (options.expectedUserId && record.pendingUserId !== options.expectedUserId) {
    throw AppError.badRequest('That verification code is not valid for this request.');
  }

  const valid = await bcrypt.compare(code, record.code);
  if (!valid) {
    await OtpCode.updateOne({ _id: record._id }, { $inc: { attempts: 1 } });
    throw AppError.unauthorized('That verification code is incorrect.');
  }

  const marked = await OtpCode.updateOne(
    { _id: record._id, usedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { usedAt: new Date() }, $inc: { attempts: 1 } },
  );
  if (marked.modifiedCount === 0) {
    throw AppError.badRequest('That verification code is no longer valid. Request a new one.');
  }

  return {
    email: normalized,
    pendingName: record.pendingName,
    pendingPasswordHash: record.pendingPasswordHash,
    pendingTimezone: record.pendingTimezone,
    pendingUserId: record.pendingUserId,
  };
}

/** Starts registration: stores the pending account data with the OTP, no User is created yet. */
export async function startRegistrationOtp(input: {
  name: string;
  email: string;
  passwordHash: string;
  timezone: string;
}) {
  return issueOtp(input.email, 'register', {
    pending: {
      name: input.name,
      passwordHash: input.passwordHash,
      timezone: input.timezone,
    },
  });
}

/** Resends the registration code using the pending registration already stored. */
export async function resendRegistrationOtp(email: string) {
  const normalized = email.trim().toLowerCase();
  const pending = await OtpCode.findOne({ email: normalized, purpose: 'register' });

  if (!pending?.pendingName || !pending.pendingPasswordHash) {
    throw AppError.badRequest(
      'No pending registration was found for that email. Please register again.',
    );
  }

  return issueOtp(normalized, 'register', {
    pending: {
      name: pending.pendingName,
      passwordHash: pending.pendingPasswordHash,
      timezone: pending.pendingTimezone ?? 'UTC',
    },
  });
}

export interface VerifiedRegistration extends PendingRegistration {
  email: string;
}

/** Validates and consumes a registration code, returning the pending account data. */
export async function consumeRegistrationOtp(
  email: string,
  code: string,
): Promise<VerifiedRegistration> {
  const consumed = await consumeOtp(email, 'register', code);
  if (!consumed.pendingName || !consumed.pendingPasswordHash) {
    throw AppError.badRequest(
      'No pending registration was found for that email. Please register again.',
    );
  }
  return {
    email: consumed.email,
    name: consumed.pendingName,
    passwordHash: consumed.pendingPasswordHash,
    timezone: consumed.pendingTimezone ?? 'UTC',
  };
}

async function sendOtpEmail(email: string, code: string, purpose: OtpPurpose) {
  const transport = buildTransport();
  const subject =
    purpose === 'register'
      ? 'Verify your DAYLINE account'
      : purpose === 'login'
        ? 'Your DAYLINE sign-in code'
        : purpose === 'password_reset'
          ? 'Reset your DAYLINE password'
          : purpose === 'email_change'
            ? 'Confirm your new DAYLINE email'
            : 'Your DAYLINE verification code';
  const body = `Your DAYLINE verification code is ${code}. It expires in ${env.otp.expiresInMinutes} minutes.`;

  if (transport) {
    await transport.sendMail({
      from: `${env.smtp.fromName} <${env.smtp.from}>`,
      to: email,
      subject,
      text: body,
    });
  } else {
    // Only reached outside production; production startup requires SMTP.
    // eslint-disable-next-line no-console
    console.log(`\n[DAYLINE OTP] ${purpose} code for ${email}: ${code}\n`);
  }
}
