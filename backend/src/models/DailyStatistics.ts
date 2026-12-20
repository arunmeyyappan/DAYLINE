import { Schema, model, type Document, type Types } from 'mongoose';
import { baseSchemaOptions } from './schemaOptions';

export interface IDailyStatistics extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  date: string;
  tasksDue: number;
  tasksCompleted: number;
  focusMinutes: number;
  focusSessions: number;
  scheduledMinutes: number;
  productivityScore: number;
  createdAt: Date;
  updatedAt: Date;
}

const dailyStatisticsSchema = new Schema<IDailyStatistics>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    tasksDue: { type: Number, default: 0, min: 0 },
    tasksCompleted: { type: Number, default: 0, min: 0 },
    focusMinutes: { type: Number, default: 0, min: 0 },
    focusSessions: { type: Number, default: 0, min: 0 },
    scheduledMinutes: { type: Number, default: 0, min: 0 },
    productivityScore: { type: Number, default: 0, min: 0, max: 100 },
  },
  baseSchemaOptions,
);

dailyStatisticsSchema.index({ userId: 1, date: 1 }, { unique: true });

export const DailyStatistics = model<IDailyStatistics>(
  'DailyStatistics',
  dailyStatisticsSchema,
);
