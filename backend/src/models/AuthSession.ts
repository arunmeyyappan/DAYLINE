import { Schema, model, type Document, type Types } from 'mongoose';
import { baseSchemaOptions } from './schemaOptions';

/**
 * One document per signed-in device/session. The JWT carries the matching
 * `jti`; revoking the document immediately invalidates that token.
 */
export interface IAuthSession extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  tokenId: string;
  userAgent: string;
  ip: string;
  lastUsedAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const authSessionSchema = new Schema<IAuthSession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenId: { type: String, required: true, unique: true },
    userAgent: { type: String, default: '', maxlength: 400 },
    ip: { type: String, default: '', maxlength: 80 },
    lastUsedAt: { type: Date, default: () => new Date() },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
  },
  baseSchemaOptions,
);

authSessionSchema.index({ userId: 1, revokedAt: 1 });
authSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AuthSession = model<IAuthSession>('AuthSession', authSessionSchema);
