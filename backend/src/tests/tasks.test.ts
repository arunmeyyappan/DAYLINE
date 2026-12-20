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

interface FixtureTask {
  id: string;
  title: string;
}

let todayPending: FixtureTask;
let todayDone: FixtureTask;
let tomorrowUrgent: FixtureTask;
let yesterdayTask: FixtureTask;
let noDueTask: FixtureTask;

async function createTask(
  payload: Record<string, unknown>,
  target: RegisteredUser = user,
): Promise<any> {
  const response = await target.agent.post('/api/tasks').send(payload);
  if (response.status !== 201) {
    throw new Error(`Task creation failed: ${JSON.stringify(response.body)}`);
  }
  return response.body.data.task;
}

beforeAll(async () => {
  await connectTestDatabase();
});

beforeEach(async () => {
  await clearTestDatabase();
  today = dateKeyNow('UTC');
  tomorrow = addDaysToKey(today, 1);
  yesterday = addDaysToKey(today, -1);
  user = await registerTestUser({ timezone: 'UTC' });

  todayPending = await createTask({
    title: 'Today pending report',
    dueDate: today,
    priority: 'high',
    category: 'work',
    tags: ['focus', 'report'],
  });
  todayDone = await createTask({
    title: 'Today done review',
    dueDate: today,
    priority: 'low',
    category: 'learning',
  });
  tomorrowUrgent = await createTask({
    title: 'Tomorrow urgent deploy',
    dueDate: tomorrow,
    priority: 'urgent',
    category: 'development',
  });
  yesterdayTask = await createTask({
    title: 'Yesterday overdue invoice',
    dueDate: yesterday,
    priority: 'medium',
    category: 'personal',
  });
  noDueTask = await createTask({
    title: 'Someday ideas',
    category: 'personal',
  });

  const complete = await user.agent.post(`/api/tasks/${todayDone.id}/complete`);
  if (complete.status !== 200) {
    throw new Error(`Completing fixture task failed: ${JSON.stringify(complete.body)}`);
  }
});

afterAll(async () => {
  await disconnectTestDatabase();
});

describe('task create and validation', () => {
  it('validates required fields and due-time consistency', async () => {
    const empty = await user.agent.post('/api/tasks').send({ title: '   ' });
    expect(empty.status).toBe(422);
    expect(empty.body.error.details[0].path).toBe('title');

    const timeWithoutDate = await user.agent
      .post('/api/tasks')
      .send({ title: 'No date', dueTime: '10:00' });
    expect(timeWithoutDate.status).toBe(422);
    expect(timeWithoutDate.body.error.details[0].path).toBe('dueDate');

    const badPriority = await user.agent
      .post('/api/tasks')
      .send({ title: 'Bad priority', priority: 'critical' });
    expect(badPriority.status).toBe(422);

    const badDate = await user.agent
      .post('/api/tasks')
      .send({ title: 'Bad date', dueDate: '2026-02-31' });
    expect(badDate.status).toBe(422);
  });

  it('creates a task with sensible defaults and stores all provided fields', async () => {
    const minimal = await createTask({ title: 'Minimal task' });
    expect(minimal).toMatchObject({
      title: 'Minimal task',
      status: 'pending',
      priority: 'medium',
      priorityRank: 1,
      category: 'personal',
      dueDate: null,
      dueTime: null,
      recurrence: 'none',
      tags: [],
    });
    expect(minimal.id).toEqual(expect.any(String));
    expect(minimal.userId).toBe(user.id);

    const full = await createTask({
      title: 'Full task',
      description: 'With details',
      dueDate: today,
      dueTime: '09:30',
      priority: 'urgent',
      category: 'development',
      tags: ['alpha', 'Alpha', 'beta'],
      subtasks: [{ title: 'First step' }, { title: 'Second step', completed: true }],
    });
    expect(full).toMatchObject({
      priority: 'urgent',
      priorityRank: 3,
      category: 'development',
      dueDate: today,
      dueTime: '09:30',
      description: 'With details',
    });
    expect(full.tags).toEqual(['alpha', 'beta']);
    expect(full.subtasks).toHaveLength(2);
    expect(full.subtasks[1].completed).toBe(true);
  });
});

describe('task reads, updates and deletion', () => {
  it('returns a single task and validates identifiers', async () => {
    const found = await user.agent.get(`/api/tasks/${todayPending.id}`);
    expect(found.status).toBe(200);
    expect(found.body.data.task.title).toBe('Today pending report');

    const invalid = await user.agent.get('/api/tasks/not-an-id');
    expect(invalid.status).toBe(422);

    const missing = await user.agent.get('/api/tasks/64b7f0a1a1a1a1a1a1a1a1a1');
    expect(missing.status).toBe(404);
  });

  it('updates editable fields and rejects empty updates', async () => {
    const empty = await user.agent.patch(`/api/tasks/${todayPending.id}`).send({});
    expect(empty.status).toBe(422);

    const updated = await user.agent
      .patch(`/api/tasks/${todayPending.id}`)
      .send({
        title: 'Renamed report',
        priority: 'low',
        dueDate: null,
        dueTime: null,
        tags: ['updated'],
      });
    expect(updated.status).toBe(200);
    expect(updated.body.data.task).toMatchObject({
      id: todayPending.id,
      title: 'Renamed report',
      priority: 'low',
      priorityRank: 0,
      dueDate: null,
      dueTime: null,
    });
    expect(updated.body.data.task.tags).toEqual(['updated']);

    const missing = await user.agent
      .patch('/api/tasks/64b7f0a1a1a1a1a1a1a1a1a1')
      .send({ title: 'Nope' });
    expect(missing.status).toBe(404);
  });

  it('deletes a task and returns 404 afterwards', async () => {
    const removed = await user.agent.delete(`/api/tasks/${noDueTask.id}`);
    expect(removed.status).toBe(200);
    expect(removed.body.data).toEqual({ deleted: true });

    const after = await user.agent.get(`/api/tasks/${noDueTask.id}`);
    expect(after.status).toBe(404);

    const again = await user.agent.delete(`/api/tasks/${noDueTask.id}`);
    expect(again.status).toBe(404);
  });
});

describe('task list views, filters, sorting and pagination', () => {
  it('scopes the built-in views relative to today', async () => {
    const get = (view: string, extra = '') =>
      user.agent.get(`/api/tasks?view=${view}&today=${today}${extra}`);

    const todayList = await get('today');
    expect(todayList.status).toBe(200);
    expect(todayList.body.data.items.map((task: any) => task.id).sort()).toEqual(
      [todayPending.id, todayDone.id].sort(),
    );

    const upcoming = await get('upcoming');
    expect(upcoming.body.data.items.map((task: any) => task.id)).toEqual([
      tomorrowUrgent.id,
    ]);

    const overdue = await get('overdue');
    expect(overdue.body.data.items.map((task: any) => task.id)).toEqual([
      yesterdayTask.id,
    ]);

    const completed = await get('completed');
    expect(completed.body.data.items.map((task: any) => task.id)).toEqual([
      todayDone.id,
    ]);

    const all = await get('all', '&limit=100');
    expect(all.body.data.pagination.total).toBe(5);
    expect(all.body.data.items).toHaveLength(5);
  });

  it('filters by exact due date, search, priority, category and project', async () => {
    const dueDate = await user.agent.get(
      `/api/tasks?view=all&today=${today}&dueDate=${tomorrow}`,
    );
    expect(dueDate.status).toBe(200);
    expect(dueDate.body.data.items.map((task: any) => task.id)).toEqual([
      tomorrowUrgent.id,
    ]);

    const search = await user.agent.get(
      `/api/tasks?view=all&today=${today}&search=REPORT`,
    );
    expect(search.body.data.items.map((task: any) => task.id)).toEqual([
      todayPending.id,
    ]);

    const tagSearch = await user.agent.get(
      `/api/tasks?view=all&today=${today}&search=report`,
    );
    expect(tagSearch.body.data.items).toHaveLength(1);

    const priority = await user.agent.get(
      `/api/tasks?view=all&today=${today}&priority=urgent`,
    );
    expect(priority.body.data.items.map((task: any) => task.id)).toEqual([
      tomorrowUrgent.id,
    ]);

    const category = await user.agent.get(
      `/api/tasks?view=all&today=${today}&category=personal&limit=100`,
    );
    expect(category.body.data.items.map((task: any) => task.id).sort()).toEqual(
      [yesterdayTask.id, noDueTask.id].sort(),
    );

    const projectRes = await user.agent.post('/api/projects').send({ name: 'Work' });
    const projectId = projectRes.body.data.project.id;
    const projectTask = await createTask({ title: 'Project task', projectId });
    const byProject = await user.agent.get(
      `/api/tasks?view=all&today=${today}&projectId=${projectId}`,
    );
    expect(byProject.body.data.items.map((task: any) => task.id)).toEqual([
      projectTask.id,
    ]);

    const badFilter = await user.agent.get('/api/tasks?view=bogus');
    expect(badFilter.status).toBe(422);
  });

  it('sorts pending before completed and by priority, and paginates', async () => {
    const prioritySort = await user.agent.get(
      `/api/tasks?view=all&today=${today}&sort=priority&direction=desc&limit=100`,
    );
    const items = prioritySort.body.data.items;
    expect(items[0].id).toBe(tomorrowUrgent.id);
    expect(items[items.length - 1].status).toBe('completed');

    const titleSort = await user.agent.get(
      `/api/tasks?view=all&today=${today}&sort=title&direction=asc&limit=100`,
    );
    const sortedItems = titleSort.body.data.items;
    // Pending tasks always come before completed ones; titles are alphabetical within each group.
    const pendingTitles = sortedItems
      .filter((task: any) => task.status === 'pending')
      .map((task: any) => task.title);
    const completedTitles = sortedItems
      .filter((task: any) => task.status === 'completed')
      .map((task: any) => task.title);
    expect(pendingTitles).toEqual([
      'Someday ideas',
      'Today pending report',
      'Tomorrow urgent deploy',
      'Yesterday overdue invoice',
    ]);
    expect(completedTitles).toEqual(['Today done review']);
    expect(sortedItems[sortedItems.length - 1].status).toBe('completed');

    const page1 = await user.agent.get(
      `/api/tasks?view=all&today=${today}&limit=2&page=1`,
    );
    expect(page1.status).toBe(200);
    expect(page1.body.data.items).toHaveLength(2);
    expect(page1.body.data.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 5,
      pages: 3,
    });

    const page3 = await user.agent.get(
      `/api/tasks?view=all&today=${today}&limit=2&page=3`,
    );
    expect(page3.body.data.items).toHaveLength(1);

    const invalidPage = await user.agent.get('/api/tasks?page=0');
    expect(invalidPage.status).toBe(422);
  });
});

describe('task stats', () => {
  it('computes today and overall task statistics from stored data', async () => {
    const response = await user.agent.get(`/api/tasks/stats?today=${today}`);
    expect(response.status).toBe(200);
    const stats = response.body.data;
    expect(stats).toMatchObject({
      today,
      timezone: 'UTC',
      todayTotal: 2,
      todayCompleted: 1,
      todayPending: 1,
      todayPercent: 50,
      pending: 4,
      overdue: 1,
      completedToday: 1,
      completedThisWeek: 1,
      total: 5,
      completedAll: 1,
    });
    expect(stats.weekStart <= today).toBe(true);
    expect(stats.weekEnd >= today).toBe(true);

    // The `today` parameter is optional: the server falls back to the user's local date.
    const implicitToday = await user.agent.get('/api/tasks/stats');
    expect(implicitToday.status).toBe(200);
    expect(implicitToday.body.data.timezone).toBe('UTC');
    expect(typeof implicitToday.body.data.today).toBe('string');

    const badDate = await user.agent.get('/api/tasks/stats?today=2026-02-31');
    expect(badDate.status).toBe(422);
  });
});

describe('task completion, recurrence and reopening', () => {
  it('completes tasks idempotently and reopens them', async () => {
    const completed = await user.agent.post(`/api/tasks/${todayPending.id}/complete`);
    expect(completed.status).toBe(200);
    expect(completed.body.data.task.status).toBe('completed');
    expect(completed.body.data.task.completedOn).toBe(today);
    expect(completed.body.data.nextTask).toBeNull();

    const again = await user.agent.post(`/api/tasks/${todayPending.id}/complete`);
    expect(again.status).toBe(200);
    expect(again.body.data.task.status).toBe('completed');

    const reopened = await user.agent.post(`/api/tasks/${todayPending.id}/reopen`);
    expect(reopened.status).toBe(200);
    expect(reopened.body.data.task).toMatchObject({
      status: 'pending',
      completedOn: null,
      completedAt: null,
    });

    const reopenAgain = await user.agent.post(`/api/tasks/${todayPending.id}/reopen`);
    expect(reopenAgain.status).toBe(200);
    expect(reopenAgain.body.data.task.status).toBe('pending');

    const missing = await user.agent.post(
      '/api/tasks/64b7f0a1a1a1a1a1a1a1a1a1/complete',
    );
    expect(missing.status).toBe(404);
  });

  it('creates the next occurrence when completing a recurring task without duplicates', async () => {
    const recurring = await createTask({
      title: 'Daily standup',
      dueDate: today,
      recurrence: 'daily',
    });

    const completed = await user.agent.post(`/api/tasks/${recurring.id}/complete`);
    expect(completed.status).toBe(200);
    expect(completed.body.data.nextTask).toMatchObject({
      title: 'Daily standup',
      dueDate: tomorrow,
      status: 'pending',
      recurrence: 'daily',
    });

    const again = await user.agent.post(`/api/tasks/${recurring.id}/complete`);
    expect(again.status).toBe(200);
    expect(again.body.data.nextTask).toBeNull();

    const upcoming = await user.agent.get(
      `/api/tasks?view=all&today=${today}&search=Daily%20standup`,
    );
    expect(upcoming.body.data.items).toHaveLength(2);
  });
});

describe('task data isolation between users', () => {
  it('never exposes or mutates another user’s tasks', async () => {
    const other = await registerTestUser({ timezone: 'UTC' });

    const list = await other.agent.get('/api/tasks?view=all');
    expect(list.status).toBe(200);
    expect(list.body.data.items).toHaveLength(0);
    expect(list.body.data.pagination.total).toBe(0);

    const read = await other.agent.get(`/api/tasks/${todayPending.id}`);
    expect(read.status).toBe(404);

    const patch = await other.agent
      .patch(`/api/tasks/${todayPending.id}`)
      .send({ title: 'Hijacked' });
    expect(patch.status).toBe(404);

    const complete = await other.agent.post(`/api/tasks/${todayPending.id}/complete`);
    expect(complete.status).toBe(404);

    const remove = await other.agent.delete(`/api/tasks/${todayPending.id}`);
    expect(remove.status).toBe(404);

    const stats = await other.agent.get(`/api/tasks/stats?today=${today}`);
    expect(stats.body.data.total).toBe(0);

    // Assigning a task to another user's project is rejected.
    const project = await user.agent.post('/api/projects').send({ name: 'Private' });
    const projectId = project.body.data.project.id;
    const crossProject = await other.agent
      .post('/api/tasks')
      .send({ title: 'Cross project', projectId });
    expect(crossProject.status).toBe(400);

    // The original task is unchanged.
    const original = await user.agent.get(`/api/tasks/${todayPending.id}`);
    expect(original.body.data.task.title).toBe('Today pending report');
    expect(original.body.data.task.status).toBe('pending');
  });
});
