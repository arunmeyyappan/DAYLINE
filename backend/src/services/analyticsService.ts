import { Types } from 'mongoose';
import {
  CalendarEvent,
  FocusSession,
  Project,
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

  const projects = await buildProjectStats({ userId, from, to, today });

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
    projects,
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
  const settings = await getSettings(input.userId);
  const weekStartsOn = settings.weekStartsOn;
  const weeks = new Map<
    string,
    { date: string; tasksCompleted: number; focusMinutes: number; scores: number[] }
  >();

  for (const day of analytics.series) {
    const weekStart = startOfWeek(day.date, weekStartsOn);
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

/* -------------------------------------------------------------------------- */
/* Phase 5: per-project stats, heatmap, goal trends, comparisons, exports     */
/* -------------------------------------------------------------------------- */

interface ProjectStatsInput {
  userId: string;
  from: string;
  to: string;
  today: string;
}

export async function buildProjectStats({ userId, from, to, today }: ProjectStatsInput) {
  const userObjectId = new Types.ObjectId(userId);
  const [projects, tasks, focusByProject] = await Promise.all([
    Project.find({ userId }).select('name color archived').lean(),
    Task.find({ userId, projectId: { $ne: null } })
      .select('projectId status dueDate completedOn')
      .lean<Pick<ITask, 'projectId' | 'status' | 'dueDate' | 'completedOn'>[]>(),
    FocusSession.aggregate<{ projectId: Types.ObjectId; minutes: number }>([
      {
        $match: {
          userId: userObjectId,
          type: 'focus',
          status: 'completed',
          date: { $gte: from, $lte: to },
          taskId: { $ne: null },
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
          durationMinutes: 1,
          projectId: { $arrayElemAt: ['$task.projectId', 0] },
        },
      },
      { $match: { projectId: { $ne: null } } },
      {
        $group: {
          _id: '$projectId',
          minutes: { $sum: '$durationMinutes' },
        },
      },
      { $project: { _id: 0, projectId: '$_id', minutes: 1 } },
    ]),
  ]);

  const focusMap = new Map(focusByProject.map((row) => [String(row.projectId), row.minutes]));
  const stats = new Map<
    string,
    {
      totalTasks: number;
      completedTasks: number;
      pendingTasks: number;
      overdueTasks: number;
      completedInRange: number;
      dueInRange: number;
    }
  >();
  for (const project of projects) {
    stats.set(String(project._id), {
      totalTasks: 0,
      completedTasks: 0,
      pendingTasks: 0,
      overdueTasks: 0,
      completedInRange: 0,
      dueInRange: 0,
    });
  }

  for (const task of tasks) {
    if (!task.projectId) continue;
    const entry = stats.get(String(task.projectId));
    if (!entry) continue;
    entry.totalTasks += 1;
    if (task.status === 'completed') entry.completedTasks += 1;
    else {
      entry.pendingTasks += 1;
      if (task.dueDate && task.dueDate < today) entry.overdueTasks += 1;
    }
    if (task.completedOn && task.completedOn >= from && task.completedOn <= to) {
      entry.completedInRange += 1;
    }
    if (task.dueDate && task.dueDate >= from && task.dueDate <= to) {
      entry.dueInRange += 1;
    }
  }

  return projects
    .map((project) => {
      const id = String(project._id);
      const entry = stats.get(id)!;
      return {
        projectId: id,
        name: project.name,
        color: project.color,
        archived: Boolean(project.archived),
        totalTasks: entry.totalTasks,
        completedTasks: entry.completedTasks,
        pendingTasks: entry.pendingTasks,
        overdueTasks: entry.overdueTasks,
        completedInRange: entry.completedInRange,
        dueInRange: entry.dueInRange,
        focusMinutes: focusMap.get(id) ?? 0,
        completionRate:
          entry.totalTasks > 0
            ? Math.round((entry.completedTasks / entry.totalTasks) * 100)
            : null,
      };
    })
    .sort(
      (a, b) =>
        b.focusMinutes - a.focusMinutes ||
        b.completedInRange - a.completedInRange ||
        a.name.localeCompare(b.name),
    );
}

export async function buildHeatmap(input: AnalyticsInput) {
  const analytics = await buildAnalytics(input);
  const settings = await getSettings(input.userId);
  const goalMinutes = settings.dailyFocusGoalMinutes;

  const days = analytics.series.map((day) => {
    const focusPercent =
      goalMinutes > 0 ? Math.round((day.focusMinutes / goalMinutes) * 100) : 0;
    let level = 0;
    if (day.focusMinutes > 0 || day.tasksCompleted > 0) {
      if (focusPercent >= 150) level = 4;
      else if (focusPercent >= 100) level = 3;
      else if (focusPercent >= 50) level = 2;
      else level = 1;
    }
    return {
      date: day.date,
      focusMinutes: day.focusMinutes,
      tasksCompleted: day.tasksCompleted,
      score: day.score,
      focusPercent,
      level,
    };
  });

  return {
    range: analytics.range,
    goalMinutes,
    maxFocusMinutes: days.reduce((max, day) => Math.max(max, day.focusMinutes), 0),
    activeDays: days.filter((day) => day.level > 0).length,
    days,
  };
}

export async function buildGoalTrends(input: AnalyticsInput) {
  const analytics = await buildAnalytics(input);
  const settings = await getSettings(input.userId);
  const dailyGoalMinutes = settings.dailyFocusGoalMinutes;
  const weeklyGoalMinutes = settings.weeklyFocusGoalMinutes ?? 600;
  const weekStartsOn = settings.weekStartsOn;

  const days = analytics.series.map((day) => ({
    date: day.date,
    focusMinutes: day.focusMinutes,
    tasksCompleted: day.tasksCompleted,
    goalMinutes: dailyGoalMinutes,
    percent:
      dailyGoalMinutes > 0
        ? Math.round((day.focusMinutes / dailyGoalMinutes) * 100)
        : 0,
    met: day.focusMinutes >= dailyGoalMinutes,
  }));

  const weeks = new Map<
    string,
    { focusMinutes: number; tasksCompleted: number; daysTracked: number }
  >();
  for (const day of days) {
    const weekStart = startOfWeek(day.date, weekStartsOn);
    const entry =
      weeks.get(weekStart) ?? { focusMinutes: 0, tasksCompleted: 0, daysTracked: 0 };
    entry.focusMinutes += day.focusMinutes;
    entry.tasksCompleted += day.tasksCompleted;
    entry.daysTracked += 1;
    weeks.set(weekStart, entry);
  }

  const weeklySeries = Array.from(weeks.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([weekStart, entry]) => ({
      weekStart,
      focusMinutes: entry.focusMinutes,
      tasksCompleted: entry.tasksCompleted,
      goalMinutes: weeklyGoalMinutes,
      percent:
        weeklyGoalMinutes > 0
          ? Math.round((entry.focusMinutes / weeklyGoalMinutes) * 100)
          : 0,
      met: entry.focusMinutes >= weeklyGoalMinutes,
      daysTracked: entry.daysTracked,
    }));

  const daysMet = days.filter((day) => day.met).length;
  const weeksMet = weeklySeries.filter((week) => week.met).length;
  const totalFocus = days.reduce((sum, day) => sum + day.focusMinutes, 0);

  return {
    range: analytics.range,
    dailyGoalMinutes,
    weeklyGoalMinutes,
    days,
    weeks: weeklySeries,
    summary: {
      totalFocusMinutes: totalFocus,
      averageDailyFocusMinutes:
        days.length > 0 ? Math.round(totalFocus / days.length) : 0,
      daysMet,
      daysTracked: days.length,
      dailyAdherencePercent:
        days.length > 0 ? Math.round((daysMet / days.length) * 100) : 0,
      weeksMet,
      totalWeeks: weeklySeries.length,
      weeklyAdherencePercent:
        weeklySeries.length > 0
          ? Math.round((weeksMet / weeklySeries.length) * 100)
          : 0,
    },
  };
}

interface CompareInput {
  userId: string;
  from: string;
  to: string;
  compareFrom: string;
  compareTo: string;
  today: string;
  timezone: string;
}

export async function compareAnalytics(input: CompareInput) {
  const [current, comparison] = await Promise.all([
    buildAnalytics({
      userId: input.userId,
      from: input.from,
      to: input.to,
      today: input.today,
      timezone: input.timezone,
    }),
    buildAnalytics({
      userId: input.userId,
      from: input.compareFrom,
      to: input.compareTo,
      today: input.today,
      timezone: input.timezone,
    }),
  ]);

  const deltas = {
    tasksCompleted: percentChange(
      current.summary.totalTasksCompleted,
      comparison.summary.totalTasksCompleted,
    ),
    focusMinutes: percentChange(
      current.summary.totalFocusMinutes,
      comparison.summary.totalFocusMinutes,
    ),
    totalScheduledMinutes: percentChange(
      current.summary.totalScheduledMinutes,
      comparison.summary.totalScheduledMinutes,
    ),
    averageScore: percentChange(
      current.summary.averageScore,
      comparison.summary.averageScore,
    ),
    totalSessions: percentChange(
      current.summary.totalSessions,
      comparison.summary.totalSessions,
    ),
  };

  const metrics = [
    {
      key: 'tasksCompleted',
      label: 'Tasks completed',
      current: current.summary.totalTasksCompleted,
      comparison: comparison.summary.totalTasksCompleted,
      change: deltas.tasksCompleted,
    },
    {
      key: 'focusMinutes',
      label: 'Focus minutes',
      current: current.summary.totalFocusMinutes,
      comparison: comparison.summary.totalFocusMinutes,
      change: deltas.focusMinutes,
    },
    {
      key: 'totalSessions',
      label: 'Focus sessions',
      current: current.summary.totalSessions,
      comparison: comparison.summary.totalSessions,
      change: deltas.totalSessions,
    },
    {
      key: 'averageScore',
      label: 'Average productivity score',
      current: current.summary.averageScore,
      comparison: comparison.summary.averageScore,
      change: deltas.averageScore,
    },
    {
      key: 'totalScheduledMinutes',
      label: 'Scheduled minutes',
      current: current.summary.totalScheduledMinutes,
      comparison: comparison.summary.totalScheduledMinutes,
      change: deltas.totalScheduledMinutes,
    },
  ];

  return {
    current: {
      range: current.range,
      summary: current.summary,
      hasData: current.hasData,
    },
    comparison: {
      range: comparison.range,
      summary: comparison.summary,
      hasData: comparison.hasData,
    },
    deltas,
    metrics,
  };
}

function csvCell(value: string | number | null): string {
  if (value === null) return '';
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function csvRow(values: Array<string | number | null>): string {
  return values.map(csvCell).join(',');
}

export function buildAnalyticsCsv(analytics: AnalyticsOverview): string {
  const lines: string[] = [];
  lines.push(csvRow(['DAYLINE analytics export']));
  lines.push(csvRow(['Exported at', new Date().toISOString()]));
  lines.push(csvRow(['From', analytics.range.from]));
  lines.push(csvRow(['To', analytics.range.to]));
  lines.push(csvRow(['Days', analytics.range.days]));
  lines.push('');

  lines.push(csvRow(['Summary']));
  lines.push(csvRow(['Metric', 'Value']));
  lines.push(csvRow(['Tasks completed', analytics.summary.totalTasksCompleted]));
  lines.push(csvRow(['Focus minutes', analytics.summary.totalFocusMinutes]));
  lines.push(csvRow(['Focus sessions', analytics.summary.totalSessions]));
  lines.push(csvRow(['Scheduled minutes', analytics.summary.totalScheduledMinutes]));
  lines.push(csvRow(['Average productivity score', analytics.summary.averageScore]));
  lines.push(csvRow(['Current focus streak', analytics.summary.currentStreak]));
  lines.push(csvRow(['Best focus streak', analytics.summary.bestStreak]));
  lines.push(csvRow(['Total tasks', analytics.summary.tasks.total]));
  lines.push(csvRow(['Completed tasks', analytics.summary.tasks.completed]));
  lines.push(csvRow(['Pending tasks', analytics.summary.tasks.pending]));
  lines.push(csvRow(['Overdue tasks', analytics.summary.tasks.overdue]));
  lines.push('');

  lines.push(csvRow(['Daily series']));
  lines.push(
    csvRow([
      'Date',
      'Tasks due',
      'Tasks completed',
      'Tasks completed due',
      'Focus minutes',
      'Scheduled minutes',
      'Score',
    ]),
  );
  for (const day of analytics.series) {
    lines.push(
      csvRow([
        day.date,
        day.tasksDue,
        day.tasksCompleted,
        day.tasksCompletedDue,
        day.focusMinutes,
        day.scheduledMinutes,
        day.score,
      ]),
    );
  }
  lines.push('');

  lines.push(csvRow(['Categories']));
  lines.push(
    csvRow(['Category', 'Label', 'Focus minutes', 'Scheduled minutes', 'Total minutes']),
  );
  for (const category of analytics.categories) {
    lines.push(
      csvRow([
        category.category,
        category.label,
        category.focusMinutes,
        category.scheduledMinutes,
        category.totalMinutes,
      ]),
    );
  }
  lines.push('');

  lines.push(csvRow(['Projects']));
  lines.push(
    csvRow([
      'Project',
      'Archived',
      'Focus minutes',
      'Completed in range',
      'Due in range',
      'Total tasks',
      'Completed tasks',
      'Pending tasks',
      'Overdue tasks',
      'Completion rate',
    ]),
  );
  for (const project of analytics.projects) {
    lines.push(
      csvRow([
        project.name,
        project.archived ? 'yes' : 'no',
        project.focusMinutes,
        project.completedInRange,
        project.dueInRange,
        project.totalTasks,
        project.completedTasks,
        project.pendingTasks,
        project.overdueTasks,
        project.completionRate === null ? null : `${project.completionRate}%`,
      ]),
    );
  }
  return `${lines.join('\r\n')}\r\n`;
}

export function buildAnalyticsPdfLines(analytics: AnalyticsOverview): string[] {
  const lines: string[] = [];
  lines.push(`Range: ${analytics.range.from} to ${analytics.range.to} (${analytics.range.days} days)`);
  lines.push('');
  lines.push('Summary');
  lines.push(`  Tasks completed: ${analytics.summary.totalTasksCompleted}`);
  lines.push(`  Focus time: ${analytics.summary.totalFocusMinutes} minutes (${analytics.summary.totalSessions} sessions)`);
  lines.push(`  Scheduled time: ${analytics.summary.totalScheduledMinutes} minutes`);
  lines.push(`  Average productivity score: ${analytics.summary.averageScore}/100`);
  lines.push(`  Focus streak: ${analytics.summary.currentStreak} days (best ${analytics.summary.bestStreak})`);
  lines.push(
    `  Tasks: ${analytics.summary.tasks.completed} completed, ${analytics.summary.tasks.pending} pending, ${analytics.summary.tasks.overdue} overdue (${analytics.summary.tasks.total} total)`,
  );
  lines.push('');
  lines.push('Daily activity');
  lines.push('  Date        Due  Done  Focus  Scheduled  Score');
  for (const day of analytics.series) {
    lines.push(
      `  ${day.date}  ${String(day.tasksDue).padStart(3)}  ${String(day.tasksCompleted).padStart(4)}  ${String(day.focusMinutes).padStart(5)}  ${String(day.scheduledMinutes).padStart(9)}  ${String(day.score).padStart(5)}`,
    );
  }
  if (analytics.categories.length > 0) {
    lines.push('');
    lines.push('Categories');
    for (const category of analytics.categories) {
      lines.push(
        `  ${category.label}: ${category.focusMinutes} min focus, ${category.scheduledMinutes} min scheduled`,
      );
    }
  }
  if (analytics.projects.length > 0) {
    lines.push('');
    lines.push('Projects');
    for (const project of analytics.projects) {
      const rate = project.completionRate === null ? 'n/a' : `${project.completionRate}%`;
      lines.push(
        `  ${project.name}: ${project.focusMinutes} min focus, ${project.completedInRange} completed in range, ${project.totalTasks} tasks (${rate} complete)`,
      );
    }
  }
  return lines;
}
