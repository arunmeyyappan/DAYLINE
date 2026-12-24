import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CalendarEvent, FocusSession, Task } from '../models';
import {
  addDaysToKey,
  clearTestDatabase,
  connectTestDatabase,
  dateKeyNow,
  disconnectTestDatabase,
  registerTestUser,
  type RegisteredUser,
} from './helpers';

let user: RegisteredUser;
let other: RegisteredUser;
let today: string;

/** Shorthand for a date offset from today. */
function d(offset: number): string {
  return addDaysToKey(today, offset);
}

beforeAll(async () => {
  await connectTestDatabase();
});

beforeEach(async () => {
  await clearTestDatabase();
  today = dateKeyNow('UTC');
  user = await registerTestUser({ timezone: 'UTC' });
  other = await registerTestUser({ timezone: 'UTC' });

  // 14-day range ending today: offsets 0 … -13. Previous period: -14 … -27.
  await user.agent
    .patch('/api/settings')
    .send({ dailyFocusGoalMinutes: 60 })
    .expect(200);

  const [t1, , t3, , , t6, , ,] = await Task.create([
    {
      userId: user.id,
      title: 'Finish report',
      dueDate: d(0),
      status: 'completed',
      completedAt: new Date(),
      completedOn: d(0),
      category: 'work',
      priority: 'high',
    },
    {
      userId: user.id,
      title: 'Plan tomorrow',
      dueDate: d(0),
      status: 'pending',
      category: 'work',
      priority: 'low',
    },
    {
      userId: user.id,
      title: 'Read chapter',
      dueDate: d(-1),
      status: 'completed',
      completedAt: new Date(),
      completedOn: d(-1),
      category: 'learning',
      priority: 'medium',
    },
    {
      userId: user.id,
      title: 'Buy groceries',
      dueDate: d(-1),
      status: 'pending',
      category: 'personal',
      priority: 'high',
    },
    {
      userId: user.id,
      title: 'Call bank',
      dueDate: d(-3),
      status: 'pending',
      category: 'personal',
      priority: 'low',
    },
    {
      userId: user.id,
      title: 'Ship hotfix',
      dueDate: d(-5),
      status: 'completed',
      completedAt: new Date(),
      completedOn: d(-2),
      category: 'work',
      priority: 'high',
    },
    {
      userId: user.id,
      title: 'Course module',
      dueDate: d(-10),
      status: 'completed',
      completedAt: new Date(),
      completedOn: d(-10),
      category: 'learning',
      priority: 'medium',
    },
    {
      userId: user.id,
      title: 'Old errand',
      dueDate: d(-14),
      status: 'pending',
      category: 'personal',
      priority: 'low',
    },
    {
      userId: user.id,
      title: 'Older done',
      dueDate: d(-20),
      status: 'completed',
      completedAt: new Date(),
      completedOn: d(-16),
      category: 'work',
      priority: 'medium',
    },
  ]);

  const sessionBase = {
    userId: user.id,
    plannedMinutes: 30,
    startedAt: new Date(),
    endedAt: new Date(),
  };
  await FocusSession.create([
    {
      ...sessionBase,
      type: 'focus',
      plannedMinutes: 40,
      durationMinutes: 40,
      taskId: t1._id,
      date: d(0),
      status: 'completed',
    },
    {
      ...sessionBase,
      type: 'focus',
      plannedMinutes: 30,
      durationMinutes: 30,
      taskId: null,
      date: d(0),
      status: 'completed',
    },
    {
      ...sessionBase,
      type: 'short_break',
      plannedMinutes: 5,
      durationMinutes: 5,
      taskId: t1._id,
      date: d(0),
      status: 'completed',
    },
    {
      ...sessionBase,
      type: 'focus',
      plannedMinutes: 50,
      durationMinutes: 0,
      taskId: t1._id,
      date: d(0),
      status: 'cancelled',
    },
    {
      ...sessionBase,
      type: 'focus',
      plannedMinutes: 15,
      durationMinutes: 15,
      taskId: t3._id,
      date: d(-1),
      status: 'completed',
    },
    {
      ...sessionBase,
      type: 'focus',
      plannedMinutes: 20,
      durationMinutes: 20,
      taskId: t6._id,
      date: d(-2),
      status: 'completed',
    },
    {
      ...sessionBase,
      type: 'focus',
      plannedMinutes: 20,
      durationMinutes: 20,
      taskId: null,
      date: d(-15),
      status: 'completed',
    },
  ]);

  await CalendarEvent.create([
    {
      userId: user.id,
      title: 'Deep work',
      date: d(0),
      startTime: '09:00',
      endTime: '10:30',
      category: 'work',
    },
    {
      userId: user.id,
      title: 'Study block',
      date: d(-1),
      startTime: '14:00',
      endTime: '15:00',
      category: 'learning',
    },
    {
      userId: user.id,
      title: 'Standup',
      date: d(-2),
      startTime: '08:00',
      endTime: '09:00',
      category: 'work',
    },
    {
      userId: user.id,
      title: 'Out of range',
      date: d(-14),
      startTime: '10:00',
      endTime: '11:00',
      category: 'work',
    },
  ]);
});

afterAll(async () => {
  await disconnectTestDatabase();
});

const RIGHT_COLOR = {
  work: '#8B78F6',
  learning: '#E8A34D',
  other: '#9A9AA8',
};

interface ExpectedDay {
  tasksDue?: number;
  tasksCompleted?: number;
  tasksCompletedDue?: number;
  focusMinutes?: number;
  scheduledMinutes?: number;
  score: number;
}

const EXPECTED_BY_OFFSET: Record<number, ExpectedDay> = {
  0: {
    tasksDue: 2,
    tasksCompleted: 1,
    tasksCompletedDue: 1,
    focusMinutes: 70,
    scheduledMinutes: 90,
    score: 70,
  },
  '-1': {
    tasksDue: 2,
    tasksCompleted: 1,
    tasksCompletedDue: 1,
    focusMinutes: 15,
    scheduledMinutes: 60,
    score: 40,
  },
  '-2': {
    tasksDue: 0,
    tasksCompleted: 1,
    tasksCompletedDue: 0,
    focusMinutes: 20,
    scheduledMinutes: 60,
    score: 33,
  },
  '-3': {
    tasksDue: 1,
    tasksCompleted: 0,
    tasksCompletedDue: 0,
    focusMinutes: 0,
    scheduledMinutes: 0,
    score: 0,
  },
  '-5': {
    tasksDue: 1,
    tasksCompleted: 0,
    tasksCompletedDue: 1,
    focusMinutes: 0,
    scheduledMinutes: 0,
    score: 60,
  },
  '-10': {
    tasksDue: 1,
    tasksCompleted: 1,
    tasksCompletedDue: 1,
    focusMinutes: 0,
    scheduledMinutes: 0,
    score: 60,
  },
};

describe('analytics overview from stored data', () => {
  it('computes the series, summary, categories and insights for a 14-day range', async () => {
    const from = d(-13);
    const to = d(0);
    const response = await user.agent.get(
      `/api/analytics/overview?from=${from}&to=${to}`,
    );
    expect(response.status).toBe(200);
    const data = response.body.data;

    expect(data.range).toEqual({ from, to, days: 14 });
    expect(data.previousRange).toEqual({ from: d(-27), to: d(-14) });
    expect(data.hasData).toBe(true);

    // Daily series, one entry per day in ascending order.
    expect(data.series).toHaveLength(14);
    expect(data.series[0].date).toBe(from);
    expect(data.series[13].date).toBe(to);
    for (const point of data.series) {
      const offset = Math.round(
        (Date.parse(`${point.date}T00:00:00.000Z`) -
          Date.parse(`${to}T00:00:00.000Z`)) /
          86_400_000,
      );
      const expected = EXPECTED_BY_OFFSET[offset] ?? { score: 0 };
      expect(point, `offset ${offset}`).toEqual({
        date: d(offset),
        tasksDue: expected.tasksDue ?? 0,
        tasksCompleted: expected.tasksCompleted ?? 0,
        tasksCompletedDue: expected.tasksCompletedDue ?? 0,
        focusMinutes: expected.focusMinutes ?? 0,
        scheduledMinutes: expected.scheduledMinutes ?? 0,
        score: expected.score,
      });
    }

    expect(data.summary).toEqual({
      totalTasksCompleted: 4,
      totalFocusMinutes: 105,
      totalSessions: 4,
      totalScheduledMinutes: 210,
      averageScore: 44,
      currentStreak: 3,
      bestStreak: 3,
      tasks: {
        total: 9,
        completed: 5,
        pending: 4,
        overdue: 3,
        completionRate: 56,
      },
      comparison: {
        tasksCompletedChange: 300,
        focusMinutesChange: 425,
      },
    });

    expect(data.categories).toEqual([
      {
        category: 'work',
        label: 'Work',
        color: RIGHT_COLOR.work,
        focusMinutes: 60,
        scheduledMinutes: 150,
        totalMinutes: 210,
      },
      {
        category: 'learning',
        label: 'Learning',
        color: RIGHT_COLOR.learning,
        focusMinutes: 15,
        scheduledMinutes: 60,
        totalMinutes: 75,
      },
      {
        category: 'other',
        label: 'Other',
        color: RIGHT_COLOR.other,
        focusMinutes: 30,
        scheduledMinutes: 0,
        totalMinutes: 30,
      },
    ]);

    expect(data.insights).toEqual({
      mostProductiveDay: {
        date: to,
        score: 70,
        focusMinutes: 70,
        tasksCompleted: 1,
      },
      averageDailyFocusMinutes: 8,
      taskCompletionRate: 56,
      bestFocusStreak: 3,
      mostActiveCategory: {
        category: 'work',
        label: 'Work',
        minutes: 210,
        focusMinutes: 60,
      },
      activeDays: 6,
    });
  });

  it('recomputes scores when the daily focus goal changes', async () => {
    const from = d(0);
    const to = d(0);
    // With a 60 minute goal today's score is 70 (50% tasks, 100% focus).
    const before = await user.agent.get(
      `/api/analytics/overview?from=${from}&to=${to}`,
    );
    expect(before.body.data.series[0].score).toBe(70);

    // With a 140 minute goal focus rate is 70/140 = 0.5 → 30 + 20 = 50.
    await user.agent
      .patch('/api/settings')
      .send({ dailyFocusGoalMinutes: 140 })
      .expect(200);
    const after = await user.agent.get(
      `/api/analytics/overview?from=${from}&to=${to}`,
    );
    expect(after.body.data.series[0].score).toBe(50);
    // Global totals are unaffected by the range or goal.
    expect(after.body.data.summary.tasks.total).toBe(9);
    expect(after.body.data.summary.totalFocusMinutes).toBe(70);
    expect(after.body.data.hasData).toBe(true);
  });

  it('serves matching summary, series, categories and insights endpoints', async () => {
    const from = d(-13);
    const to = d(0);
    const base = `/api/analytics`;
    const query = `from=${from}&to=${to}`;

    const overview = (await user.agent.get(`${base}/overview?${query}`)).body.data;

    const summary = await user.agent.get(`${base}/summary?${query}`);
    expect(summary.status).toBe(200);
    expect(summary.body.data).toEqual({
      range: overview.range,
      summary: overview.summary,
      hasData: true,
    });

    const series = await user.agent.get(`${base}/series?${query}`);
    expect(series.status).toBe(200);
    expect(series.body.data).toEqual({
      range: overview.range,
      series: overview.series,
    });

    const categories = await user.agent.get(`${base}/categories?${query}`);
    expect(categories.status).toBe(200);
    expect(categories.body.data).toEqual({
      range: overview.range,
      categories: overview.categories,
    });

    const insights = await user.agent.get(`${base}/insights?${query}`);
    expect(insights.status).toBe(200);
    expect(insights.body.data).toEqual({
      range: overview.range,
      insights: overview.insights,
      hasData: true,
    });
  });

  it('aggregates the weekly series from the daily data', async () => {
    const from = d(-13);
    const to = d(0);
    const daily = (
      await user.agent.get(`/api/analytics/series?from=${from}&to=${to}`)
    ).body.data.series;

    function weekStartOf(dateString: string): string {
      const date = new Date(`${dateString}T00:00:00.000Z`);
      const daysSinceMonday = (date.getUTCDay() + 6) % 7;
      date.setUTCDate(date.getUTCDate() - daysSinceMonday);
      return date.toISOString().slice(0, 10);
    }

    const expected = new Map<
      string,
      { date: string; tasksCompleted: number; focusMinutes: number; scores: number[] }
    >();
    for (const day of daily) {
      const key = weekStartOf(day.date);
      const entry =
        expected.get(key) ??
        { date: key, tasksCompleted: 0, focusMinutes: 0, scores: [] };
      entry.tasksCompleted += day.tasksCompleted;
      entry.focusMinutes += day.focusMinutes;
      if (day.tasksDue > 0 || day.tasksCompleted > 0 || day.focusMinutes > 0) {
        entry.scores.push(day.score);
      }
      expected.set(key, entry);
    }
    const expectedSeries = Array.from(expected.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((entry) => ({
        date: entry.date,
        tasksCompleted: entry.tasksCompleted,
        focusMinutes: entry.focusMinutes,
        score:
          entry.scores.length > 0
            ? Math.round(
                entry.scores.reduce((sum, value) => sum + value, 0) /
                  entry.scores.length,
              )
            : 0,
      }));

    expect(expectedSeries.length).toBeGreaterThanOrEqual(2);
    expect(
      expectedSeries.reduce((sum, entry) => sum + entry.tasksCompleted, 0),
    ).toBe(4);
    expect(
      expectedSeries.reduce((sum, entry) => sum + entry.focusMinutes, 0),
    ).toBe(105);

    const weekly = await user.agent.get(
      `/api/analytics/series?from=${from}&to=${to}&granularity=week`,
    );
    expect(weekly.status).toBe(200);
    expect(weekly.body.data.range).toEqual({ from, to, days: 14 });
    expect(weekly.body.data.series).toEqual(expectedSeries);

    const badGranularity = await user.agent.get(
      `/api/analytics/series?from=${from}&to=${to}&granularity=month`,
    );
    expect(badGranularity.status).toBe(422);
  });

  it('starts weekly buckets on Sunday when weekStartsOn is 0', async () => {
    await user.agent.patch('/api/settings').send({ weekStartsOn: 0 }).expect(200);

    const from = d(-13);
    const to = d(0);
    const daily = (
      await user.agent.get(`/api/analytics/series?from=${from}&to=${to}`)
    ).body.data.series;

    function sundayOf(dateString: string): string {
      const date = new Date(`${dateString}T00:00:00.000Z`);
      date.setUTCDate(date.getUTCDate() - date.getUTCDay());
      return date.toISOString().slice(0, 10);
    }

    const expected = new Map<string, { tasksCompleted: number; focusMinutes: number }>();
    for (const day of daily) {
      const key = sundayOf(day.date);
      const entry = expected.get(key) ?? { tasksCompleted: 0, focusMinutes: 0 };
      entry.tasksCompleted += day.tasksCompleted;
      entry.focusMinutes += day.focusMinutes;
      expected.set(key, entry);
    }
    const expectedDates = Array.from(expected.keys()).sort();
    const expectedTotals = expectedDates.map((date) => ({
      date,
      tasksCompleted: expected.get(date)!.tasksCompleted,
      focusMinutes: expected.get(date)!.focusMinutes,
    }));

    const weekly = await user.agent.get(
      `/api/analytics/series?from=${from}&to=${to}&granularity=week`,
    );
    expect(weekly.status).toBe(200);
    const series = weekly.body.data.series as Array<{
      date: string;
      tasksCompleted: number;
      focusMinutes: number;
    }>;
    expect(series.map((entry) => entry.date)).toEqual(expectedDates);
    for (const entry of series) {
      const day = new Date(`${entry.date}T00:00:00.000Z`).getUTCDay();
      expect(day).toBe(0);
    }
    expect(
      series.map((entry) => ({
        date: entry.date,
        tasksCompleted: entry.tasksCompleted,
        focusMinutes: entry.focusMinutes,
      })),
    ).toEqual(expectedTotals);
  });

  it('returns zeroed series and null insights when a user has no data', async () => {
    const from = d(-6);
    const to = d(0);
    const response = await other.agent.get(
      `/api/analytics/overview?from=${from}&to=${to}`,
    );
    expect(response.status).toBe(200);
    const data = response.body.data;

    expect(data.hasData).toBe(false);
    expect(data.range).toEqual({ from, to, days: 7 });
    expect(data.series).toHaveLength(7);
    for (const point of data.series) {
      expect(point).toMatchObject({
        tasksDue: 0,
        tasksCompleted: 0,
        tasksCompletedDue: 0,
        focusMinutes: 0,
        scheduledMinutes: 0,
        score: 0,
      });
    }
    expect(data.summary).toEqual({
      totalTasksCompleted: 0,
      totalFocusMinutes: 0,
      totalSessions: 0,
      totalScheduledMinutes: 0,
      averageScore: 0,
      currentStreak: 0,
      bestStreak: 0,
      tasks: { total: 0, completed: 0, pending: 0, overdue: 0, completionRate: null },
      comparison: { tasksCompletedChange: 0, focusMinutesChange: 0 },
    });
    expect(data.categories).toEqual([]);
    expect(data.insights).toEqual({
      mostProductiveDay: null,
      averageDailyFocusMinutes: 0,
      taskCompletionRate: null,
      bestFocusStreak: 0,
      mostActiveCategory: null,
      activeDays: 0,
    });
  });

  it('validates ranges and enforces the one-year maximum', async () => {
    const missing = await user.agent.get('/api/analytics/overview');
    expect(missing.status).toBe(422);

    const badDate = await user.agent.get(
      `/api/analytics/overview?from=2026-02-31&to=${d(0)}`,
    );
    expect(badDate.status).toBe(422);

    const reversed = await user.agent.get(
      `/api/analytics/overview?from=${d(0)}&to=${d(-3)}`,
    );
    expect(reversed.status).toBe(422);

    // 366 inclusive days are allowed; 367 are rejected.
    const leapYear = await user.agent.get(
      '/api/analytics/overview?from=2023-01-01&to=2024-01-01',
    );
    expect(leapYear.status).toBe(200);
    expect(leapYear.body.data.range.days).toBe(366);

    const tooLong = await user.agent.get(
      '/api/analytics/overview?from=2023-01-01&to=2024-01-02',
    );
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.error.code).toBe('BAD_REQUEST');

    for (const path of ['summary', 'categories', 'insights']) {
      const invalid = await user.agent.get(`/api/analytics/${path}?from=bad&to=bad`);
      expect(invalid.status).toBe(422);
    }
  });
});

describe('daily statistics snapshot', () => {
  it('recomputes and stores the snapshot for a requested day', async () => {
    const response = await user.agent.get(`/api/analytics/daily?date=${today}`);
    expect(response.status).toBe(200);
    const stats = response.body.data.statistics;
    expect(stats).toMatchObject({
      date: today,
      tasksDue: 2,
      tasksCompleted: 1,
      focusMinutes: 70,
      focusSessions: 2,
      scheduledMinutes: 90,
      productivityScore: 70,
    });
    expect(stats.id).toEqual(expect.any(String));

    const quiet = await user.agent.get(`/api/analytics/daily?date=${d(-4)}`);
    expect(quiet.status).toBe(200);
    expect(quiet.body.data.statistics).toMatchObject({
      date: d(-4),
      tasksDue: 0,
      tasksCompleted: 0,
      focusMinutes: 0,
      focusSessions: 0,
      scheduledMinutes: 0,
      productivityScore: 0,
    });

    const missing = await user.agent.get('/api/analytics/daily');
    expect(missing.status).toBe(422);
    const invalid = await user.agent.get('/api/analytics/daily?date=2026-02-31');
    expect(invalid.status).toBe(422);
  });

  it('keeps the snapshot isolated per user and updates after mutations', async () => {
    const otherDaily = await other.agent.get(`/api/analytics/daily?date=${today}`);
    expect(otherDaily.status).toBe(200);
    expect(otherDaily.body.data.statistics).toMatchObject({
      tasksDue: 0,
      focusMinutes: 0,
      tasksCompleted: 0,
      scheduledMinutes: 0,
      productivityScore: 0,
    });

    const mine = await user.agent.get(`/api/analytics/daily?date=${today}`);
    expect(mine.body.data.statistics.focusMinutes).toBe(70);

    // Complete the pending task due today via the API → snapshot reflects it.
    const pending = await user.agent.get(
      `/api/tasks?view=today&today=${today}&search=Plan%20tomorrow`,
    );
    const pendingTask = pending.body.data.items[0];
    expect(pendingTask.status).toBe('pending');
    await user.agent.post(`/api/tasks/${pendingTask.id}/complete`).expect(200);

    const updated = await user.agent.get(`/api/analytics/daily?date=${today}`);
    expect(updated.body.data.statistics).toMatchObject({
      tasksDue: 2,
      tasksCompleted: 2,
      focusMinutes: 70,
      focusSessions: 2,
      scheduledMinutes: 90,
      productivityScore: 100,
    });
  });
});
