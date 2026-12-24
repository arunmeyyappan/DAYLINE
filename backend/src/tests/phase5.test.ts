import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { FocusSession } from '../models';
import {
  addDaysToKey,
  app,
  clearTestDatabase,
  connectTestDatabase,
  dateKeyNow,
  disconnectTestDatabase,
  registerTestUser,
  type RegisteredUser,
} from './helpers';

let user: RegisteredUser;
let today: string;
let yesterday: string;
let weekStart: string;

beforeAll(async () => {
  await connectTestDatabase();
});

beforeEach(async () => {
  await clearTestDatabase();
  today = dateKeyNow('UTC');
  yesterday = addDaysToKey(today, -1);
  weekStart = addDaysToKey(today, -6);
  user = await registerTestUser({ timezone: 'UTC' });
});

afterAll(async () => {
  await disconnectTestDatabase();
});

async function seedActivity() {
  const projectRes = await user.agent
    .post('/api/projects')
    .send({ name: 'Launch', color: '#8B78F6' });
  expect(projectRes.status).toBe(201);
  const projectId = projectRes.body.data.project.id as string;

  const taskRes = await user.agent.post('/api/tasks').send({
    title: 'Ship analytics',
    projectId,
    dueDate: today,
    estimateMinutes: 60,
  });
  expect(taskRes.status).toBe(201);
  const taskId = taskRes.body.data.task.id as string;

  const started = await user.agent.post('/api/focus/sessions').send({
    type: 'focus',
    plannedMinutes: 30,
    taskId,
  });
  expect(started.status).toBe(201);
  const sessionId = started.body.data.active.session.id as string;
  await FocusSession.updateOne(
    { _id: sessionId },
    { $set: { startedAt: new Date(Date.now() - 30 * 60_000) } },
  );
  const completed = await user.agent.post(`/api/focus/sessions/${sessionId}/complete`);
  expect(completed.status).toBe(200);

  const done = await user.agent.post(`/api/tasks/${taskId}/complete`);
  expect(done.status).toBe(200);

  return { projectId, taskId };
}

describe('Phase 5 settings', () => {
  it('persists accent colour, accessibility preferences, timezone sync and widget sizes', async () => {
    const updated = await user.agent.patch('/api/settings').send({
      accentColor: 'emerald',
      accessibility: {
        reducedMotion: true,
        highContrast: true,
        fontScale: 'lg',
      },
      timezoneAutoSync: false,
      dashboardWidgets: [
        { id: 'summary', visible: true, order: 0, size: 'full' },
        { id: 'miniCalendar', visible: true, order: 1, size: 'large' },
        { id: 'goals', visible: false, order: 2 },
      ],
    });
    expect(updated.status).toBe(200);
    const settings = updated.body.data.settings;
    expect(settings).toMatchObject({
      accentColor: 'emerald',
      accessibility: {
        reducedMotion: true,
        highContrast: true,
        fontScale: 'lg',
      },
      timezoneAutoSync: false,
    });
    expect(settings.dashboardWidgets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'summary', size: 'full' }),
        expect.objectContaining({ id: 'miniCalendar', size: 'large' }),
        expect.objectContaining({ id: 'goals', size: 'medium' }),
      ]),
    );

    const fetched = await user.agent.get('/api/settings');
    expect(fetched.status).toBe(200);
    expect(fetched.body.data.settings.accentColor).toBe('emerald');

    const invalid = await user.agent
      .patch('/api/settings')
      .send({ accentColor: 'neon' });
    expect(invalid.status).toBe(422);

    const invalidScale = await user.agent
      .patch('/api/settings')
      .send({ accessibility: { fontScale: 'xl' } });
    expect(invalidScale.status).toBe(422);
  });
});

describe('Phase 5 analytics', () => {
  it('returns heatmap, goal trends, per-project stats and custom comparisons', async () => {
    await seedActivity();

    const heatmap = await user.agent.get(
      `/api/analytics/heatmap?from=${weekStart}&to=${today}`,
    );
    expect(heatmap.status).toBe(200);
    expect(heatmap.body.data.range.days).toBe(7);
    expect(heatmap.body.data.days).toHaveLength(7);
    const heatToday = heatmap.body.data.days.find(
      (day: any) => day.date === today,
    );
    expect(heatToday).toMatchObject({
      focusMinutes: 30,
      tasksCompleted: 1,
      level: 1,
    });
    expect(heatToday.focusPercent).toBe(25);

    const goals = await user.agent.get(
      `/api/analytics/goals?from=${weekStart}&to=${today}`,
    );
    expect(goals.status).toBe(200);
    expect(goals.body.data).toMatchObject({
      dailyGoalMinutes: 120,
      weeklyGoalMinutes: 600,
      summary: { totalFocusMinutes: 30, daysMet: 0, weeksMet: 0 },
    });
    expect(goals.body.data.weeks.length).toBeGreaterThanOrEqual(1);

    const projects = await user.agent.get(
      `/api/analytics/projects?from=${weekStart}&to=${today}`,
    );
    expect(projects.status).toBe(200);
    expect(projects.body.data.projects).toEqual([
      expect.objectContaining({
        name: 'Launch',
        focusMinutes: 30,
        completedInRange: 1,
        totalTasks: 1,
        completedTasks: 1,
        completionRate: 100,
      }),
    ]);

    const compared = await user.agent.get(
      `/api/analytics/compare?from=${today}&to=${today}&compareFrom=${yesterday}&compareTo=${yesterday}`,
    );
    expect(compared.status).toBe(200);
    expect(compared.body.data.current.summary).toMatchObject({
      totalTasksCompleted: 1,
      totalFocusMinutes: 30,
    });
    expect(compared.body.data.comparison.summary).toMatchObject({
      totalTasksCompleted: 0,
      totalFocusMinutes: 0,
    });
    expect(compared.body.data.deltas.tasksCompleted).toBeNull();
    expect(compared.body.data.metrics).toHaveLength(5);

    const badCompare = await user.agent.get(
      `/api/analytics/compare?from=${today}&to=${yesterday}&compareFrom=${today}&compareTo=${today}`,
    );
    expect(badCompare.status).toBe(422);
  });

  it('exports analytics as CSV and PDF', async () => {
    await seedActivity();

    const csv = await user.agent.get(
      `/api/analytics/export?from=${weekStart}&to=${today}&format=csv`,
    );
    expect(csv.status).toBe(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.headers['content-disposition']).toContain('dayline-analytics-');
    expect(csv.text).toContain('Tasks completed,1');
    expect(csv.text).toContain('Daily series');
    expect(csv.text).toContain('Launch');
    expect(csv.text).toContain(today);

    const pdf = await user.agent
      .get(`/api/analytics/export?from=${weekStart}&to=${today}&format=pdf`)
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => callback(null, Buffer.concat(chunks)));
      });
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
    expect(pdf.headers['content-disposition']).toContain('.pdf');
    const body = pdf.body as Buffer;
    expect(body.subarray(0, 8).toString('latin1')).toBe('%PDF-1.4');
    const text = body.toString('latin1');
    expect(text).toContain('DAYLINE Analytics Report');
    expect(text).toContain('Launch');
    expect(text).toContain('%%EOF');

    const invalidFormat = await user.agent.get(
      `/api/analytics/export?from=${weekStart}&to=${today}&format=xlsx`,
    );
    expect(invalidFormat.status).toBe(422);
  });
});

describe('Phase 5 full data export', () => {
  it('exports all user data scoped to the authenticated account', async () => {
    const { taskId } = await seedActivity();
    await user.agent.post('/api/notes').send({
      title: 'Export note',
      content: 'Remember this.',
    });
    await user.agent.post('/api/events').send({
      title: 'Export event',
      date: today,
      startTime: '10:00',
      endTime: '11:00',
    });
    await user.agent.post('/api/habits').send({ name: 'Read 10 pages' });

    const res = await user.agent.get('/api/export/full');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/json');
    expect(res.headers['content-disposition']).toContain('dayline-data-export.json');
    expect(res.body).toMatchObject({
      format: 'dayline-export',
      version: 1,
      account: { email: user.email },
      counts: {
        tasks: 1,
        projects: 1,
        events: 1,
        focusSessions: 1,
        notes: 1,
        habits: 1,
      },
    });
    expect(res.body.tasks[0]).toMatchObject({ id: taskId, title: 'Ship analytics' });
    expect(res.body.settings.accentColor).toBe('indigo');
    expect(res.body.tasks[0].userId).toBeUndefined();
    expect(res.body.account.passwordHash).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');

    const other = await registerTestUser({ timezone: 'UTC' });
    const otherExport = await other.agent.get('/api/export/full');
    expect(otherExport.status).toBe(200);
    expect(otherExport.body.tasks).toHaveLength(0);
    expect(otherExport.body.projects).toHaveLength(0);

    const anonymous = await request(app).get('/api/export/full');
    expect(anonymous.status).toBe(401);
  });
});
