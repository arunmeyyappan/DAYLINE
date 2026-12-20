import { Schema, model, type Document, type Types } from 'mongoose';
import { baseSchemaOptions } from './schemaOptions';

export interface IProject extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  name: string;
  color: string;
  archived: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const projectSchema = new Schema<IProject>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    color: { type: String, default: '#8B78F6', maxlength: 20 },
    archived: { type: Boolean, default: false },
  },
  baseSchemaOptions,
);

projectSchema.index({ userId: 1, name: 1 }, { unique: true });

export const Project = model<IProject>('Project', projectSchema);
