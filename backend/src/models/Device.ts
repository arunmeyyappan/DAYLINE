import mongoose, { Document, Schema } from 'mongoose';

export interface IDevice extends Document {
  userId: mongoose.Types.ObjectId;
  name: string;
  type: 'windows' | 'android' | 'ios' | 'web' | 'unknown';
  platform?: string;
  platformVersion?: string;
  appVersion?: string;
  deviceId: string;
  publicKey?: string;
  lastSeenAt: Date;
  isOnline: boolean;
  isTrusted: boolean;
  pushToken?: string;
  createdAt: Date;
  updatedAt: Date;
}

const deviceSchema = new Schema<IDevice>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  type: { type: String, enum: ['windows', 'android', 'ios', 'web', 'unknown'], default: 'unknown' },
  platform: { type: String, trim: true },
  platformVersion: { type: String, trim: true },
  appVersion: { type: String, trim: true },
  deviceId: { type: String, required: true, trim: true, index: true },
  publicKey: { type: String, trim: true },
  lastSeenAt: { type: Date, default: Date.now },
  isOnline: { type: Boolean, default: false },
  isTrusted: { type: Boolean, default: false },
  pushToken: { type: String, trim: true },
}, {
  timestamps: true,
});

deviceSchema.index({ userId: 1, deviceId: 1 }, { unique: true });
deviceSchema.index({ userId: 1, isOnline: 1 });
deviceSchema.index({ deviceId: 1 }, { unique: true });

export const Device = mongoose.model<IDevice>('Device', deviceSchema);