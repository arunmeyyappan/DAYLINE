import { Schema, model, type Document } from 'mongoose';

export type OtpPurpose = 'register' | 'login' | 'email_verification';

export interface IOtpCode extends Document {
  email: string;
  code: string;            // bcrypt hash of the 6-digit code
  purpose: OtpPurpose;
  attempts: number;
  usedAt: Date | null;
  expiresAt: Date;
  /** Pending registration data — the User row is only created after OTP verification. */
  pendingName?: string;
  pendingPasswordHash?: string;
  pendingTimezone?: string;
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
      enum: ['register', 'login', 'email_verification'],
    },
    attempts: { type: Number, default: 0 },
    usedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
    pendingName: { type: String, maxlength: 60 },
    pendingPasswordHash: { type: String },
    pendingTimezone: { type: String, maxlength: 64 },
  },
  { timestamps: true },
);

otpCodeSchema.index({ email: 1, purpose: 1 });
otpCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL cleanup

export const OtpCode = model<IOtpCode>('OtpCode', otpCodeSchema);
