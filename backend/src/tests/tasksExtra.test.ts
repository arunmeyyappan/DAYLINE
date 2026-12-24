import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
  loginTestUser,
  registerTestUser,
} from './helpers';
import { FocusSession, Task } from '../models';

beforeAll(async () => {
  await connectTestDatabase();
});

beforeEach(async () => {
  await clearTestDatabase();
});

afterAll(async () => {
  await disconnectTestDatabase();
});

async function createTaskViaApi(
  agent: { post: (url: string) => any },
  body: Record<string, unknown>,
) {
  const response = await agent.post('/api/tasks').send(body);
  expect(response.status, JSON.stringify(response.body)).toBe(201);
  return response.body.data.task as Record<string, any>;
}

describe('Phase 3 task features', () => {
  it('parses natural language quick-add input and creates the task', async () => {
    const user = await registerTestUser();
    const preview = await user.agent.post('/api/tasks/quick-add/preview').send({
      text: 'Pay invoice tomorrow at 14:30 !high #finance ~45m !weekly',
      today: '2026-03-02',
    });
    expect(preview.status).toBe(200);
    expect(preview.body.data.parsed).toMatchObject({
      title: 'Pay invoice',
      dueDate: '2026-03-03',
      dueTime: '14:30',
      priority: 'high',
      tags: ['finance'],
      estimateMinutes: 45,
      recurrence: 'weekly',
    });

    const created = await user.agent.post('/api/tasks/quick-add').send({
      text: 'Review pull request friday 9am #code !urgent ~1h',
      today: '2026-03-02',
    });
    expect(created.status).toBe(201);
    expect(created.body.data.task).toMatchObject({
      title: 'Review pull request',
      priority: 'urgent',
      dueTime: '09:00',
      estimateMinutes: 60,
      tags: ['code'],
      dueDate: '2026-03-06',
    });

    const relative = await user.agent.post('/api/tasks/quick-add').send({
      text: 'Call mom in 2d',
      today: '2026-03-02',
    });
    expect(relative.body.data.task.dueDate).toBe('2026-03-04');
    expect(relative.body.data.task.title).toBe('Call mom');
  });

  it('tracks estimates vs actual focus minutes and supports manual reorder and bulk actions', async () => {
    const user = await registerTestUser();
    const first = await createTaskViaApi(user.agent, {
      title: 'Deep work',
      estimateMinutes: 60,
      dueDate: '2026-03-02',
      priority: 'low',
    });
    const second = await createTaskViaApi(user.agent, {
      title: 'Inbox',
      dueDate: '2026-03-02',
      subtasks: [{ title: 'Secret needle inside' }],
    });

    await FocusSession.create({
      userId: user.id,
      taskId: first.id,
      type: 'focus',
      plannedMinutes: 25,
      startedAt: new Date(),
      endedAt: new Date(),
      durationMinutes: 25,
      status: 'completed',
      date: '2026-03-02',
    });
    await FocusSession.create({
      userId: user.id,
      taskId: first.id,
      type: 'short_break',
      plannedMinutes: 5,
      startedAt: new Date(),
      endedAt: new Date(),
      durationMinutes: 5,
      status: 'completed',
      date: '2026-03-02',
    });

    const fetched = await user.agent.get(`/api/tasks/${first.id}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.data.task.estimateMinutes).toBe(60);
    expect(fetched.body.data.task.focusMinutes).toBe(25);
    expect(fetched.body.data.task.stage).toBe('todo');

    const search = await user.agent.get('/api/tasks?search=needle');
    expect(search.status).toBe(200);
    expect(search.body.data.items.map((item: { id: string }) => item.id)).toEqual([
      second.id,
    ]);

    const tagFilter = await user.agent.get('/api/tasks?tag=missing');
    expect(tagFilter.body.data.items).toHaveLength(0);

    const reordered = await user.agent
      .patch('/api/tasks/reorder')
      .send({ ids: [second.id, first.id] });
    expect(reordered.status).toBe(200);
    expect(reordered.body.data.updated).toBe(2);

    const manual = await user.agent.get('/api/tasks?sort=manual');
    expect(manual.body.data.items.map((item: { id: string }) => item.id)).toEqual([
      second.id,
      first.id,
    ]);

    const bulkUpdate = await user.agent.post('/api/tasks/bulk').send({
      action: 'update',
      ids: [first.id, second.id],
      payload: { priority: 'urgent', addTags: ['batch'] },
    });
    expect(bulkUpdate.status).toBe(200);
    expect(bulkUpdate.body.data.affected).toBe(2);

    const afterBulk = await user.agent.get('/api/tasks?tag=batch');
    expect(afterBulk.body.data.items).toHaveLength(2);

    const bulkComplete = await user.agent
      .post('/api/tasks/bulk')
      .send({ action: 'complete', ids: [first.id, second.id] });
    expect(bulkComplete.status).toBe(200);
    const completed = await Task.findById(first.id);
    expect(completed?.status).toBe('completed');
    expect(completed?.stage).toBe('done');

    const bulkDelete = await user.agent
      .post('/api/tasks/bulk')
      .send({ action: 'delete', ids: [second.id] });
    expect(bulkDelete.status).toBe(200);
    expect(await Task.exists({ _id: second.id })).toBeNull();
  });

  it('supports kanban stage moves that stay in sync with completion', async () => {
    const user = await registerTestUser();
    const task = await createTaskViaApi(user.agent, { title: 'Kanban card' });

    const doing = await user.agent
      .patch(`/api/tasks/${task.id}`)
      .send({ stage: 'doing' });
    expect(doing.status).toBe(200);
    expect(doing.body.data.task.stage).toBe('doing');
    expect(doing.body.data.task.status).toBe('pending');

    const done = await user.agent
      .patch(`/api/tasks/${task.id}`)
      .send({ stage: 'done' });
    expect(done.status).toBe(200);
    expect(done.body.data.task.status).toBe('completed');
    expect(done.body.data.task.completedAt).toBeTruthy();

    const todo = await user.agent
      .patch(`/api/tasks/${task.id}`)
      .send({ stage: 'todo' });
    expect(todo.body.data.task.status).toBe('pending');
    expect(todo.body.data.task.completedAt).toBeNull();
  });

  it('enforces task dependencies and rejects cycles', async () => {
    const user = await registerTestUser();
    const base = await createTaskViaApi(user.agent, { title: 'Base' });
    const dependent = await createTaskViaApi(user.agent, {
      title: 'Dependent',
      dependsOn: [base.id],
    });

    const blocked = await user.agent.post(`/api/tasks/${dependent.id}/complete`);
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.details.code).toBe('DEPENDENCIES_INCOMPLETE');

    const cycle = await user.agent.post(`/api/tasks/${base.id}/dependencies`).send({
      dependsOnId: dependent.id,
    });
    expect(cycle.status).toBe(400);

    const self = await user.agent.post(`/api/tasks/${base.id}/dependencies`).send({
      dependsOnId: base.id,
    });
    expect(self.status).toBe(400);

    const completedBase = await user.agent.post(`/api/tasks/${base.id}/complete`);
    expect(completedBase.status).toBe(200);
    const completedDependent = await user.agent.post(
      `/api/tasks/${dependent.id}/complete`,
    );
    expect(completedDependent.status).toBe(200);

    const removed = await user.agent.delete(
      `/api/tasks/${dependent.id}/dependencies/${base.id}`,
    );
    expect(removed.status).toBe(200);
    expect(removed.body.data.task.dependsOn).toEqual([]);
  });

  it('keeps templates and habits private to their owner', async () => {
    const alice = await registerTestUser();
    const bob = await registerTestUser();

    const template = await alice.agent.post('/api/task-templates').send({
      name: 'Weekly review',
      title: 'Weekly review',
      priority: 'high',
      tags: ['review'],
      estimateMinutes: 30,
      dueOffsetDays: 1,
      subtasks: [{ title: 'Clear inbox' }, { title: 'Plan next week' }],
    });
    expect(template.status).toBe(201);
    const templateId = template.body.data.template.id as string;

    const listed = await alice.agent.get('/api/task-templates');
    expect(listed.body.data.templates).toHaveLength(1);
    expect(listed.body.data.templates[0].subtasks).toHaveLength(2);

    const bobList = await bob.agent.get('/api/task-templates');
    expect(bobList.body.data.templates).toHaveLength(0);
    const bobApply = await bob.agent
      .post(`/api/task-templates/${templateId}/apply`)
      .send({});
    expect(bobApply.status).toBe(404);

    const applied = await alice.agent
      .post(`/api/task-templates/${templateId}/apply`)
      .send({});
    expect(applied.status).toBe(201);
    expect(applied.body.data.task).toMatchObject({
      title: 'Weekly review',
      priority: 'high',
      estimateMinutes: 30,
      tags: ['review'],
    });
    expect(applied.body.data.task.dueDate).toBeTruthy();
    expect(applied.body.data.task.subtasks).toHaveLength(2);

    const habit = await alice.agent.post('/api/habits').send({
      name: 'Read 10 pages',
      frequency: 'daily',
    });
    expect(habit.status).toBe(201);
    const habitId = habit.body.data.habit.id as string;

    const toggled = await alice.agent
      .post(`/api/habits/${habitId}/toggle`)
      .send({ date: '2026-03-02' });
    expect(toggled.status).toBe(200);
    expect(toggled.body.data.habit.completedDates).toContain('2026-03-02');

    const bobToggle = await bob.agent
      .post(`/api/habits/${habitId}/toggle`)
      .send({ date: '2026-03-02' });
    expect(bobToggle.status).toBe(404);

    const habits = await alice.agent.get('/api/habits?today=2026-03-03');
    expect(habits.body.data.habits).toHaveLength(1);
    expect(habits.body.data.habits[0].last7Days).toHaveLength(7);
    expect(habits.body.data.habits[0].bestStreak).toBe(1);

    // Login from a second session still shows the same habit data.
    const relogin = await loginTestUser(alice.email, alice.password);
    const secondList = await relogin.agent.get('/api/habits?today=2026-03-02');
    expect(secondList.body.data.habits[0].completedToday).toBe(true);
  });
});
