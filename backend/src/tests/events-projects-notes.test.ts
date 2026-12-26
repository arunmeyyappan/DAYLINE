import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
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
let yesterday: string;

beforeAll(async () => {
  await connectTestDatabase();
});

beforeEach(async () => {
  await clearTestDatabase();
  today = dateKeyNow('UTC');
  tomorrow = addDaysToKey(today, 1);
  yesterday = addDaysToKey(today, -1);
  user = await registerTestUser({ timezone: 'UTC' });
});

afterAll(async () => {
  await disconnectTestDatabase();
});

describe('calendar events', () => {
  it('validates event payloads', async () => {
    const missing = await user.agent.post('/api/events').send({});
    expect(missing.status).toBe(422);

    const badTimeRange = await user.agent.post('/api/events').send({
      title: 'Backwards',
      date: today,
      startTime: '11:00',
      endTime: '10:00',
    });
    expect(badTimeRange.status).toBe(422);
    expect(badTimeRange.body.error.details[0].path).toBe('endTime');

    const sameTime = await user.agent.post('/api/events').send({
      title: 'Zero length',
      date: today,
      startTime: '10:00',
      endTime: '10:00',
    });
    expect(sameTime.status).toBe(422);

    const badReminder = await user.agent.post('/api/events').send({
      title: 'Bad reminder',
      date: 'not-a-date',
      startTime: '10:00',
      endTime: '11:00',
      reminderMinutes: -5,
    });
    expect(badReminder.status).toBe(422);
  });

  it('creates, reads, updates and deletes events', async () => {
    const created = await user.agent.post('/api/events').send({
      title: 'Team sync',
      description: 'Weekly catch up',
      date: today,
      startTime: '09:00',
      endTime: '10:00',
    });
    expect(created.status).toBe(201);
    const event = created.body.data.event;
    expect(event).toMatchObject({
      title: 'Team sync',
      date: today,
      startTime: '09:00',
      endTime: '10:00',
      category: 'personal',
      reminderMinutes: null,
    });
    expect(event.id).toEqual(expect.any(String));

    const fetched = await user.agent.get(`/api/events/${event.id}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.data.event).toMatchObject({
      id: event.id,
      title: 'Team sync',
      date: today,
    });

    const otherUser = await registerTestUser({ timezone: 'UTC' });
    const otherFetch = await otherUser.agent.get(`/api/events/${event.id}`);
    expect(otherFetch.status).toBe(404);

    const malformedFetch = await user.agent.get('/api/events/not-an-id');
    expect(malformedFetch.status).toBe(422);

    const missingFetch = await user.agent.get('/api/events/000000000000000000000000');
    expect(missingFetch.status).toBe(404);

    const detailed = await user.agent.post('/api/events').send({
      title: 'Deep work block',
      date: today,
      startTime: '13:30',
      endTime: '15:00',
      category: 'work',
      location: 'Studio',
      reminderMinutes: 15,
    });
    expect(detailed.status).toBe(201);
    expect(detailed.body.data.event).toMatchObject({
      category: 'work',
      location: 'Studio',
      reminderMinutes: 15,
    });

    const updated = await user.agent
      .patch(`/api/events/${event.id}`)
      .send({ title: 'Team standup', startTime: '09:15', reminderMinutes: 5 });
    expect(updated.status).toBe(200);
    expect(updated.body.data.event).toMatchObject({
      title: 'Team standup',
      startTime: '09:15',
      reminderMinutes: 5,
    });

    const invalidUpdate = await user.agent
      .patch(`/api/events/${event.id}`)
      .send({ startTime: '10:30' });
    expect(invalidUpdate.status).toBe(422);

    const emptyUpdate = await user.agent
      .patch(`/api/events/${event.id}`)
      .send({});
    expect(emptyUpdate.status).toBe(422);

    const invalidId = await user.agent.get('/api/events?from=bad&to=bad');
    expect(invalidId.status).toBe(422);

    const deleted = await user.agent.delete(`/api/events/${event.id}`);
    expect(deleted.status).toBe(200);
    expect(deleted.body.data).toEqual({ deleted: true });

    const deletedAgain = await user.agent.delete(`/api/events/${event.id}`);
    expect(deletedAgain.status).toBe(404);

    const patchMissing = await user.agent
      .patch('/api/events/64b7f0a1a1a1a1a1a1a1a1a1')
      .send({ title: 'Missing' });
    expect(patchMissing.status).toBe(404);
  });

  it('lists events only within the requested inclusive range, sorted chronologically', async () => {
    const fixtures = [
      { title: 'Yesterday event', date: yesterday, startTime: '09:00', endTime: '10:00' },
      { title: 'Today late', date: today, startTime: '16:00', endTime: '17:00' },
      { title: 'Today early', date: today, startTime: '08:00', endTime: '08:45' },
      { title: 'Tomorrow event', date: tomorrow, startTime: '12:00', endTime: '13:00' },
    ];
    for (const fixture of fixtures) {
      const response = await user.agent.post('/api/events').send(fixture);
      expect(response.status).toBe(201);
    }

    const missingRange = await user.agent.get('/api/events');
    expect(missingRange.status).toBe(422);

    const reversed = await user.agent.get(
      `/api/events?from=${tomorrow}&to=${today}`,
    );
    expect(reversed.status).toBe(422);

    const todayOnly = await user.agent.get(
      `/api/events?from=${today}&to=${today}`,
    );
    expect(todayOnly.status).toBe(200);
    expect(todayOnly.body.data.events.map((event: any) => event.title)).toEqual([
      'Today early',
      'Today late',
    ]);
    expect(todayOnly.body.data.range).toEqual({ from: today, to: today });

    const twoDays = await user.agent.get(
      `/api/events?from=${yesterday}&to=${tomorrow}`,
    );
    expect(twoDays.body.data.events.map((event: any) => event.title)).toEqual([
      'Yesterday event',
      'Today early',
      'Today late',
      'Tomorrow event',
    ]);

    const tooWide = await user.agent.get(
      `/api/events?from=2024-01-01&to=2026-01-01`,
    );
    expect(tooWide.status).toBe(400);
  });

  it('isolates events between users', async () => {
    const created = await user.agent.post('/api/events').send({
      title: 'Private event',
      date: today,
      startTime: '09:00',
      endTime: '10:00',
    });
    const eventId = created.body.data.event.id;
    const other = await registerTestUser({ timezone: 'UTC' });

    const list = await other.agent.get(
      `/api/events?from=${yesterday}&to=${tomorrow}`,
    );
    expect(list.status).toBe(200);
    expect(list.body.data.events).toHaveLength(0);

    const patch = await other.agent
      .patch(`/api/events/${eventId}`)
      .send({ title: 'Hijacked' });
    expect(patch.status).toBe(404);

    const remove = await other.agent.delete(`/api/events/${eventId}`);
    expect(remove.status).toBe(404);

    const mine = await user.agent.get(
      `/api/events?from=${today}&to=${today}`,
    );
    expect(mine.body.data.events).toHaveLength(1);
    expect(mine.body.data.events[0].title).toBe('Private event');
  });
});

describe('projects', () => {
  it('validates project payloads and prevents duplicate names', async () => {
    const empty = await user.agent.post('/api/projects').send({ name: '  ' });
    expect(empty.status).toBe(422);

    const badColor = await user.agent
      .post('/api/projects')
      .send({ name: 'Bad colour', color: 'purple' });
    expect(badColor.status).toBe(422);

    const created = await user.agent
      .post('/api/projects')
      .send({ name: 'Website' });
    expect(created.status).toBe(201);
    expect(created.body.data.project).toMatchObject({
      name: 'Website',
      color: '#8B78F6',
      archived: false,
    });

    const duplicate = await user.agent
      .post('/api/projects')
      .send({ name: 'Website' });
    expect(duplicate.status).toBe(409);
  });

  it('lists projects with task counts, updates and archives them', async () => {
    const alpha = (await user.agent.post('/api/projects').send({ name: 'Alpha' }))
      .body.data.project;
    const beta = (
      await user.agent
        .post('/api/projects')
        .send({ name: 'Beta', color: '#123456' })
    ).body.data.project;

    const task1 = await user.agent
      .post('/api/tasks')
      .send({ title: 'Alpha pending', projectId: alpha.id });
    await user.agent
      .post('/api/tasks')
      .send({ title: 'Alpha done', projectId: alpha.id });
    const done = await user.agent.post(
      `/api/tasks/${(await user.agent.get('/api/tasks?view=all&search=Alpha%20done')).body.data.items[0].id}/complete`,
    );
    expect(done.status).toBe(200);
    expect(task1.status).toBe(201);

    const list = await user.agent.get('/api/projects');
    expect(list.status).toBe(200);
    expect(list.body.data.projects.map((project: any) => project.name)).toEqual([
      'Alpha',
      'Beta',
    ]);
    const alphaEntry = list.body.data.projects.find(
      (project: any) => project.id === alpha.id,
    );
    expect(alphaEntry).toMatchObject({ pendingCount: 1, completedCount: 1 });
    expect(
      list.body.data.projects.find((project: any) => project.id === beta.id),
    ).toMatchObject({ pendingCount: 0, completedCount: 0, color: '#123456' });

    const renamed = await user.agent
      .patch(`/api/projects/${beta.id}`)
      .send({ name: 'Beta Renamed', color: '#ABCDEF' });
    expect(renamed.status).toBe(200);
    expect(renamed.body.data.project).toMatchObject({
      name: 'Beta Renamed',
      color: '#ABCDEF',
    });

    const archived = await user.agent
      .patch(`/api/projects/${beta.id}`)
      .send({ archived: true });
    expect(archived.status).toBe(200);
    expect(archived.body.data.project.archived).toBe(true);

    const afterArchive = await user.agent.get('/api/projects');
    expect(afterArchive.body.data.projects).toHaveLength(1);
    expect(afterArchive.body.data.projects[0].id).toBe(alpha.id);

    const invalidUpdate = await user.agent
      .patch(`/api/projects/${alpha.id}`)
      .send({});
    expect(invalidUpdate.status).toBe(422);

    const badColorUpdate = await user.agent
      .patch(`/api/projects/${alpha.id}`)
      .send({ color: 'blue' });
    expect(badColorUpdate.status).toBe(422);
  });

  it('deletes a project without deleting its tasks and unassigns them', async () => {
    const project = (await user.agent.post('/api/projects').send({ name: 'Temp' }))
      .body.data.project;
    const task = (
      await user.agent
        .post('/api/tasks')
        .send({ title: 'Kept task', projectId: project.id })
    ).body.data.task;
    expect(task.projectId).toBe(project.id);

    const removed = await user.agent.delete(`/api/projects/${project.id}`);
    expect(removed.status).toBe(200);
    expect(removed.body.data).toEqual({ deleted: true });

    const kept = await user.agent.get(`/api/tasks/${task.id}`);
    expect(kept.status).toBe(200);
    expect(kept.body.data.task.projectId).toBeNull();

    const removedAgain = await user.agent.delete(`/api/projects/${project.id}`);
    expect(removedAgain.status).toBe(404);
  });

  it('isolates projects between users', async () => {
    const project = (await user.agent.post('/api/projects').send({ name: 'Mine' }))
      .body.data.project;
    const other = await registerTestUser({ timezone: 'UTC' });

    const list = await other.agent.get('/api/projects');
    expect(list.body.data.projects).toHaveLength(0);

    const patch = await other.agent
      .patch(`/api/projects/${project.id}`)
      .send({ name: 'Hijacked' });
    expect(patch.status).toBe(404);

    const remove = await other.agent.delete(`/api/projects/${project.id}`);
    expect(remove.status).toBe(404);

    const mine = await user.agent.get('/api/projects');
    expect(mine.body.data.projects).toHaveLength(1);
    expect(mine.body.data.projects[0].name).toBe('Mine');
  });
});

describe('notes', () => {
  it('validates notes and creates them with an untitled fallback', async () => {
    const empty = await user.agent.post('/api/notes').send({ content: '   ' });
    expect(empty.status).toBe(422);

    const untitled = await user.agent
      .post('/api/notes')
      .send({ content: 'Remember to breathe.' });
    expect(untitled.status).toBe(201);
    expect(untitled.body.data.note).toMatchObject({
      title: 'Untitled note',
      content: 'Remember to breathe.',
      pinned: false,
    });

    const titled = await user.agent
      .post('/api/notes')
      .send({ title: '  Ideas  ', content: 'Build something calm.', pinned: true });
    expect(titled.status).toBe(201);
    expect(titled.body.data.note).toMatchObject({
      title: 'Ideas',
      pinned: true,
    });
  });

  it('lists pinned notes first, updates and deletes notes, and paginates', async () => {
    const first = (
      await user.agent.post('/api/notes').send({ title: 'First', content: 'One' })
    ).body.data.note;
    const second = (
      await user.agent.post('/api/notes').send({ title: 'Second', content: 'Two' })
    ).body.data.note;
    const pinned = (
      await user.agent
        .post('/api/notes')
        .send({ title: 'Pinned', content: 'Three', pinned: true })
    ).body.data.note;

    const list = await user.agent.get('/api/notes?limit=10');
    expect(list.status).toBe(200);
    expect(list.body.data.items[0].id).toBe(pinned.id);
    expect(list.body.data.pagination.total).toBe(3);

    const page = await user.agent.get('/api/notes?limit=1&page=2');
    expect(page.body.data.items).toHaveLength(1);
    expect(page.body.data.pagination).toEqual({
      page: 2,
      limit: 1,
      total: 3,
      pages: 3,
    });

    const updated = await user.agent
      .patch(`/api/notes/${first.id}`)
      .send({ title: '', content: 'Updated body', pinned: true });
    expect(updated.status).toBe(200);
    expect(updated.body.data.note).toMatchObject({
      title: 'Untitled note',
      content: 'Updated body',
      pinned: true,
    });

    const invalidUpdate = await user.agent
      .patch(`/api/notes/${first.id}`)
      .send({ content: '' });
    expect(invalidUpdate.status).toBe(422);

    const removed = await user.agent.delete(`/api/notes/${second.id}`);
    expect(removed.status).toBe(200);
    expect(removed.body.data).toEqual({ deleted: true });

    const missing = await user.agent
      .patch('/api/notes/64b7f0a1a1a1a1a1a1a1a1a1')
      .send({ pinned: false });
    expect(missing.status).toBe(404);

    const invalidId = await user.agent
      .patch('/api/notes/not-an-id')
      .send({ pinned: false });
    expect(invalidId.status).toBe(422);
  });

  it('isolates notes between users', async () => {
    const note = (
      await user.agent.post('/api/notes').send({ content: 'Private note' })
    ).body.data.note;
    const other = await registerTestUser({ timezone: 'UTC' });

    const list = await other.agent.get('/api/notes');
    expect(list.body.data.items).toHaveLength(0);

    const patch = await other.agent
      .patch(`/api/notes/${note.id}`)
      .send({ content: 'Hijacked' });
    expect(patch.status).toBe(404);

    const remove = await other.agent.delete(`/api/notes/${note.id}`);
    expect(remove.status).toBe(404);

    const mine = await user.agent.get('/api/notes');
    expect(mine.body.data.items).toHaveLength(1);
    expect(mine.body.data.items[0].content).toBe('Private note');
  });
});
