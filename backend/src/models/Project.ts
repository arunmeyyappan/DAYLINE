import mongoose, { Document, Schema } from 'mongoose';

export interface IProject extends Document {
  userId: mongoose.Types.ObjectId;
  name: string;
  description?: string;
  color: string;
  icon?: string;
  isArchived: boolean;
  taskCount: number;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

const projectSchema = new Schema<IProject>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, trim: true, maxlength: 500 },
  color: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
  icon: { type: String, trim: true },
  isArchived: { type: Boolean, default: false },
  taskCount: { type: Number, default: 0, min: 0 },
  order: { type: Number, default: 0 },
}, {
  timestamps: true,
});

projectSchema.index({ userId: 1, order: 1 });
projectSchema.index({ userId: 1, isArchived: 1 });

export const Project = mongoose.model<IProject>('Project', projectSchema);