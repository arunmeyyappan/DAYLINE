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

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Enter a valid email address')
  .max(254);

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be 72 characters or fewer');

const otpCodeSchema = z
  .string()
  .trim()
  .length(env.otp.length, `Enter the ${env.otp.length}-digit code`)
  .regex(/^\d+$/, 'Enter a valid numeric code');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email: emailSchema,
  password: passwordSchema,
  timezone: timezoneSchema.optional(),
});

export const loginSchema = z.object({
  email: emailSchema,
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
  email: emailSchema,
  purpose: otpPurposeSchema.default('register'),
});

export const verifyOtpSchema = z.object({
  email: emailSchema,
  code: otpCodeSchema,
  purpose: otpPurposeSchema,
});

export const loginOtpRequestSchema = z.object({
  email: emailSchema,
});

export const loginOtpVerifySchema = z.object({
  email: emailSchema,
  code: otpCodeSchema,
});

export const passwordForgotSchema = z.object({
  email: emailSchema,
});

export const passwordResetSchema = z.object({
  email: emailSchema,
  code: otpCodeSchema,
  newPassword: passwordSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password').optional(),
  newPassword: passwordSchema,
});

export const emailChangeRequestSchema = z.object({
  newEmail: emailSchema,
  password: z.string().min(1).optional(),
});

export const emailChangeConfirmSchema = z.object({
  newEmail: emailSchema,
  code: otpCodeSchema,
});

export const verifyEmailSendSchema = z.object({
  email: emailSchema,
});

export const verifyEmailConfirmSchema = z.object({
  email: emailSchema,
  code: otpCodeSchema,
});

export const authActivityQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type SendOtpInput = z.infer<typeof sendOtpSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
export type LoginOtpRequestInput = z.infer<typeof loginOtpRequestSchema>;
export type LoginOtpVerifyInput = z.infer<typeof loginOtpVerifySchema>;
export type PasswordForgotInput = z.infer<typeof passwordForgotSchema>;
export type PasswordResetInput = z.infer<typeof passwordResetSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type EmailChangeRequestInput = z.infer<typeof emailChangeRequestSchema>;
export type EmailChangeConfirmInput = z.infer<typeof emailChangeConfirmSchema>;
export type VerifyEmailSendInput = z.infer<typeof verifyEmailSendSchema>;
export type VerifyEmailConfirmInput = z.infer<typeof verifyEmailConfirmSchema>;
