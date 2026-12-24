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
let tomorrow: string;

beforeAll(async () => {
  await connectTestDatabase();
});

beforeEach(async () => {
  await clearTestDatabase();
  today = dateKeyNow('UTC');
  tomorrow = addDaysToKey(today, 1);
  user = await registerTestUser({ timezone: 'UTC' });
});

afterAll(async () => {
  await disconnectTestDatabase();
});

describe('Phase 4 calendar events', () => {
  it('supports all-day and multi-day events across range boundaries', async () => {
    const created = await user.agent.post('/api/events').send({
      title: 'Offsite',
      allDay: true,
      date: today,
      endDate: tomorrow,
    });
    expect(created.status).toBe(201);
    expect(created.body.data.event).toMatchObject({
      allDay: true,
      startTime: '00:00',
      endTime: '23:59',
      endDate: tomorrow,
    });

    const onStart = await user.agent.get(
      `/api/events?from=${today}&to=${today}`,
    );
    expect(onStart.body.data.events.map((event: any) => event.title)).toEqual([
      'Offsite',
    ]);

    const onEnd = await user.agent.get(
      `/api/events?from=${tomorrow}&to=${tomorrow}`,
    );
    expect(onEnd.body.data.events.map((event: any) => event.title)).toEqual([
      'Offsite',
    ]);

    const badRange = await user.agent.post('/api/events').send({
      title: 'Backwards',
      date: tomorrow,
      endDate: today,
      startTime: '09:00',
      endTime: '10:00',
    });
    expect(badRange.status).toBe(422);
  });

  it('expands recurring events within the requested range and respects the repeat end date', async () => {
    const end = addDaysToKey(today, 3);
    const created = await user.agent.post('/api/events').send({
      title: 'Daily standup',
      date: today,
      startTime: '09:00',
      endTime: '09:15',
      recurrence: 'daily',
      recurrenceEndDate: end,
    });
    expect(created.status).toBe(201);

    const range = await user.agent.get(`/api/events?from=${today}&to=${addDaysToKey(today, 5)}`);
    const events = range.body.data.events.filter((event: any) => event.title === 'Daily standup');
    expect(events).toHaveLength(4);
    expect(events.map((event: any) => event.date)).toEqual([
      today,
      tomorrow,
      addDaysToKey(today, 2),
      end,
    ]);
    expect(events[0].seriesDate).toBe(today);
    expect(events[3].isRecurringOccurrence).toBe(true);

    const laterRange = await user.agent.get(
      `/api/events?from=${addDaysToKey(today, 4)}&to=${addDaysToKey(today, 5)}`,
    );
    expect(laterRange.body.data.events).toHaveLength(0);

    const badRepeat = await user.agent.post('/api/events').send({
      title: 'Bad repeat',
      date: today,
      startTime: '10:00',
      endTime: '11:00',
      recurrence: 'daily',
      recurrenceEndDate: addDaysToKey(today, -1),
    });
    expect(badRepeat.status).toBe(422);
  });

  it('exports events to ICS and imports them back without duplicating', async () => {
    const created = await user.agent.post('/api/events').send({
      title: 'Team sync, weekly',
      description: 'Line one\nLine two',
      date: today,
      startTime: '13:00',
      endTime: '14:00',
      location: 'Room A',
      category: 'work',
      recurrence: 'weekdays',
      recurrenceEndDate: addDaysToKey(today, 10),
    });
    expect(created.status).toBe(201);
    await user.agent.post('/api/events').send({
      title: 'Holiday',
      allDay: true,
      date: tomorrow,
    });

    const exported = await user.agent.get('/api/events/export.ics');
    expect(exported.status).toBe(200);
    expect(exported.headers['content-type']).toContain('text/calendar');
    expect(exported.text).toContain('BEGIN:VCALENDAR');
    expect(exported.text).toContain('SUMMARY:Team sync\\, weekly');
    expect(exported.text).toContain('FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR');
    expect(exported.text).toContain('DTSTART;VALUE=DATE:');

    // Import into a fresh user so dedupe against existing events is exercised.
    const other = await registerTestUser({ timezone: 'UTC' });
    const imported = await other.agent
      .post('/api/events/import')
      .send({ ics: exported.text });
    expect(imported.status).toBe(200);
    expect(imported.body.data).toMatchObject({ imported: 2, skipped: 0 });

    const reimported = await other.agent
      .post('/api/events/import')
      .send({ ics: exported.text });
    expect(reimported.status).toBe(200);
    expect(reimported.body.data).toMatchObject({ imported: 0, skipped: 2 });

    const listed = await other.agent.get(
      `/api/events?from=${today}&to=${tomorrow}`,
    );
    const titles = listed.body.data.events.map((event: any) => event.title);
    expect(titles).toContain('Holiday');
    expect(titles).toContain('Team sync, weekly');
    const holiday = listed.body.data.events.find((event: any) => event.title === 'Holiday');
    expect(holiday.allDay).toBe(true);

    const empty = await other.agent
      .post('/api/events/import')
      .send({ ics: 'BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n' });
    expect(empty.status).toBe(400);
  });
});

describe('Phase 4 focus features', () => {
  it('cancels sessions paused for a long time so a new session can start', async () => {
    const started = await user.agent
      .post('/api/focus/sessions')
      .send({ type: 'focus', plannedMinutes: 25 });
    expect(started.status).toBe(201);
    const sessionId = started.body.data.active.session.id;

    const paused = await user.agent.patch(`/api/focus/sessions/${sessionId}/pause`);
    expect(paused.status).toBe(200);

    await FocusSession.updateOne(
      { _id: sessionId },
      { $set: { pausedAt: new Date(Date.now() - 13 * 60 * 60 * 1000) } },
    );

    const active = await user.agent.get('/api/focus/active');
    expect(active.status).toBe(200);
    expect(active.body.data.active).toBeNull();

    const session = await FocusSession.findById(sessionId);
    expect(session?.status).toBe('cancelled');

    const restarted = await user.agent
      .post('/api/focus/sessions')
      .send({ type: 'focus', plannedMinutes: 25 });
    expect(restarted.status).toBe(201);
  });

  it('saves session notes and isolates them per user', async () => {
    const started = await user.agent
      .post('/api/focus/sessions')
      .send({ type: 'focus', plannedMinutes: 25 });
    const sessionId = started.body.data.active.session.id;

    const saved = await user.agent
      .patch(`/api/focus/sessions/${sessionId}/note`)
      .send({ note: 'Finished the first draft.' });
    expect(saved.status).toBe(200);
    expect(saved.body.data.session.note).toBe('Finished the first draft.');

    const tooLong = await user.agent
      .patch(`/api/focus/sessions/${sessionId}/note`)
      .send({ note: 'x'.repeat(1001) });
    expect(tooLong.status).toBe(422);

    const other = await registerTestUser({ timezone: 'UTC' });
    const foreign = await other.agent
      .patch(`/api/focus/sessions/${sessionId}/note`)
      .send({ note: 'Hijack' });
    expect(foreign.status).toBe(404);
  });

  it('persists focus settings and reports weekly goal progress', async () => {
    const updated = await user.agent.patch('/api/settings').send({
      focus: { autoStartBreaks: true, idleDetection: false },
      weeklyFocusGoalMinutes: 300,
    });
    expect(updated.status).toBe(200);
    expect(updated.body.data.settings).toMatchObject({
      focus: { autoStartBreaks: true, idleDetection: false },
      weeklyFocusGoalMinutes: 300,
    });

    const invalid = await user.agent
      .patch('/api/settings')
      .send({ weeklyFocusGoalMinutes: 10 });
    expect(invalid.status).toBe(422);

    const started = await user.agent
      .post('/api/focus/sessions')
      .send({ type: 'focus', plannedMinutes: 30 });
    const sessionId = started.body.data.active.session.id;
    await FocusSession.updateOne(
      { _id: sessionId },
      { $set: { startedAt: new Date(Date.now() - 30 * 60_000) } },
    );
    const completed = await user.agent.post(`/api/focus/sessions/${sessionId}/complete`);
    expect(completed.status).toBe(200);

    const stats = await user.agent.get(`/api/focus/stats?today=${today}`);
    expect(stats.status).toBe(200);
    expect(stats.body.data).toMatchObject({
      weekMinutes: 30,
      weekGoalMinutes: 300,
      weekGoalPercent: 10,
    });
  });
});
