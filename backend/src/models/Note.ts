import { Schema, model, type Document, type Types } from 'mongoose';
import { baseSchemaOptions } from './schemaOptions';

export interface INote extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  title: string;
  content: string;
  pinned: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const noteSchema = new Schema<INote>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: { type: String, default: 'Untitled note', trim: true, maxlength: 120 },
    content: { type: String, required: true, trim: true, maxlength: 10000 },
    pinned: { type: Boolean, default: false },
  },
  baseSchemaOptions,
);

noteSchema.index({ userId: 1, pinned: -1, updatedAt: -1 });

export const Note = model<INote>('Note', noteSchema);
