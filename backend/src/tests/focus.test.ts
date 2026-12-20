import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { FocusSession } from '../models';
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
let today: string;
let yesterday: string;

const MINUTE = 60_000;

beforeAll(async () => {
  await connectTestDatabase();
});

beforeEach(async () => {
  await clearTestDatabase();
  today = dateKeyNow('UTC');
  yesterday = addDaysToKey(today, -1);
  user = await registerTestUser({ timezone: 'UTC' });
});

afterAll(async () => {
  await disconnectTestDatabase();
});

async function startSession(
  payload: Record<string, unknown>,
  target: RegisteredUser = user,
) {
  return target.agent.post('/api/focus/sessions').send(payload);
}

async function startOk(
  payload: Record<string, unknown>,
  target: RegisteredUser = user,
) {
  const response = await startSession(payload, target);
  if (response.status !== 201) {
    throw new Error(`Focus start failed: ${JSON.stringify(response.body)}`);
  }
  return response.body.data.active;
}

async function backdateRunning(sessionId: string, elapsedMs: number) {
  await FocusSession.updateOne(
    { _id: sessionId },
    { $set: { startedAt: new Date(Date.now() - elapsedMs) } },
  );
}

async function completeOk(sessionId: string, target: RegisteredUser = user) {
  const response = await target.agent.post(
    `/api/focus/sessions/${sessionId}/complete`,
  );
  if (response.status !== 200) {
    throw new Error(`Focus complete failed: ${JSON.stringify(response.body)}`);
  }
  return response.body.data;
}

/** Runs a focus session to completion with an exact focused duration. */
async function runCompletedFocus(
  minutes: number,
  overrides: Record<string, unknown> = {},
  target: RegisteredUser = user,
) {
  const active = await startOk(
    { type: 'focus', plannedMinutes: minutes, ...overrides },
    target,
  );
  await backdateRunning(active.session.id, minutes * MINUTE);
  return completeOk(active.session.id, target);
}

async function insertCompletedSession(
  target: RegisteredUser,
  overrides: Record<string, unknown> = {},
) {
  const startedAt = new Date(Date.now() - 30 * MINUTE);
  return FocusSession.create({
    userId: target.id,
    type: 'focus',
    plannedMinutes: 30,
    startedAt,
    endedAt: new Date(),
    status: 'completed',
    durationMinutes: 30,
    date: today,
    ...overrides,
  });
}

describe('focus session start', () => {
  it('validates the start payload', async () => {
    const missing = await startSession({});
    expect(missing.status).toBe(422);
    const paths = missing.body.error.details.map((entry: { path: string }) => entry.path);
    expect(paths).toEqual(expect.arrayContaining(['type', 'plannedMinutes']));

    const badType = await startSession({ type: 'nap', plannedMinutes: 25 });
    expect(badType.status).toBe(422);

    for (const plannedMinutes of [0, -5, 181, 12.5]) {
      const invalid = await startSession({ type: 'focus', plannedMinutes });
      expect(invalid.status).toBe(422);
    }

    const unknownTask = await startSession({
      type: 'focus',
      plannedMinutes: 25,
      taskId: '64b7f0a1a1a1a1a1a1a1a1a1',
    });
    expect(unknownTask.status).toBe(400);
    expect(unknownTask.body.error.code).toBe('BAD_REQUEST');

    const badTaskId = await startSession({
      type: 'focus',
      plannedMinutes: 25,
      taskId: 'not-an-id',
    });
    expect(badTaskId.status).toBe(422);
  });

  it('starts a session, returns absolute timing and recovers it as active', async () => {
    const before = Date.now();
    const active = await startOk({
      type: 'focus',
      plannedMinutes: 25,
      taskId: null,
    });
    const after = Date.now();

    expect(active.session).toMatchObject({
      userId: user.id,
      type: 'focus',
      plannedMinutes: 25,
      status: 'running',
      taskId: null,
      pausedAt: null,
      totalPausedMs: 0,
      durationMinutes: 0,
      date: today,
    });
    expect(active.session.id).toEqual(expect.any(String));
    expect(active.remainingSeconds).toBeGreaterThanOrEqual(1499);
    expect(active.remainingSeconds).toBeLessThanOrEqual(1500);

    const endsAt = new Date(active.endsAt).getTime();
    expect(endsAt).toBeGreaterThanOrEqual(before + 25 * MINUTE - 1000);
    expect(endsAt).toBeLessThanOrEqual(after + 25 * MINUTE + 1000);
    expect(Number.isNaN(new Date(active.serverNow).getTime())).toBe(false);

    const recovered = await user.agent.get('/api/focus/active');
    expect(recovered.status).toBe(200);
    expect(recovered.body.data.active.session.id).toBe(active.session.id);
    expect(recovered.body.data.active.remainingSeconds).toBeGreaterThanOrEqual(1498);
    expect(recovered.body.data.active.endsAt).toBe(active.endsAt);

    expect(await FocusSession.countDocuments({ userId: user.id })).toBe(1);

    // A different user cannot see this session as active.
    const other = await registerTestUser({ timezone: 'UTC' });
    const otherActive = await other.agent.get('/api/focus/active');
    expect(otherActive.body.data.active).toBeNull();
  });

  it('rejects a duplicate start with 409 and the existing active session payload', async () => {
    const first = await startOk({ type: 'focus', plannedMinutes: 25 });

    const duplicate = await startSession({ type: 'short_break', plannedMinutes: 5 });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.success).toBe(false);
    expect(duplicate.body.error.code).toBe('CONFLICT');
    expect(duplicate.body.error.details.session.id).toBe(first.session.id);
    expect(duplicate.body.error.details.session.type).toBe('focus');
    expect(duplicate.body.error.details.remainingSeconds).toEqual(expect.any(Number));
    expect(duplicate.body.error.details.endsAt).toBe(first.endsAt);

    expect(await FocusSession.countDocuments({ userId: user.id })).toBe(1);
  });
});

describe('focus pause and resume', () => {
  it('pauses idempotently, accumulates paused time on resume and shifts the end time', async () => {
    const active = await startOk({ type: 'focus', plannedMinutes: 25 });
    const sessionId = active.session.id;

    const paused = await user.agent.patch(`/api/focus/sessions/${sessionId}/pause`);
    expect(paused.status).toBe(200);
    expect(paused.body.data.active.session.status).toBe('paused');
    expect(paused.body.data.active.endsAt).toBeNull();
    expect(paused.body.data.active.session.pausedAt).toEqual(expect.any(String));
    expect(paused.body.data.active.remainingSeconds).toBeGreaterThanOrEqual(1498);
    expect(paused.body.data.active.remainingSeconds).toBeLessThanOrEqual(1500);

    const pausedAgain = await user.agent.patch(`/api/focus/sessions/${sessionId}/pause`);
    expect(pausedAgain.status).toBe(200);
    expect(pausedAgain.body.data.active.session.status).toBe('paused');
    expect(pausedAgain.body.data.active.session.pausedAt).toBe(
      paused.body.data.active.session.pausedAt,
    );

    // Simulate a two-minute pause that began right after the session started:
    // shift both timestamps back together so the focus time so far is unchanged.
    const now = Date.now();
    await FocusSession.updateOne(
      { _id: sessionId },
      {
        $set: {
          startedAt: new Date(
            new Date(active.session.startedAt).getTime() - 2 * MINUTE,
          ),
          pausedAt: new Date(now - 2 * MINUTE),
        },
      },
    );

    const resumed = await user.agent.patch(`/api/focus/sessions/${sessionId}/resume`);
    expect(resumed.status).toBe(200);
    const resumedActive = resumed.body.data.active;
    expect(resumedActive.session.status).toBe('running');
    expect(resumedActive.session.pausedAt).toBeNull();
    expect(resumedActive.session.totalPausedMs).toBeGreaterThanOrEqual(119_000);
    expect(resumedActive.session.totalPausedMs).toBeLessThanOrEqual(125_000);
    expect(resumedActive.endsAt).toEqual(expect.any(String));
    // Pausing does not consume focus time.
    expect(resumedActive.remainingSeconds).toBeGreaterThanOrEqual(1490);
    expect(resumedActive.remainingSeconds).toBeLessThanOrEqual(1500);

    const shiftedEndsAt = new Date(resumedActive.endsAt).getTime();
    const expectedEndsAt =
      new Date(active.session.startedAt).getTime() + 25 * MINUTE;
    expect(Math.abs(shiftedEndsAt - expectedEndsAt)).toBeLessThan(1500);

    const resumedAgain = await user.agent.patch(`/api/focus/sessions/${sessionId}/resume`);
    expect(resumedAgain.status).toBe(200);
    expect(resumedAgain.body.data.active.session.totalPausedMs).toBe(
      resumedActive.session.totalPausedMs,
    );

    const recovered = await user.agent.get('/api/focus/active');
    expect(recovered.body.data.active.session.status).toBe('running');
  });

  it('rejects pause and resume for missing, foreign or finished sessions', async () => {
    const active = await startOk({ type: 'focus', plannedMinutes: 5 });
    const sessionId = active.session.id;
    const other = await registerTestUser({ timezone: 'UTC' });

    const missing = await user.agent.patch(
      '/api/focus/sessions/64b7f0a1a1a1a1a1a1a1a1a1/pause',
    );
    expect(missing.status).toBe(404);

    const foreignPause = await other.agent.patch(`/api/focus/sessions/${sessionId}/pause`);
    expect(foreignPause.status).toBe(404);

    const foreignResume = await other.agent.patch(`/api/focus/sessions/${sessionId}/resume`);
    expect(foreignResume.status).toBe(404);

    const invalidId = await user.agent.patch('/api/focus/sessions/nope/pause');
    expect(invalidId.status).toBe(422);

    // Cannot resume a running session through pause semantics? It is idempotent.
    const resumeRunning = await user.agent.patch(`/api/focus/sessions/${sessionId}/resume`);
    expect(resumeRunning.status).toBe(200);
    expect(resumeRunning.body.data.active.session.status).toBe('running');

    await backdateRunning(sessionId, 6 * MINUTE);
    await completeOk(sessionId);

    const pauseCompleted = await user.agent.patch(`/api/focus/sessions/${sessionId}/pause`);
    expect(pauseCompleted.status).toBe(409);

    const resumeCompleted = await user.agent.patch(`/api/focus/sessions/${sessionId}/resume`);
    expect(resumeCompleted.status).toBe(409);
  });
});

describe('focus completion and cancellation', () => {
  it('completes a session once with a clamped duration and is idempotent on retries', async () => {
    const active = await startOk({ type: 'focus', plannedMinutes: 25 });
    const sessionId = active.session.id;
    await backdateRunning(sessionId, 26 * MINUTE);

    const completed = await completeOk(sessionId);
    expect(completed.alreadyCompleted).toBe(false);
    expect(completed.session).toMatchObject({
      id: sessionId,
      status: 'completed',
      plannedMinutes: 25,
      durationMinutes: 25,
    });
    expect(completed.session.endedAt).toEqual(expect.any(String));
    expect(completed.session.pausedAt).toBeNull();

    const retry = await completeOk(sessionId);
    expect(retry.alreadyCompleted).toBe(true);
    expect(retry.session.endedAt).toBe(completed.session.endedAt);
    expect(retry.session.durationMinutes).toBe(25);

    const activeAfter = await user.agent.get('/api/focus/active');
    expect(activeAfter.body.data.active).toBeNull();

    const stats = await user.agent.get(`/api/focus/stats?today=${today}`);
    expect(stats.body.data.todayMinutes).toBe(25);
    expect(stats.body.data.todaySessions).toBe(1);

    const cancelCompleted = await user.agent.post(
      `/api/focus/sessions/${sessionId}/cancel`,
    );
    expect(cancelCompleted.status).toBe(409);
    expect(cancelCompleted.body.error.code).toBe('CONFLICT');

    // A fresh session can now be started.
    const next = await startOk({ type: 'short_break', plannedMinutes: 5 });
    expect(next.session.id).not.toBe(sessionId);
  });

  it('excludes paused time when a paused session is completed', async () => {
    const active = await startOk({ type: 'focus', plannedMinutes: 30 });
    const sessionId = active.session.id;

    const paused = await user.agent.patch(`/api/focus/sessions/${sessionId}/pause`);
    expect(paused.status).toBe(200);

    // Focused for 10 minutes, then paused for 5 minutes.
    const now = Date.now();
    await FocusSession.updateOne(
      { _id: sessionId },
      {
        $set: {
          startedAt: new Date(now - 15 * MINUTE),
          pausedAt: new Date(now - 5 * MINUTE),
        },
      },
    );

    const completed = await completeOk(sessionId);
    expect(completed.alreadyCompleted).toBe(false);
    expect(completed.session.status).toBe('completed');
    expect(completed.session.durationMinutes).toBe(10);
    expect(completed.session.pausedAt).toBeNull();

    const stats = await user.agent.get(`/api/focus/stats?today=${today}`);
    expect(stats.body.data.todayMinutes).toBe(10);
    expect(stats.body.data.todaySessions).toBe(1);

    // Repeating completion does not double-count.
    const retry = await completeOk(sessionId);
    expect(retry.alreadyCompleted).toBe(true);
    const statsAgain = await user.agent.get(`/api/focus/stats?today=${today}`);
    expect(statsAgain.body.data.todayMinutes).toBe(10);
    expect(statsAgain.body.data.todaySessions).toBe(1);
  });

  it('cancels sessions idempotently, excludes them from stats and allows a new start', async () => {
    const active = await startOk({ type: 'focus', plannedMinutes: 20 });
    const sessionId = active.session.id;
    await backdateRunning(sessionId, 5 * MINUTE);

    const cancelled = await user.agent.post(`/api/focus/sessions/${sessionId}/cancel`);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.session).toMatchObject({
      id: sessionId,
      status: 'cancelled',
      durationMinutes: 0,
    });
    expect(cancelled.body.data.session.endedAt).toEqual(expect.any(String));

    const cancelAgain = await user.agent.post(`/api/focus/sessions/${sessionId}/cancel`);
    expect(cancelAgain.status).toBe(200);
    expect(cancelAgain.body.data.session.status).toBe('cancelled');

    const completeCancelled = await user.agent.post(
      `/api/focus/sessions/${sessionId}/complete`,
    );
    expect(completeCancelled.status).toBe(409);

    const pauseCancelled = await user.agent.patch(`/api/focus/sessions/${sessionId}/pause`);
    expect(pauseCancelled.status).toBe(409);

    const activeAfter = await user.agent.get('/api/focus/active');
    expect(activeAfter.body.data.active).toBeNull();

    const stats = await user.agent.get(`/api/focus/stats?today=${today}`);
    expect(stats.body.data.todayMinutes).toBe(0);
    expect(stats.body.data.todaySessions).toBe(0);

    const next = await startOk({ type: 'focus', plannedMinutes: 15 });
    expect(next.session.id).not.toBe(sessionId);

    const other = await registerTestUser({ timezone: 'UTC' });
    const foreignCancel = await other.agent.post(
      `/api/focus/sessions/${next.session.id}/cancel`,
    );
    expect(foreignCancel.status).toBe(404);
    const foreignComplete = await other.agent.post(
      `/api/focus/sessions/${next.session.id}/complete`,
    );
    expect(foreignComplete.status).toBe(404);
    const missingComplete = await user.agent.post(
      '/api/focus/sessions/64b7f0a1a1a1a1a1a1a1a1a1/complete',
    );
    expect(missingComplete.status).toBe(404);
  });
});

describe('expired session recovery', () => {
  it('auto-completes an expired running session on active/stats reads exactly once', async () => {
    const active = await startOk({ type: 'focus', plannedMinutes: 25 });
    const sessionId = active.session.id;
    await backdateRunning(sessionId, 26 * MINUTE);

    const recovered = await user.agent.get('/api/focus/active');
    expect(recovered.status).toBe(200);
    expect(recovered.body.data.active).toBeNull();

    const stored = await FocusSession.findById(sessionId);
    expect(stored?.status).toBe('completed');
    expect(stored?.durationMinutes).toBe(25);
    const intendedEnd =
      (stored?.startedAt as Date).getTime() + 25 * MINUTE;
    expect(Math.abs((stored?.endedAt as Date).getTime() - intendedEnd)).toBeLessThan(1500);

    const stats = await user.agent.get(`/api/focus/stats?today=${today}`);
    expect(stats.status).toBe(200);
    expect(stats.body.data).toMatchObject({
      today,
      todayMinutes: 25,
      todaySessions: 1,
      weekMinutes: 25,
      weekSessions: 1,
      goalMinutes: 120,
      goalPercent: 21,
    });
    expect(stats.body.data.weekStart <= today).toBe(true);
    expect(stats.body.data.currentStreak).toBe(1);
    expect(stats.body.data.bestStreak).toBe(1);

    // A second read must not duplicate or alter anything.
    const again = await user.agent.get('/api/focus/stats?today=' + today);
    expect(again.body.data.todayMinutes).toBe(25);
    expect(again.body.data.todaySessions).toBe(1);
    expect(await FocusSession.countDocuments({ userId: user.id })).toBe(1);

    // The user can immediately start a new session.
    const next = await startOk({ type: 'focus', plannedMinutes: 25 });
    expect(next.session.id).not.toBe(sessionId);

    const badToday = await user.agent.get('/api/focus/stats');
    expect(badToday.status).toBe(422);
    const badDate = await user.agent.get('/api/focus/stats?today=2026-02-31');
    expect(badDate.status).toBe(422);
  });

  it('does not complete sessions early or paused sessions', async () => {
    const running = await startOk({ type: 'focus', plannedMinutes: 25 });
    await backdateRunning(running.session.id, 5 * MINUTE);
    const stillRunning = await user.agent.get('/api/focus/active');
    expect(stillRunning.body.data.active.session.id).toBe(running.session.id);
    await user.agent.post(`/api/focus/sessions/${running.session.id}/cancel`);

    const paused = await startOk({ type: 'focus', plannedMinutes: 25 });
    await user.agent.patch(`/api/focus/sessions/${paused.session.id}/pause`);
    await FocusSession.updateOne(
      { _id: paused.session.id },
      { $set: { startedAt: new Date(Date.now() - 60 * MINUTE) } },
    );

    const recovered = await user.agent.get('/api/focus/active');
    expect(recovered.body.data.active.session.id).toBe(paused.session.id);
    expect(recovered.body.data.active.session.status).toBe('paused');
    expect(recovered.body.data.active.session.pausedAt).toEqual(expect.any(String));
  });
});

describe('focus goal notifications', () => {
  it('creates one goal notification when daily focus minutes reach the goal', async () => {
    const settings = await user.agent
      .patch('/api/settings')
      .send({ dailyFocusGoalMinutes: 30 });
    expect(settings.status).toBe(200);
    expect(settings.body.data.settings.dailyFocusGoalMinutes).toBe(30);

    await runCompletedFocus(20);
    const before = await user.agent.get('/api/notifications');
    expect(
      before.body.data.items.filter((item: any) => item.type === 'focus'),
    ).toHaveLength(0);

    const second = await runCompletedFocus(15);
    expect(second.session.durationMinutes).toBe(15);

    const after = await user.agent.get('/api/notifications');
    const goalNotifications = after.body.data.items.filter(
      (item: any) => item.type === 'focus',
    );
    expect(goalNotifications).toHaveLength(1);
    expect(goalNotifications[0]).toMatchObject({
      title: 'Daily focus goal reached',
      link: `/focus?goal=${today}`,
      read: false,
    });
    expect(goalNotifications[0].body).toContain('35 minutes');
    expect(after.body.data.unreadCount).toBe(2);

    // Further focus sessions do not create duplicate goal notifications.
    await runCompletedFocus(10);
    const later = await user.agent.get('/api/notifications');
    expect(
      later.body.data.items.filter((item: any) => item.type === 'focus'),
    ).toHaveLength(1);
    expect(
      later.body.data.items.filter((item: any) => item.type === 'focus')[0].link,
    ).toBe(`/focus?goal=${today}`);
  });

  it('ignores breaks and cancelled sessions when checking the goal', async () => {
    await user.agent
      .patch('/api/settings')
      .send({ dailyFocusGoalMinutes: 15 })
      .expect(200);

    // A completed break has minutes but is not a focus session.
    const breakSession = await startOk({ type: 'short_break', plannedMinutes: 15 });
    await backdateRunning(breakSession.session.id, 15 * MINUTE);
    const completedBreak = await completeOk(breakSession.session.id);
    expect(completedBreak.session.durationMinutes).toBe(15);

    // A cancelled focus session never counts.
    const cancelled = await startOk({ type: 'focus', plannedMinutes: 25 });
    await backdateRunning(cancelled.session.id, 25 * MINUTE);
    const cancelRes = await user.agent.post(
      `/api/focus/sessions/${cancelled.session.id}/cancel`,
    );
    expect(cancelRes.status).toBe(200);

    // A long break is also not focus.
    const longBreak = await startOk({ type: 'long_break', plannedMinutes: 30 });
    await backdateRunning(longBreak.session.id, 30 * MINUTE);
    await completeOk(longBreak.session.id);

    const notifications = await user.agent.get('/api/notifications');
    expect(
      notifications.body.data.items.filter((item: any) => item.type === 'focus'),
    ).toHaveLength(0);

    const stats = await user.agent.get(`/api/focus/stats?today=${today}`);
    expect(stats.body.data.todayMinutes).toBe(0);
    expect(stats.body.data.todaySessions).toBe(0);
  });
});

describe('focus history listing', () => {
  it('lists, filters, paginates and populates attached tasks', async () => {
    const taskResponse = await user.agent
      .post('/api/tasks')
      .send({ title: 'Deep work essay', category: 'learning' });
    expect(taskResponse.status).toBe(201);
    const task = taskResponse.body.data.task;

    const active = await startOk({
      type: 'focus',
      plannedMinutes: 15,
      taskId: task.id,
    });
    expect(active.session.taskId).toBe(task.id);
    await backdateRunning(active.session.id, 15 * MINUTE);
    await completeOk(active.session.id);

    const breakActive = await startOk({
      type: 'short_break',
      plannedMinutes: 5,
      taskId: null,
    });
    const cancelledBreak = await user.agent.post(
      `/api/focus/sessions/${breakActive.session.id}/cancel`,
    );
    expect(cancelledBreak.status).toBe(200);

    const inserted = await insertCompletedSession(user, {
      plannedMinutes: 30,
      durationMinutes: 30,
      date: yesterday,
      startedAt: new Date(Date.now() - 24 * 60 * MINUTE - 30 * MINUTE),
      endedAt: new Date(Date.now() - 24 * 60 * MINUTE),
    });

    const all = await user.agent.get('/api/focus/sessions');
    expect(all.status).toBe(200);
    expect(all.body.data.pagination).toEqual({
      page: 1,
      limit: 30,
      total: 3,
      pages: 1,
    });
    const items = all.body.data.items;
    // Sorted newest first.
    expect(items.map((item: any) => item.id)).toEqual([
      breakActive.session.id,
      active.session.id,
      String(inserted._id),
    ]);

    const withTask = items.find((item: any) => item.id === active.session.id);
    expect(withTask.taskId).toMatchObject({
      id: task.id,
      title: 'Deep work essay',
      category: 'learning',
    });
    expect(withTask.status).toBe('completed');
    expect(withTask.durationMinutes).toBe(15);

    const breakItem = items.find((item: any) => item.id === breakActive.session.id);
    expect(breakItem).toMatchObject({
      type: 'short_break',
      status: 'cancelled',
      taskId: null,
    });

    const completedOnly = await user.agent.get(
      '/api/focus/sessions?status=completed',
    );
    expect(completedOnly.status).toBe(200);
    expect(completedOnly.body.data.items.map((item: any) => item.id)).toEqual([
      active.session.id,
      String(inserted._id),
    ]);
    expect(completedOnly.body.data.pagination.total).toBe(2);

    const focusOnly = await user.agent.get('/api/focus/sessions?type=focus');
    expect(focusOnly.body.data.items.map((item: any) => item.id)).toEqual([
      active.session.id,
      String(inserted._id),
    ]);

    const breaksOnly = await user.agent.get('/api/focus/sessions?type=short_break');
    expect(breaksOnly.body.data.items.map((item: any) => item.id)).toEqual([
      breakActive.session.id,
    ]);

    const cancelledOnly = await user.agent.get('/api/focus/sessions?status=cancelled');
    expect(cancelledOnly.body.data.items.map((item: any) => item.id)).toEqual([
      breakActive.session.id,
    ]);

    const todayOnly = await user.agent.get(
      `/api/focus/sessions?from=${today}&to=${today}`,
    );
    expect(todayOnly.body.data.items).toHaveLength(2);
    expect(todayOnly.body.data.pagination.total).toBe(2);

    const yesterdayOnly = await user.agent.get(
      `/api/focus/sessions?from=${yesterday}&to=${yesterday}`,
    );
    expect(yesterdayOnly.body.data.items.map((item: any) => item.id)).toEqual([
      String(inserted._id),
    ]);

    const combined = await user.agent.get(
      `/api/focus/sessions?type=focus&status=completed&from=${yesterday}&to=${yesterday}`,
    );
    expect(combined.body.data.items.map((item: any) => item.id)).toEqual([
      String(inserted._id),
    ]);

    const page1 = await user.agent.get('/api/focus/sessions?limit=1&page=1');
    const page2 = await user.agent.get('/api/focus/sessions?limit=1&page=2');
    const page3 = await user.agent.get('/api/focus/sessions?limit=1&page=3');
    expect(page1.body.data.items).toHaveLength(1);
    expect(page2.body.data.items[0].id).toBe(active.session.id);
    expect(page3.body.data.items[0].id).toBe(String(inserted._id));
    expect(page1.body.data.pagination).toEqual({
      page: 1,
      limit: 1,
      total: 3,
      pages: 3,
    });

    const badStatus = await user.agent.get('/api/focus/sessions?status=active');
    expect(badStatus.status).toBe(422);
    const badType = await user.agent.get('/api/focus/sessions?type=powernap');
    expect(badType.status).toBe(422);
  });

  it('prevents starting a session against another user’s task and isolates history', async () => {
    const other = await registerTestUser({ timezone: 'UTC' });
    const foreignTask = await other.agent
      .post('/api/tasks')
      .send({ title: 'Not yours' });
    expect(foreignTask.status).toBe(201);

    const rejected = await startSession({
      type: 'focus',
      plannedMinutes: 10,
      taskId: foreignTask.body.data.task.id,
    });
    expect(rejected.status).toBe(400);
    expect(await FocusSession.countDocuments()).toBe(0);

    const active = await startOk({ type: 'focus', plannedMinutes: 10 });
    await backdateRunning(active.session.id, 10 * MINUTE);
    await completeOk(active.session.id);

    const otherList = await other.agent.get('/api/focus/sessions');
    expect(otherList.body.data.items).toHaveLength(0);
    expect(otherList.body.data.pagination.total).toBe(0);

    const otherStats = await other.agent.get(`/api/focus/stats?today=${today}`);
    expect(otherStats.body.data.todayMinutes).toBe(0);
    expect(otherStats.body.data.todaySessions).toBe(0);
    expect(otherStats.body.data.currentStreak).toBe(0);

    const mine = await user.agent.get('/api/focus/sessions');
    expect(mine.body.data.items).toHaveLength(1);
  });
});

describe('focus statistics and streaks', () => {
  it('counts only completed focus sessions and computes streaks over distinct dates', async () => {
    // Current run: today, yesterday, two days ago.
    await insertCompletedSession(user, { durationMinutes: 20, plannedMinutes: 20 });
    await insertCompletedSession(user, { date: yesterday, durationMinutes: 25, plannedMinutes: 25 });
    await insertCompletedSession(user, {
      date: addDaysToKey(today, -2),
      durationMinutes: 30,
      plannedMinutes: 30,
    });
    // Older best run of four days with a gap before the current run.
    for (const offset of [5, 6, 7, 8]) {
      await insertCompletedSession(user, {
        date: addDaysToKey(today, -offset),
        durationMinutes: 10,
        plannedMinutes: 10,
      });
    }
    // Noise that must be ignored.
    await insertCompletedSession(user, {
      type: 'short_break',
      durationMinutes: 15,
      plannedMinutes: 15,
    });
    await insertCompletedSession(user, {
      status: 'cancelled',
      durationMinutes: 25,
      plannedMinutes: 25,
    });
    await insertCompletedSession(user, {
      status: 'running',
      durationMinutes: 0,
      plannedMinutes: 25,
      endedAt: null,
      startedAt: new Date(),
    });

    const stats = await user.agent.get(`/api/focus/stats?today=${today}`);
    expect(stats.status).toBe(200);
    expect(stats.body.data).toMatchObject({
      today,
      todayMinutes: 20,
      todaySessions: 1,
      currentStreak: 3,
      bestStreak: 4,
      goalMinutes: 120,
      goalPercent: 17,
    });
    expect(stats.body.data.weekMinutes).toBeGreaterThanOrEqual(20);

    // The running seed session is returned as active and left untouched here.
    const active = await user.agent.get('/api/focus/active');
    expect(active.body.data.active.session.status).toBe('running');

    // The same calculation is isolated for another user with no sessions.
    const other = await registerTestUser({ timezone: 'UTC' });
    const empty = await other.agent.get(`/api/focus/stats?today=${today}`);
    expect(empty.body.data).toMatchObject({
      todayMinutes: 0,
      todaySessions: 0,
      weekMinutes: 0,
      weekSessions: 0,
      currentStreak: 0,
      bestStreak: 0,
      goalPercent: 0,
    });
  });

  it('treats yesterday-ended streaks as current and caps goalPercent at 100', async () => {
    await insertCompletedSession(user, {
      date: yesterday,
      durationMinutes: 40,
      plannedMinutes: 40,
    });
    await insertCompletedSession(user, {
      date: addDaysToKey(today, -2),
      durationMinutes: 40,
      plannedMinutes: 40,
    });

    const stats = await user.agent.get(`/api/focus/stats?today=${today}`);
    expect(stats.body.data.todayMinutes).toBe(0);
    expect(stats.body.data.currentStreak).toBe(2);
    expect(stats.body.data.bestStreak).toBe(2);
    expect(stats.body.data.goalPercent).toBe(0);

    // Goal met and exceeded → capped at 100.
    await runCompletedFocus(60);
    await runCompletedFocus(90);
    const exceeded = await user.agent.get(`/api/focus/stats?today=${today}`);
    expect(exceeded.body.data.todayMinutes).toBe(150);
    expect(exceeded.body.data.todaySessions).toBe(2);
    expect(exceeded.body.data.goalPercent).toBe(100);
    expect(exceeded.body.data.currentStreak).toBe(3);

    // Changing the goal via settings is reflected immediately.
    await user.agent.patch('/api/settings').send({ dailyFocusGoalMinutes: 300 }).expect(200);
    const updated = await user.agent.get(`/api/focus/stats?today=${today}`);
    expect(updated.body.data.goalMinutes).toBe(300);
    expect(updated.body.data.goalPercent).toBe(50);
  });
});
