import { Schema, model, type Document, type Types } from 'mongoose';
import { baseSchemaOptions } from './schemaOptions';

export interface IUser extends Document {
  _id: Types.ObjectId;
  name: string;
  email: string;
  /** Absent for accounts created through Google Sign-In only. */
  passwordHash?: string;
  /** Google account subject (`sub`) when the account is linked to Google. */
  googleId?: string;
  /** Whether the email address has been verified via OTP. */
  emailVerified: boolean;
  /** Public HTTPS URL of the uploaded profile photo (Cloudinary). */
  avatarUrl?: string;
  /** Cloudinary public id used to clean up the asset when replaced or removed. */
  avatarPublicId?: string;
  timezone: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    emailVerified: { type: Boolean, default: false },
    passwordHash: {
      type: String,
      select: false,
    },
    googleId: {
      type: String,
      unique: true,
      sparse: true,
    },
    avatarUrl: {
      type: String,
      maxlength: 500,
    },
    avatarPublicId: {
      type: String,
      maxlength: 255,
    },
    timezone: {
      type: String,
      default: 'UTC',
      maxlength: 64,
    },
  },
  baseSchemaOptions,
);

export const User = model<IUser>('User', userSchema);
