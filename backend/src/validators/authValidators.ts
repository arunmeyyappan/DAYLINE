import { z } from 'zod';
import { env } from '../config/env';

const timezoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .refine((value) => {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: value }).format(new Date());
      return true;
    } catch {
      return false;
    }
  }, 'Unknown timezone');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(254),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password must be 72 characters or fewer'),
  timezone: timezoneSchema.optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(60).optional(),
    timezone: timezoneSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Nothing to update.',
  });

export const deleteAccountSchema = z.object({
  // Password-based accounts must provide their password; Google-only accounts
  // don't have one. The service enforces the requirement per account.
  password: z.string().min(1, 'Enter your password to confirm').optional(),
});

export const otpPurposeSchema = z.enum(['register']);

export const sendOtpSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  purpose: otpPurposeSchema.default('register'),
});

export const verifyOtpSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  code: z
    .string()
    .trim()
    .length(env.otp.length, `Enter the ${env.otp.length}-digit code`)
    .regex(/^\d+$/, 'Enter a valid numeric code'),
  purpose: otpPurposeSchema,
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type SendOtpInput = z.infer<typeof sendOtpSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
