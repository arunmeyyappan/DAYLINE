import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import {
  app,
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
  registerTestUser,
} from './helpers';

beforeAll(async () => {
  await connectTestDatabase();
});

beforeEach(async () => {
  await clearTestDatabase();
});

afterAll(async () => {
  await disconnectTestDatabase();
});

describe('health and authentication guards', () => {
  it('exposes a health check', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      data: { status: 'ok', name: 'DAYLINE API' },
    });
  });

  it('rejects protected routes without a session cookie', async () => {
    for (const path of ['/api/tasks', '/api/events?from=2026-01-01&to=2026-01-02', '/api/auth/me', '/api/settings']) {
      const response = await request(app).get(path);
      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    }
  });

  it('returns a structured 404 for unknown API routes', async () => {
    const response = await request(app).get('/api/does-not-exist');
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});

describe('registration', () => {
  it('validates the payload and reports field errors', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: 'short',
    });
    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    const paths = response.body.error.details.map((entry: { path: string }) => entry.path);
    expect(paths).toEqual(expect.arrayContaining(['name', 'email', 'password']));
    expect(response.headers['set-cookie']).toBeUndefined();
  });

  it('creates an account with default settings, a welcome notification and an httpOnly cookie', async () => {
    const agent = request.agent(app);
    const response = await agent.post('/api/auth/register').send({
      name: 'Ada Lovelace',
      email: 'ADA@Example.com',
      password: 'Password123!',
      timezone: 'Europe/London',
    });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    const { user, settings } = response.body.data;
    expect(user).toMatchObject({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      timezone: 'Europe/London',
    });
    expect(user.id).toEqual(expect.any(String));
    expect(user.passwordHash).toBeUndefined();
    expect(user.password).toBeUndefined();
    expect(settings).toMatchObject({
      theme: 'light',
      weekStartsOn: 1,
      timeFormat: '24h',
      dailyFocusGoalMinutes: 120,
      focus: {
        focusMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        longBreakInterval: 4,
      },
      notifications: {
        taskReminders: true,
        eventReminders: true,
        focusReminders: true,
        browserNotifications: false,
      },
    });
    expect(settings.dashboardWidgets).toHaveLength(8);

    const cookie = String(response.headers['set-cookie']);
    expect(cookie).toMatch(/dayline_token=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).not.toMatch(/dayline_token=;/);

    const notifications = await agent.get('/api/notifications');
    expect(notifications.status).toBe(200);
    expect(notifications.body.data.unreadCount).toBe(1);
    expect(notifications.body.data.items[0].type).toBe('system');
  });

  it('rejects duplicate emails regardless of case', async () => {
    await registerTestUser({ email: 'duplicate@example.com' });

    const response = await request(app).post('/api/auth/register').send({
      name: 'Another Person',
      email: 'DUPLICATE@example.com',
      password: 'Password123!',
    });

    expect(response.status).toBe(409);
    expect(response.body.success).toBe(false);
  });
});

describe('session, profile and account lifecycle', () => {
  it('logs in with correct credentials only and returns the current user', async () => {
    const registered = await registerTestUser({
      name: 'Grace Hopper',
      email: 'grace@example.com',
      password: 'CorrectHorse1!',
    });

    const wrong = await request(app).post('/api/auth/login').send({
      email: 'grace@example.com',
      password: 'WrongPassword1!',
    });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error.code).toBe('UNAUTHORIZED');

    const unknown = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'CorrectHorse1!',
    });
    expect(unknown.status).toBe(401);

    const login = await request(app).post('/api/auth/login').send({
      email: 'GRACE@example.com',
      password: 'CorrectHorse1!',
    });
    expect(login.status).toBe(200);
    expect(login.body.data.user).toMatchObject({
      id: registered.id,
      name: 'Grace Hopper',
      email: 'grace@example.com',
    });
    expect(login.body.data.settings.focus.focusMinutes).toBe(25);
    expect(String(login.headers['set-cookie'])).toMatch(/dayline_token=/);

    const me = await registered.agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.data.user.id).toBe(registered.id);
    expect(me.body.data.settings.theme).toBe('light');
  });

  it('updates the profile name and timezone with validation', async () => {
    const user = await registerTestUser();

    const invalid = await user.agent
      .patch('/api/auth/me')
      .send({ name: 'X', timezone: 'Mars/Olympus' });
    expect(invalid.status).toBe(422);
    const paths = invalid.body.error.details.map((entry: { path: string }) => entry.path);
    expect(paths).toEqual(expect.arrayContaining(['name', 'timezone']));

    const empty = await user.agent.patch('/api/auth/me').send({});
    expect(empty.status).toBe(422);

    const updated = await user.agent
      .patch('/api/auth/me')
      .send({ name: 'Renamed User', timezone: 'America/New_York' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.user).toMatchObject({
      id: user.id,
      name: 'Renamed User',
      timezone: 'America/New_York',
    });

    const me = await user.agent.get('/api/auth/me');
    expect(me.body.data.user.name).toBe('Renamed User');
    expect(me.body.data.user.timezone).toBe('America/New_York');
  });

  it('logs out by clearing the session cookie', async () => {
    const user = await registerTestUser();

    const before = await user.agent.get('/api/auth/me');
    expect(before.status).toBe(200);

    const logout = await user.agent.post('/api/auth/logout');
    expect(logout.status).toBe(200);
    expect(logout.body.data).toEqual({ loggedOut: true });
    expect(String(logout.headers['set-cookie'])).toMatch(/dayline_token=;/);

    const after = await user.agent.get('/api/auth/me');
    expect(after.status).toBe(401);
  });

  it('deletes the account only with the correct password and removes its data', async () => {
    const user = await registerTestUser({ email: 'delete-me@example.com' });
    await user.agent.post('/api/tasks').send({ title: 'Temporary task' });

    const wrong = await user.agent
      .delete('/api/auth/me')
      .send({ password: 'NotThePassword!' });
    expect(wrong.status).toBe(401);

    const missing = await user.agent.delete('/api/auth/me').send({});
    expect(missing.status).toBe(422);

    const removed = await user.agent
      .delete('/api/auth/me')
      .send({ password: user.password });
    expect(removed.status).toBe(200);
    expect(removed.body.data).toEqual({ deleted: true });
    expect(String(removed.headers['set-cookie'])).toMatch(/dayline_token=;/);

    const me = await user.agent.get('/api/auth/me');
    expect(me.status).toBe(401);

    const relogin = await request(app).post('/api/auth/login').send({
      email: 'delete-me@example.com',
      password: user.password,
    });
    expect(relogin.status).toBe(401);

    // A fresh account with the same email starts with no leftover data.
    const fresh = await registerTestUser({ email: 'delete-me@example.com' });
    const tasks = await fresh.agent.get('/api/tasks?view=all');
    expect(tasks.status).toBe(200);
    expect(tasks.body.data.items).toHaveLength(0);
  });
});
