import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, clearTestDatabase, connectTestDatabase, disconnectTestDatabase, registerTestUser } from './helpers';
import { Notification, Task, User } from '../models';
import { deleteAccount, loginUser, loginWithGoogleProfile } from '../services/authService';

beforeAll(async () => {
  await connectTestDatabase();
});

beforeEach(async () => {
  await clearTestDatabase();
});

afterAll(async () => {
  await disconnectTestDatabase();
});

describe('Google OAuth routes', () => {
  it('redirects to Google with a CSRF state cookie and the configured callback', async () => {
    const response = await request(app).get('/api/auth/google');

    expect(response.status).toBe(302);
    const location = new URL(String(response.headers.location));
    expect(location.origin).toBe('https://accounts.google.com');
    expect(location.searchParams.get('client_id')).toBe(
      'test-google-client-id.apps.googleusercontent.com',
    );
    expect(location.searchParams.get('redirect_uri')).toBe(
      'http://localhost:4000/api/auth/google/callback',
    );
    expect(location.searchParams.get('response_type')).toBe('code');
    expect(location.searchParams.get('scope')).toContain('email');

    const state = location.searchParams.get('state');
    expect(state).toMatch(/^[a-f0-9]{64}$/);
    const cookie = String(response.headers['set-cookie']);
    expect(cookie).toMatch(/dayline_oauth_state=/);
    expect(cookie).toContain(`dayline_oauth_state=${state}`);
    expect(cookie).toMatch(/HttpOnly/i);
  });

  it('returns cancelled users to the login page with a safe error code', async () => {
    const response = await request(app).get(
      '/api/auth/google/callback?error=access_denied',
    );
    expect(response.status).toBe(302);
    expect(response.headers.location).toBe(
      'http://localhost:5173/login?error=google_cancelled',
    );
  });

  it('rejects callbacks with a missing or mismatched state without setting a session', async () => {
    const bare = await request(app).get('/api/auth/google/callback?code=abc');
    expect(bare.status).toBe(302);
    expect(bare.headers.location).toBe(
      'http://localhost:5173/login?error=google_failed',
    );
    expect(String(bare.headers['set-cookie'])).not.toMatch(/dayline_token=/);

    const mismatched = await request(app)
      .get('/api/auth/google/callback?code=abc&state=not-the-state')
      .set('Cookie', 'dayline_oauth_state=some-other-state');
    expect(mismatched.status).toBe(302);
    expect(mismatched.headers.location).toBe(
      'http://localhost:5173/login?error=google_failed',
    );
    expect(String(mismatched.headers['set-cookie'])).not.toMatch(/dayline_token=/);
  });
});

describe('Google account handling', () => {
  it('provisions a new Google-only account with default settings and a welcome notification', async () => {
    const result = await loginWithGoogleProfile({
      googleId: 'google-sub-new',
      email: 'New.Person@Example.com',
      name: 'New Person',
    });

    expect(result.user).toMatchObject({
      name: 'New Person',
      email: 'new.person@example.com',
      hasPassword: false,
    });
    expect(result.settings.dailyFocusGoalMinutes).toBe(120);
    expect(result.settings.dashboardWidgets).toHaveLength(10);

    const stored = await User.findById(result.user.id).select('+passwordHash');
    expect(stored?.googleId).toBe('google-sub-new');
    expect(stored?.passwordHash).toBeUndefined();

    const notifications = await Notification.find({ userId: result.user.id });
    expect(notifications).toHaveLength(1);
    expect(notifications[0].title).toBe('Welcome to DAYLINE');

    await expect(
      loginUser({ email: 'new.person@example.com', password: 'anything' }),
    ).rejects.toMatchObject({
      status: 401,
      message: expect.stringMatching(/Google Sign-In/i),
    });
  });

  it('signs an existing Google-linked account back in without duplicating data', async () => {
    const first = await loginWithGoogleProfile({
      googleId: 'google-sub-repeat',
      email: 'repeat@example.com',
      name: 'Repeat User',
    });
    await Task.create({ userId: first.user.id, title: 'Keep me' });

    const second = await loginWithGoogleProfile({
      googleId: 'google-sub-repeat',
      email: 'repeat@example.com',
      name: 'Repeat User Renamed',
    });

    expect(second.user.id).toBe(first.user.id);
    expect(second.user.name).toBe('Repeat User');
    expect(await Task.countDocuments({ userId: first.user.id })).toBe(1);
    expect(await User.countDocuments({ email: 'repeat@example.com' })).toBe(1);
  });

  it('links Google to an existing password account with the same verified email', async () => {
    const existing = await registerTestUser({ email: 'linked@example.com' });
    await existing.agent.post('/api/tasks').send({ title: 'Existing task' });

    const linked = await loginWithGoogleProfile({
      googleId: 'google-sub-linked',
      email: 'linked@example.com',
      name: 'Someone Else',
    });

    expect(linked.user.id).toBe(existing.id);
    expect(linked.user.hasPassword).toBe(true);
    expect(linked.user.name).toBe(existing.name);

    const stored = await User.findById(existing.id);
    expect(stored?.googleId).toBe('google-sub-linked');
    expect(await Task.countDocuments({ userId: existing.id })).toBe(1);

    // Password login still works after linking.
    const viaPassword = await loginUser({
      email: 'linked@example.com',
      password: existing.password,
    });
    expect(viaPassword.user.id).toBe(existing.id);
  });

  it('refuses to link a second Google account to an already-linked email', async () => {
    await loginWithGoogleProfile({
      googleId: 'google-sub-first',
      email: 'taken@example.com',
      name: 'Taken',
    });

    await expect(
      loginWithGoogleProfile({
        googleId: 'google-sub-second',
        email: 'taken@example.com',
        name: 'Other',
      }),
    ).rejects.toMatchObject({ status: 409, code: 'CONFLICT' });
  });

  it('lets a Google-only account delete itself without a password, while password accounts still need one', async () => {
    const google = await loginWithGoogleProfile({
      googleId: 'google-sub-delete',
      email: 'google-delete@example.com',
      name: 'Google Delete',
    });
    await Task.create({ userId: google.user.id, title: 'Remove me' });

    await deleteAccount(google.user.id);
    expect(await User.findById(google.user.id)).toBeNull();
    expect(await Task.countDocuments({ userId: google.user.id })).toBe(0);

    const passwordUser = await registerTestUser({ email: 'pw-delete@example.com' });
    await expect(deleteAccount(passwordUser.id)).rejects.toMatchObject({
      status: 422,
    });
  });
});
