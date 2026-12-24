import { Schema, model, type Document, type Types } from 'mongoose';
import { baseSchemaOptions } from './schemaOptions';

export type OtpPurpose =
  | 'register'
  | 'login'
  | 'email_verification'
  | 'password_reset'
  | 'email_change';

export interface IOtpCode extends Document {
  _id: Types.ObjectId;
  email: string;
  code: string; // bcrypt hash of the numeric code
  purpose: OtpPurpose;
  attempts: number;
  usedAt: Date | null;
  expiresAt: Date;
  /** Pending registration data — the User row is only created after OTP verification. */
  pendingName?: string;
  pendingPasswordHash?: string;
  pendingTimezone?: string;
  /** User id for flows initiated by an authenticated account (e.g. email change). */
  pendingUserId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const otpCodeSchema = new Schema<IOtpCode>(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    code: { type: String, required: true },
    purpose: {
      type: String,
      required: true,
      enum: ['register', 'login', 'email_verification', 'password_reset', 'email_change'],
    },
    attempts: { type: Number, default: 0 },
    usedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
    pendingName: { type: String, maxlength: 60 },
    pendingPasswordHash: { type: String },
    pendingTimezone: { type: String, maxlength: 64 },
    pendingUserId: { type: String, maxlength: 64 },
  },
  { ...baseSchemaOptions, autoIndex: false },
);

// Exactly one live OTP record per email + purpose keeps resend/consume atomic.
otpCodeSchema.index({ email: 1, purpose: 1 }, { unique: true });
otpCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL cleanup

export const OtpCode = model<IOtpCode>('OtpCode', otpCodeSchema);
