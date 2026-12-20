import { Types } from 'mongoose';
import { CalendarEvent, DailyStatistics, FocusSession, Task } from '../models';
import { clamp, timeToMinutes } from '../utils/date';
import { getSettings } from './settingsService';

export interface ScoreInput {
  tasksDue: number;
  tasksCompleted: number;
  focusMinutes: number;
  goalMinutes: number;
}

/**
 * Productivity score (0–100):
 *   60% — share of the day's due tasks that are complete
 *   40% — progress toward the daily focus goal
 * When no tasks are due, the score reflects focus goal progress only.
 */
export function computeProductivityScore({
  tasksDue,
  tasksCompleted,
  focusMinutes,
  goalMinutes,
}: ScoreInput): number {
  const focusRate = goalMinutes > 0 ? clamp(focusMinutes / goalMinutes, 0, 1) : 0;
  if (tasksDue > 0) {
    const taskRate = clamp(tasksCompleted / tasksDue, 0, 1);
    return Math.round((taskRate * 0.6 + focusRate * 0.4) * 100);
  }
  return Math.round(focusRate * 100);
}

/**
 * Refreshes the materialised daily snapshot for a user and date. Analytics
 * reads raw collections for accuracy; this snapshot powers lightweight daily
 * summaries and is kept in sync after every mutation that can affect it.
 */
export async function recomputeDay(
  userId: Types.ObjectId | string,
  date: string,
  _timezone: string,
  goalMinutes?: number,
) {
  const settings =
    goalMinutes === undefined ? await getSettings(userId) : null;
  const goal = goalMinutes ?? settings?.dailyFocusGoalMinutes ?? 120;
  // Aggregation pipelines do not apply schema casting.
  const userObjectId = typeof userId === 'string' ? new Types.ObjectId(userId) : userId;

  const [tasksDue, tasksCompleted, focusAgg, events] = await Promise.all([
    Task.countDocuments({ userId, dueDate: date }),
    Task.countDocuments({ userId, dueDate: date, status: 'completed' }),
    FocusSession.aggregate<{ minutes: number; sessions: number }>([
      {
        $match: {
          userId: userObjectId,
          date,
          type: 'focus',
          status: 'completed',
        },
      },
      {
        $group: {
          _id: null,
          minutes: { $sum: '$durationMinutes' },
          sessions: { $sum: 1 },
        },
      },
    ]),
    CalendarEvent.find({ userId, date }).select('startTime endTime'),
  ]);

  const focusMinutes = focusAgg[0]?.minutes ?? 0;
  const focusSessions = focusAgg[0]?.sessions ?? 0;
  const scheduledMinutes = events.reduce(
    (total, event) =>
      total + Math.max(0, timeToMinutes(event.endTime) - timeToMinutes(event.startTime)),
    0,
  );

  const productivityScore = computeProductivityScore({
    tasksDue,
    tasksCompleted,
    focusMinutes,
    goalMinutes: goal,
  });

  const snapshot = await DailyStatistics.findOneAndUpdate(
    { userId, date },
    {
      $set: {
        tasksDue,
        tasksCompleted,
        focusMinutes,
        focusSessions,
        scheduledMinutes,
        productivityScore,
      },
    },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );

  return snapshot;
}
