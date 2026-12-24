import { Schema, model, type Document } from 'mongoose';
import { baseSchemaOptions } from './schemaOptions';

/**
 * Per-email OTP throttle. Claimed atomically before an OTP is issued so two
 * concurrent resend requests cannot both pass the cooldown check.
 */
export interface IOtpRateLimit extends Document {
  key: string;
  email: string;
  purpose: string;
  nextAllowedAt: Date;
  windowStartedAt: Date;
  count: number;
  createdAt: Date;
  updatedAt: Date;
}

const otpRateLimitSchema = new Schema<IOtpRateLimit>(
  {
    key: { type: String, required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    purpose: { type: String, required: true },
    nextAllowedAt: { type: Date, required: true, default: () => new Date(0) },
    windowStartedAt: { type: Date, required: true, default: () => new Date() },
    count: { type: Number, required: true, default: 0 },
  },
  { ...baseSchemaOptions, autoIndex: false },
);

otpRateLimitSchema.index({ key: 1 }, { unique: true });
otpRateLimitSchema.index({ email: 1, purpose: 1 }, { unique: true });
otpRateLimitSchema.index({ email: 1 });

export const OtpRateLimit = model<IOtpRateLimit>('OtpRateLimit', otpRateLimitSchema);
