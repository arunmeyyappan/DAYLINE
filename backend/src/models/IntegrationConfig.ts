import mongoose, { Document, Schema } from 'mongoose';

export interface IIntegrationConfig extends Document {
  userId: mongoose.Types.ObjectId;
  type: 'google_calendar' | 'microsoft_todo';
  isConnected: boolean;
  connectedAt?: Date;
  lastSyncAt?: Date;
  lastSyncStatus: 'success' | 'error' | 'pending' | 'never';
  lastSyncError?: string;
  settings: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const integrationConfigSchema = new Schema<IIntegrationConfig>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['google_calendar', 'microsoft_todo'], required: true },
  isConnected: { type: Boolean, default: false },
  connectedAt: { type: Date },
  lastSyncAt: { type: Date },
  lastSyncStatus: { type: String, enum: ['success', 'error', 'pending', 'never'], default: 'never' },
  lastSyncError: { type: String },
  settings: { type: Schema.Types.Mixed, default: {} },
}, {
  timestamps: true,
});

integrationConfigSchema.index({ userId: 1, type: 1 }, { unique: true });

export const IntegrationConfig = mongoose.model<IIntegrationConfig>('IntegrationConfig', integrationConfigSchema);