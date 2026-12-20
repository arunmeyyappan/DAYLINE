import { Types } from 'mongoose';
import {
  CalendarEvent,
  FocusSession,
  Task,
  type ITask,
} from '../models';
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  type TaskCategory,
} from '../constants';
import {
  addDays,
  calculateStreak,
  diffInDays,
  eachDay,
  percentChange,
  startOfWeek,
  timeToMinutes,
} from '../utils/date';
import { AppError } from '../utils/AppError';
import { getSettings } from './settingsService';
import { computeProductivityScore } from './statsService';

interface AnalyticsInput {
  userId: string;
  from: string;
  to: string;
  today: string;
  timezone: string;
}

interface FocusPoint {
  date: string;
  durationMinutes: number;
  category: TaskCategory;
}

const MAX_DAYS = 366;

function emptyDayMap<T>(days: string[], factory: () => T): Map<string, T> {
  const map = new Map<string, T>();
  for (const day of days) map.set(day, factory());
  return map;
}

export async function buildAnalytics({ userId, from, to, today }: AnalyticsInput) {
  const span = diffInDays(from, to) + 1;
  if (span < 1) {
    throw AppError.badRequest('The start date must be before the end date.');
  }
  if (span > MAX_DAYS) {
    throw AppError.badRequest('Please choose a range of one year or less.');
  }

  // Aggregation pipelines do not apply schema casting, so match ObjectIds explicitly.
  const userObjectId = new Types.ObjectId(userId);
  const settings = await getSettings(userId);
  const goalMinutes = settings.dailyFocusGoalMinutes;
  const days = eachDay(from, to);
  const previousTo = addDays(from, -1);
  const previousFrom = addDays(previousTo, -(span - 1));

  const [
    tasks,
    focusPoints,
    events,
    totalTasks,
    completedTasks,
    pendingTasks,
    overdueTasks,
    focusDates,
    previousTasksCompleted,
    previousFocus,
  ] = await Promise.all([
    Task.find({
      userId,
      $or: [
        { dueDate: { $gte: from, $lte: to } },
        { completedOn: { $gte: from, $lte: to } },
      ],
    })
      .select('dueDate completedOn status category priority title')
      .lean<Pick<ITask, 'dueDate' | 'completedOn' | 'status' | 'category' | 'priority' | 'title'>[]>(),
    FocusSession.aggregate<FocusPoint>([
      {
        $match: {
          userId: userObjectId,
          type: 'focus',
          status: 'completed',
          date: { $gte: from, $lte: to },
        },
      },
      {
        $lookup: {
          from: 'tasks',
          localField: 'taskId',
          foreignField: '_id',
          as: 'task',
        },
      },
      {
        $project: {
          date: 1,
          durationMinutes: 1,
          category: {
            $ifNull: [{ $arrayElemAt: ['$task.category', 0] }, 'other'],
          },
        },
      },
    ]),
    CalendarEvent.find({ userId, date: { $gte: from, $lte: to } })
      .select('date startTime endTime category')
      .lean(),
    Task.countDocuments({ userId }),
    Task.countDocuments({ userId, status: 'completed' }),
    Task.countDocuments({ userId, status: 'pending' }),
    Task.countDocuments({
      userId,
      status: 'pending',
      dueDate: { $lt: today, $ne: null },
    }),
    FocusSession.distinct('date', {
      userId,
      type: 'focus',
      status: 'completed',
      date: { $gte: addDays(today, -400) },
    }),
    Task.countDocuments({
      userId,
      status: 'completed',
      completedOn: { $gte: previousFrom, $lte: previousTo },
    }),
    FocusSession.aggregate<{ minutes: number }>([
      {
        $match: {
          userId: userObjectId,
          type: 'focus',
          status: 'completed',
          date: { $gte: previousFrom, $lte: previousTo },
        },
      },
      { $group: { _id: null, minutes: { $sum: '$durationMinutes' } } },
    ]),
  ]);

  const tasksDue = emptyDayMap(days, () => 0);
  const tasksCompletedDue = emptyDayMap(days, () => 0);
  const tasksCompletedOn = emptyDayMap(days, () => 0);
  const focusMinutes = emptyDayMap(days, () => 0);
  const scheduledMinutes = emptyDayMap(days, () => 0);
  const focusByCategory = new Map<TaskCategory, number>();
  const scheduledByCategory = new Map<TaskCategory, number>();

  for (const task of tasks) {
    if (task.dueDate && tasksDue.has(task.dueDate)) {
      tasksDue.set(task.dueDate, (tasksDue.get(task.dueDate) ?? 0) + 1);
      if (task.status === 'completed') {
        tasksCompletedDue.set(
          task.dueDate,
          (tasksCompletedDue.get(task.dueDate) ?? 0) + 1,
        );
      }
    }
    if (task.completedOn && tasksCompletedOn.has(task.completedOn)) {
      tasksCompletedOn.set(
        task.completedOn,
        (tasksCompletedOn.get(task.completedOn) ?? 0) + 1,
      );
    }
  }

  for (const point of focusPoints) {
    if (!focusMinutes.has(point.date)) continue;
    focusMinutes.set(point.date, (focusMinutes.get(point.date) ?? 0) + point.durationMinutes);
    const category = (point.category ?? 'other') as TaskCategory;
    focusByCategory.set(
      category,
      (focusByCategory.get(category) ?? 0) + point.durationMinutes,
    );
  }

  for (const event of events) {
    const minutes = Math.max(
      0,
      timeToMinutes(event.endTime) - timeToMinutes(event.startTime),
    );
    if (!scheduledMinutes.has(event.date)) continue;
    scheduledMinutes.set(event.date, (scheduledMinutes.get(event.date) ?? 0) + minutes);
    const category = event.category as TaskCategory;
    scheduledByCategory.set(
      category,
      (scheduledByCategory.get(category) ?? 0) + minutes,
    );
  }

  const series = days.map((date) => {
    const dayTasksDue = tasksDue.get(date) ?? 0;
    const dayTasksCompletedDue = tasksCompletedDue.get(date) ?? 0;
    const dayFocus = focusMinutes.get(date) ?? 0;
    return {
      date,
      tasksDue: dayTasksDue,
      tasksCompleted: tasksCompletedOn.get(date) ?? 0,
      tasksCompletedDue: dayTasksCompletedDue,
      focusMinutes: dayFocus,
      scheduledMinutes: scheduledMinutes.get(date) ?? 0,
      score: computeProductivityScore({
        tasksDue: dayTasksDue,
        tasksCompleted: dayTasksCompletedDue,
        focusMinutes: dayFocus,
        goalMinutes,
      }),
    };
  });

  const totalFocusMinutes = focusPoints.reduce(
    (sum, point) => sum + point.durationMinutes,
    0,
  );
  const totalTasksCompleted = Array.from(tasksCompletedOn.values()).reduce(
    (sum, value) => sum + value,
    0,
  );
  const totalScheduledMinutes = Array.from(scheduledMinutes.values()).reduce(
    (sum, value) => sum + value,
    0,
  );
  const activeDays = series.filter(
    (day) => day.tasksCompleted > 0 || day.focusMinutes > 0 || day.tasksDue > 0,
  );
  const averageScore =
    activeDays.length > 0
      ? Math.round(
          activeDays.reduce((sum, day) => sum + day.score, 0) / activeDays.length,
        )
      : 0;

  const previousFocusMinutes = previousFocus[0]?.minutes ?? 0;
  const streak = calculateStreak(focusDates as string[], today);

  const categories = Array.from(
    new Set<TaskCategory>([
      ...(Array.from(focusByCategory.keys()) as TaskCategory[]),
      ...(Array.from(scheduledByCategory.keys()) as TaskCategory[]),
    ]),
  )
    .map((category) => ({
      category,
      label: CATEGORY_LABELS[category] ?? category,
      color: CATEGORY_COLORS[category] ?? CATEGORY_COLORS.other,
      focusMinutes: focusByCategory.get(category) ?? 0,
      scheduledMinutes: scheduledByCategory.get(category) ?? 0,
      totalMinutes:
        (focusByCategory.get(category) ?? 0) +
        (scheduledByCategory.get(category) ?? 0),
    }))
    .filter((entry) => entry.totalMinutes > 0)
    .sort((a, b) => b.totalMinutes - a.totalMinutes);

  const productiveDays = activeDays.filter(
    (day) => day.tasksCompleted > 0 || day.focusMinutes > 0,
  );
  const bestDay =
    productiveDays.length > 0
      ? productiveDays.reduce((best, day) => (day.score > best.score ? day : best))
      : null;

  const mostActiveCategory = categories[0]
    ? {
        category: categories[0].category,
        label: categories[0].label,
        minutes: categories[0].totalMinutes,
        focusMinutes: categories[0].focusMinutes,
      }
    : null;

  const hasData =
    tasks.length > 0 ||
    focusPoints.length > 0 ||
    events.length > 0 ||
    series.some((day) => day.tasksDue > 0 || day.focusMinutes > 0);

  return {
    range: { from, to, days: span },
    previousRange: { from: previousFrom, to: previousTo },
    summary: {
      totalTasksCompleted,
      totalFocusMinutes,
      totalSessions: focusPoints.length,
      totalScheduledMinutes,
      averageScore,
      currentStreak: streak.current,
      bestStreak: streak.best,
      tasks: {
        total: totalTasks,
        completed: completedTasks,
        pending: pendingTasks,
        overdue: overdueTasks,
        completionRate:
          totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : null,
      },
      comparison: {
        tasksCompletedChange: percentChange(
          totalTasksCompleted,
          previousTasksCompleted,
        ),
        focusMinutesChange: percentChange(totalFocusMinutes, previousFocusMinutes),
      },
    },
    series,
    categories,
    insights: {
      mostProductiveDay: bestDay
        ? {
            date: bestDay.date,
            score: bestDay.score,
            focusMinutes: bestDay.focusMinutes,
            tasksCompleted: bestDay.tasksCompleted,
          }
        : null,
      averageDailyFocusMinutes:
        span > 0 ? Math.round(totalFocusMinutes / span) : 0,
      taskCompletionRate:
        totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : null,
      bestFocusStreak: streak.best,
      mostActiveCategory,
      activeDays: activeDays.length,
    },
    hasData,
  };
}

export async function getWeeklySeries(input: AnalyticsInput) {
  const analytics = await buildAnalytics(input);
  const weeks = new Map<
    string,
    { date: string; tasksCompleted: number; focusMinutes: number; scores: number[] }
  >();

  for (const day of analytics.series) {
    const weekStart = startOfWeek(day.date, 1);
    const entry =
      weeks.get(weekStart) ??
      { date: weekStart, tasksCompleted: 0, focusMinutes: 0, scores: [] };
    entry.tasksCompleted += day.tasksCompleted;
    entry.focusMinutes += day.focusMinutes;
    if (day.tasksCompleted > 0 || day.focusMinutes > 0 || day.tasksDue > 0) {
      entry.scores.push(day.score);
    }
    weeks.set(weekStart, entry);
  }

  return {
    range: analytics.range,
    series: Array.from(weeks.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((week) => ({
        date: week.date,
        tasksCompleted: week.tasksCompleted,
        focusMinutes: week.focusMinutes,
        score:
          week.scores.length > 0
            ? Math.round(
                week.scores.reduce((sum, value) => sum + value, 0) /
                  week.scores.length,
              )
            : 0,
      })),
  };
}

export type AnalyticsOverview = Awaited<ReturnType<typeof buildAnalytics>>;
export type AnalyticsUserId = string | Types.ObjectId;
