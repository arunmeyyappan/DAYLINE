import bcrypt from 'bcryptjs';
import { createTransport } from 'nodemailer';
import { OtpCode, type OtpPurpose } from '../models/OtpCode';
import { AppError } from '../utils/AppError';
import { env } from '../config/env';

const digits = '0123456789';

function generateCode(length: number): string {
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += digits[Math.floor(Math.random() * digits.length)];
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

/** Rejects a new code request if the previous one for this email+purpose is too recent. */
async function enforceCooldown(email: string, purpose: OtpPurpose) {
  if (env.otp.resendCooldownSeconds <= 0) return;
  const latest = await OtpCode.findOne({ email, purpose }).sort({ createdAt: -1 });
  if (!latest) return;

  const elapsedMs = Date.now() - new Date(latest.createdAt).getTime();
  const cooldownMs = env.otp.resendCooldownSeconds * 1000;
  if (elapsedMs < cooldownMs) {
    const waitSeconds = Math.ceil((cooldownMs - elapsedMs) / 1000);
    throw AppError.tooManyRequests(
      `Please wait ${waitSeconds} seconds before requesting a new code.`,
    );
  }
}

interface PendingRegistration {
  name: string;
  passwordHash: string;
  timezone: string;
}

/** Creates a fresh OTP record (invalidating previous unused ones) and emails the code. */
async function issueOtp(
  email: string,
  purpose: OtpPurpose,
  pending?: PendingRegistration,
) {
  const normalized = email.trim().toLowerCase();
  await enforceCooldown(normalized, purpose);

  const code = generateCode(env.otp.length);
  const codeHash = await bcrypt.hash(code, 10);
  const expiresAt = new Date(Date.now() + env.otp.expiresInMinutes * 60 * 1000);

  await OtpCode.deleteMany({ email: normalized, purpose, usedAt: null });

  const created = await OtpCode.create({
    email: normalized,
    code: codeHash,
    purpose,
    attempts: 0,
    usedAt: null,
    expiresAt,
    ...(pending
      ? {
          pendingName: pending.name,
          pendingPasswordHash: pending.passwordHash,
          pendingTimezone: pending.timezone,
        }
      : {}),
  });

  try {
    await sendOtpEmail(normalized, code, purpose);
  } catch (error) {
    // Roll back the code so a mail-server failure doesn't leave a stuck
    // pending registration or trigger the resend cooldown on retry.
    await OtpCode.deleteOne({ _id: created._id });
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

/** Starts registration: stores the pending account data with the OTP, no User is created yet. */
export async function startRegistrationOtp(input: {
  name: string;
  email: string;
  passwordHash: string;
  timezone: string;
}) {
  return issueOtp(input.email, 'register', {
    name: input.name,
    passwordHash: input.passwordHash,
    timezone: input.timezone,
  });
}

/** Resends the registration code using the pending registration already stored. */
export async function resendRegistrationOtp(email: string) {
  const normalized = email.trim().toLowerCase();
  const pending = await OtpCode.findOne({ email: normalized, purpose: 'register' }).sort({
    createdAt: -1,
  });

  if (!pending?.pendingName || !pending.pendingPasswordHash) {
    throw AppError.badRequest(
      'No pending registration was found for that email. Please register again.',
    );
  }

  return issueOtp(normalized, 'register', {
    name: pending.pendingName,
    passwordHash: pending.pendingPasswordHash,
    timezone: pending.pendingTimezone ?? 'UTC',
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
  const normalized = email.trim().toLowerCase();
  const record = await OtpCode.findOne({
    email: normalized,
    purpose: 'register',
    usedAt: null,
  });

  if (!record) {
    throw AppError.notFound('No verification code was sent to this address. Request a new one.');
  }
  if (!record.pendingName || !record.pendingPasswordHash) {
    throw AppError.badRequest(
      'No pending registration was found for that email. Please register again.',
    );
  }
  if (record.expiresAt < new Date()) {
    throw AppError.unprocessable('This verification code has expired. Request a new one.');
  }
  if (record.attempts >= env.otp.maxAttempts) {
    throw AppError.tooManyRequests('Too many failed attempts. Request a new code.');
  }

  record.attempts += 1;
  const valid = await bcrypt.compare(code, record.code);
  if (!valid) {
    await record.save();
    throw AppError.unauthorized('That verification code is incorrect.');
  }

  record.usedAt = new Date();
  await record.save();

  return {
    email: normalized,
    name: record.pendingName,
    passwordHash: record.pendingPasswordHash,
    timezone: record.pendingTimezone ?? 'UTC',
  };
}

async function sendOtpEmail(email: string, code: string, purpose: OtpPurpose) {
  const transport = buildTransport();
  const subject =
    purpose === 'register'
      ? 'Verify your DAYLINE account'
      : purpose === 'login'
        ? 'Your DAYLINE sign-in code'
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
    // eslint-disable-next-line no-console
    console.log(`\n[DAYLINE OTP] ${purpose} code for ${email}: ${code}\n`);
  }
}
