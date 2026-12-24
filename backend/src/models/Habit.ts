import { Schema, model, type Document, type Types } from 'mongoose';
import {
  HABIT_FREQUENCIES,
  TASK_CATEGORIES,
  type HabitFrequency,
  type TaskCategory,
} from '../constants';
import { baseSchemaOptions } from './schemaOptions';

export interface IHabit extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  name: string;
  description: string;
  frequency: HabitFrequency;
  targetPerWeek: number;
  category: TaskCategory;
  completedDates: string[];
  archived: boolean;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

const habitSchema = new Schema<IHabit>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', maxlength: 1000 },
    frequency: { type: String, enum: HABIT_FREQUENCIES, default: 'daily' },
    targetPerWeek: { type: Number, default: 7, min: 1, max: 7 },
    category: { type: String, enum: TASK_CATEGORIES, default: 'personal' },
    completedDates: {
      type: [String],
      default: [],
      validate: {
        validator: (dates: string[]) =>
          dates.every((date) => /^\d{4}-\d{2}-\d{2}$/.test(date)),
        message: 'Habit dates must be valid calendar days.',
      },
    },
    archived: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
  },
  { ...baseSchemaOptions },
);

habitSchema.index({ userId: 1, archived: 1, order: 1 });

export const Habit = model<IHabit>('Habit', habitSchema);
