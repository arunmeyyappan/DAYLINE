import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import {
  app,
  captureOtp,
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
  loginTestUser,
  registerTestUser,
} from './helpers';
import { AuthSession, User } from '../models';
import { linkGoogleToUser, unlinkGoogle } from '../services/authService';

beforeAll(async () => {
  await connectTestDatabase();
});

beforeEach(async () => {
  await clearTestDatabase();
});

afterAll(async () => {
  await disconnectTestDatabase();
});

function readSetCookie(header: unknown, name: string): string | null {
  const entries = Array.isArray(header) ? header : [String(header ?? '')];
  for (const entry of entries) {
    const match = new RegExp(`(?:^|,\\s*|\\s)${name}=([^;]+)`).exec(String(entry));
    if (match) return decodeURIComponent(match[1]);
  }
  return null;
}

describe('CSRF protection', () => {
  it('rejects cookie-authenticated mutations without the CSRF header', async () => {
    const registered = await registerTestUser();
    const agent = request.agent(app);
    const login = await agent
      .post('/api/auth/login')
      .send({ email: registered.email, password: registered.password });
    expect(login.status).toBe(200);
    const csrfToken = readSetCookie(login.headers['set-cookie'], 'dayline_csrf');
    expect(csrfToken).toMatch(/^[a-f0-9]{64}$/);
    // Cross-origin frontends read the token from this exposed response header.
    expect(login.headers['x-csrf-token']).toBe(csrfToken);

    const blocked = await agent.patch('/api/auth/me').send({ name: 'No CSRF' });
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('CSRF_FAILED');

    const wrong = await agent
      .patch('/api/auth/me')
      .set('x-csrf-token', '0'.repeat(64))
      .send({ name: 'Wrong CSRF' });
    expect(wrong.status).toBe(403);

    const allowed = await agent
      .patch('/api/auth/me')
      .set('x-csrf-token', csrfToken!)
      .send({ name: 'Valid CSRF' });
    expect(allowed.status).toBe(200);
    expect(allowed.body.data.user.name).toBe('Valid CSRF');
  });

  it('exempts Bearer-token API clients from CSRF checks', async () => {
    const registered = await registerTestUser();
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: registered.email, password: registered.password });
    const token = readSetCookie(login.headers['set-cookie'], 'dayline_token');
    expect(token).not.toBeNull();

    const updated = await request(app)
      .patch('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Bearer User' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.user.name).toBe('Bearer User');
  });
});

describe('active session management', () => {
  it('lists sessions, flags the current one and revokes individual or other sessions', async () => {
    const user = await registerTestUser();
    const second = await loginTestUser(user.email, user.password);
    const third = await loginTestUser(user.email, user.password);
    expect(second.response.status).toBe(200);
    expect(third.response.status).toBe(200);

    const list = await user.agent.get('/api/auth/sessions');
    expect(list.status).toBe(200);
    const sessions = list.body.data.sessions as Array<{
      id: string;
      current: boolean;
      userAgent: string;
    }>;
    expect(sessions.length).toBeGreaterThanOrEqual(3);
    expect(sessions.filter((session) => session.current)).toHaveLength(1);
    expect(sessions.every((session) => typeof session.userAgent === 'string')).toBe(true);

    const other = sessions.find((session) => !session.current)!;
    const revoked = await user.agent.delete(`/api/auth/sessions/${other.id}`);
    expect(revoked.status).toBe(200);
    expect(revoked.body.data.revoked).toBe(true);

    const removed = await third.agent.get('/api/auth/me');
    // The revoked session may belong to the second or third login; at least
    // one of them must now be unauthenticated.
    const secondMe = await second.agent.get('/api/auth/me');
    expect([removed.status, secondMe.status]).toContain(401);

    const revokeOthers = await user.agent.delete('/api/auth/sessions');
    expect(revokeOthers.status).toBe(200);
    expect(revokeOthers.body.data.revoked).toBeGreaterThanOrEqual(1);

    const remaining = await user.agent.get('/api/auth/sessions');
    expect(remaining.body.data.sessions).toHaveLength(1);
    expect(remaining.body.data.sessions[0].current).toBe(true);

    const revokedAll = await AuthSession.countDocuments({
      userId: user.id,
      revokedAt: { $ne: null },
    });
    expect(revokedAll).toBeGreaterThanOrEqual(2);
  });

  it('rejects revoking a session that belongs to someone else', async () => {
    const alice = await registerTestUser();
    const bob = await registerTestUser();
    const bobSessions = await bob.agent.get('/api/auth/sessions');
    const bobSessionId = bobSessions.body.data.sessions[0].id as string;

    const attempt = await alice.agent.delete(`/api/auth/sessions/${bobSessionId}`);
    expect(attempt.status).toBe(404);
  });

  it('records authentication activity for the current user only', async () => {
    const user = await registerTestUser();
    const activity = await user.agent.get('/api/auth/activity');
    expect(activity.status).toBe(200);
    const actions = (activity.body.data.events as Array<{ action: string }>).map(
      (event) => event.action,
    );
    // Events recorded before the account existed (like register_request) are
    // not tied to a user id; account-scoped events are returned here.
    expect(actions).toEqual(expect.arrayContaining(['register_verify']));
  });
});

describe('password change and reset', () => {
  it('changes the password after confirming the current one and signs out other devices', async () => {
    const user = await registerTestUser();
    const other = await loginTestUser(user.email, user.password);

    const wrong = await user.agent.patch('/api/auth/password').send({
      currentPassword: 'NotMyPassword1!',
      newPassword: 'NewPassword123!',
    });
    expect(wrong.status).toBe(401);

    const missing = await user.agent.patch('/api/auth/password').send({
      newPassword: 'NewPassword123!',
    });
    expect(missing.status).toBe(422);

    const changed = await user.agent.patch('/api/auth/password').send({
      currentPassword: user.password,
      newPassword: 'NewPassword123!',
    });
    expect(changed.status).toBe(200);
    expect(changed.body.data.user.hasPassword).toBe(true);

    expect((await other.agent.get('/api/auth/me')).status).toBe(401);
    expect((await user.agent.get('/api/auth/me')).status).toBe(200);

    const oldLogin = await loginTestUser(user.email, user.password);
    expect(oldLogin.response.status).toBe(401);
    const newLogin = await loginTestUser(user.email, 'NewPassword123!');
    expect(newLogin.response.status).toBe(200);
  });

  it('resets a forgotten password with an emailed code and revokes every session', async () => {
    const user = await registerTestUser();
    const other = await loginTestUser(user.email, user.password);

    const unknown = await captureOtp(() =>
      request(app).post('/api/auth/password/forgot').send({ email: 'no-such@example.com' }),
    );
    expect(unknown.result.status).toBe(200);
    expect(unknown.result.body.data).toMatchObject({ sent: true });
    expect(unknown.code).toBeNull();

    const requested = await captureOtp(() =>
      request(app).post('/api/auth/password/forgot').send({ email: user.email }),
    );
    expect(requested.result.status).toBe(200);
    expect(requested.code).toMatch(new RegExp(`^\\d{6}$`));
    expect(requested.result.body.data).toEqual(unknown.result.body.data);

    const wrongCode = await request(app).post('/api/auth/password/reset').send({
      email: user.email,
      code: '000000' === requested.code ? '111111' : '000000',
      newPassword: 'ResetPassword123!',
    });
    expect(wrongCode.status).toBe(401);

    const reset = await request(app).post('/api/auth/password/reset').send({
      email: user.email,
      code: requested.code,
      newPassword: 'ResetPassword123!',
    });
    expect(reset.status).toBe(200);
    expect(reset.body.data.reset).toBe(true);

    expect((await user.agent.get('/api/auth/me')).status).toBe(401);
    expect((await other.agent.get('/api/auth/me')).status).toBe(401);

    expect((await loginTestUser(user.email, user.password)).response.status).toBe(401);
    expect((await loginTestUser(user.email, 'ResetPassword123!')).response.status).toBe(200);
  });
});

describe('email change and verification', () => {
  it('changes the email address only after confirming the new address with a code', async () => {
    const user = await registerTestUser({ email: 'old-address@example.com' });
    const newEmail = 'new-address@example.com';

    const wrongPassword = await user.agent.post('/api/auth/email/change/request').send({
      newEmail,
      password: 'WrongPassword1!',
    });
    expect(wrongPassword.status).toBe(401);

    const taken = await registerTestUser({ email: 'taken@example.com' });
    const conflict = await user.agent.post('/api/auth/email/change/request').send({
      newEmail: taken.email,
      password: user.password,
    });
    expect(conflict.status).toBe(409);

    const requested = await captureOtp(() =>
      user.agent.post('/api/auth/email/change/request').send({
        newEmail,
        password: user.password,
      }),
    );
    expect(requested.result.status).toBe(200);
    expect(requested.code).not.toBeNull();

    const wrongCode = await user.agent.post('/api/auth/email/change/confirm').send({
      newEmail,
      code: '000000' === requested.code ? '111111' : '000000',
    });
    expect(wrongCode.status).toBe(401);

    const confirmed = await user.agent.post('/api/auth/email/change/confirm').send({
      newEmail,
      code: requested.code,
    });
    expect(confirmed.status).toBe(200);
    expect(confirmed.body.data.user.email).toBe(newEmail);

    expect((await loginTestUser(user.email, user.password)).response.status).toBe(401);
    expect((await loginTestUser(newEmail, user.password)).response.status).toBe(200);

    const me = await user.agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe(newEmail);
  });

  it('prompts legacy unverified accounts to verify by email without locking them out', async () => {
    const email = 'legacy@example.com';
    const password = 'LegacyPassword123!';
    const passwordHash = await bcrypt.hash(password, 4);
    const legacy = await User.create({
      name: 'Legacy User',
      email,
      passwordHash,
      emailVerified: false,
      timezone: 'UTC',
    });

    const blocked = await request(app).post('/api/auth/login').send({ email, password });
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('EMAIL_NOT_VERIFIED');
    expect(blocked.body.error.details).toMatchObject({ email, needsVerification: true });

    const sent = await captureOtp(() =>
      request(app).post('/api/auth/email/verify/send').send({ email }),
    );
    expect(sent.result.status).toBe(200);
    expect(sent.code).not.toBeNull();

    const confirmed = await request(app)
      .post('/api/auth/email/verify/confirm')
      .send({ email, code: sent.code });
    expect(confirmed.status).toBe(200);
    expect(confirmed.body.data.emailVerified).toBe(true);
    expect(confirmed.body.data.user.id).toBe(legacy.id);
    expect(String(confirmed.headers['set-cookie'])).toMatch(/dayline_token=/);

    const stored = await User.findById(legacy.id);
    expect(stored?.emailVerified).toBe(true);

    const login = await loginTestUser(email, password);
    expect(login.response.status).toBe(200);
  });
});

describe('passwordless email OTP login', () => {
  it('requests a code generically and signs in with the correct code', async () => {
    const user = await registerTestUser();

    const unknown = await captureOtp(() =>
      request(app).post('/api/auth/login/otp').send({ email: 'nobody@example.com' }),
    );
    expect(unknown.result.status).toBe(200);
    expect(unknown.result.body.data.sent).toBe(true);
    expect(unknown.code).toBeNull();

    const requested = await captureOtp(() =>
      request(app).post('/api/auth/login/otp').send({ email: user.email }),
    );
    expect(requested.result.status).toBe(200);
    expect(requested.code).not.toBeNull();

    const wrong = await request(app)
      .post('/api/auth/login/otp/verify')
      .send({ email: user.email, code: '000000' === requested.code ? '111111' : '000000' });
    expect(wrong.status).toBe(401);

    const agent = request.agent(app);
    const verified = await agent
      .post('/api/auth/login/otp/verify')
      .send({ email: user.email, code: requested.code });
    expect(verified.status, JSON.stringify(verified.body)).toBe(200);
    expect(verified.body.data.user.id).toBe(user.id);
    expect(String(verified.headers['set-cookie'])).toMatch(/dayline_token=/);

    const csrf = readSetCookie(verified.headers['set-cookie'], 'dayline_csrf');
    const me = await agent
      .get('/api/auth/me')
      .set('x-csrf-token', csrf ?? '');
    expect(me.status).toBe(200);
    expect(me.body.data.user.id).toBe(user.id);
  });

  it('enforces the per-email resend cooldown', async () => {
    const user = await registerTestUser();
    const resend = await user.agent
      .post('/api/auth/send-otp')
      .send({ email: user.email, purpose: 'register' });
    expect(resend.status).toBe(429);
    expect(resend.body.error.code).toBe('RATE_LIMITED');
  });
});

describe('Google link and unlink', () => {
  it('links Google to a signed-in password account and unlinks it again', async () => {
    const user = await registerTestUser({ email: 'google-link@example.com' });

    const start = await user.agent.get('/api/auth/google/link');
    expect(start.status).toBe(302);
    const location = new URL(String(start.headers.location));
    expect(location.origin).toBe('https://accounts.google.com');
    expect(String(start.headers['set-cookie'])).toContain('dayline_oauth_mode=link');

    const linked = await linkGoogleToUser(user.id, {
      googleId: 'google-sub-link',
      email: user.email,
    });
    expect(linked.hasGoogle).toBe(true);

    const mismatch = await user.agent.patch('/api/auth/me').send({ name: 'Still Works' });
    expect(mismatch.status).toBe(200);

    const unlinked = await user.agent.post('/api/auth/google/unlink');
    expect(unlinked.status).toBe(200);
    expect(unlinked.body.data.user.hasGoogle).toBe(false);

    const again = await user.agent.post('/api/auth/google/unlink');
    expect(again.status).toBe(400);
  });

  it('prevents a Google-only account from unlinking without first setting a password', async () => {
    const user = await User.create({
      name: 'Google Only',
      email: 'google-only@example.com',
      googleId: 'google-sub-only',
      emailVerified: true,
      timezone: 'UTC',
    });

    await expect(unlinkGoogle(user.id)).rejects.toMatchObject({ status: 422 });
  });
});
