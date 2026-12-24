import { Schema, model, type Document, type Types } from 'mongoose';
import { baseSchemaOptions } from './schemaOptions';

export type AuthAuditAction =
  | 'register_request'
  | 'register_verify'
  | 'login_success'
  | 'login_failed'
  | 'logout'
  | 'otp_login_request'
  | 'otp_login_verify'
  | 'password_reset_request'
  | 'password_reset'
  | 'password_change'
  | 'email_change_request'
  | 'email_change'
  | 'email_verify_request'
  | 'email_verify'
  | 'google_link'
  | 'google_unlink'
  | 'session_revoke'
  | 'account_delete';

export interface IAuthAuditLog extends Document {
  _id: Types.ObjectId;
  userId?: Types.ObjectId | null;
  email?: string;
  action: AuthAuditAction;
  success: boolean;
  ip: string;
  userAgent: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const authAuditLogSchema = new Schema<IAuthAuditLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    email: { type: String, lowercase: true, trim: true, maxlength: 254 },
    action: { type: String, required: true },
    success: { type: Boolean, default: true },
    ip: { type: String, default: '', maxlength: 80 },
    userAgent: { type: String, default: '', maxlength: 400 },
    metadata: { type: Schema.Types.Mixed },
  },
  { ...baseSchemaOptions, autoIndex: false },
);

authAuditLogSchema.index({ userId: 1, createdAt: -1 });
authAuditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 180 });

export const AuthAuditLog = model<IAuthAuditLog>('AuthAuditLog', authAuditLogSchema);
