import { randomUUID } from 'node:crypto';
import { expect, vi } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../app';
import { connectDatabase, disconnectDatabase } from '../config/database';

export const app = createApp();
export type TestAgent = ReturnType<typeof request.agent>;

export async function connectTestDatabase(): Promise<void> {
  await connectDatabase(process.env.MONGODB_URI);
}

export async function clearTestDatabase(): Promise<void> {
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
}

export async function disconnectTestDatabase(): Promise<void> {
  await disconnectDatabase();
}

export interface RegisteredUser {
  id: string;
  name: string;
  email: string;
  timezone: string;
  password: string;
  agent: TestAgent;
  setCookie: string;
  settings: Record<string, any>;
}

export interface RegisterOverrides {
  name?: string;
  email?: string;
  password?: string;
  timezone?: string;
}

function extractCookieValue(setCookie: unknown, name: string): string | null {
  const entries = Array.isArray(setCookie) ? setCookie : [String(setCookie ?? '')];
  for (const entry of entries) {
    const match = new RegExp(`${name}=([^;]+)`).exec(String(entry));
    if (match) return decodeURIComponent(match[1]);
  }
  return null;
}

/** Adds the double-submit CSRF header to every request made by a test agent. */
function attachCsrfHeader(agent: TestAgent, token: string): void {
  const methods = ['get', 'post', 'patch', 'put', 'delete', 'options'] as const;
  for (const method of methods) {
    const original = agent[method].bind(agent) as (...args: unknown[]) => any;
    (agent as unknown as Record<string, unknown>)[method] = (...args: unknown[]) =>
      original(...args).set('x-csrf-token', token);
  }
}

/** Captures the OTP code logged to the console while running `action`. */
export async function captureOtp<T>(
  action: () => Promise<T>,
): Promise<{ result: T; code: string | null }> {
  let captured: string | null = null;
  const originalLog = console.log.bind(console);
  const logSpy = vi
    .spyOn(console, 'log')
    .mockImplementation((...args: unknown[]) => {
      const message = args.join(' ');
      const match = /code for [^:]+: (\d+)/.exec(message);
      if (match) captured = match[1];
      // eslint-disable-next-line no-console
      originalLog(...args);
    });
  try {
    const result = await action();
    return { result, code: captured };
  } finally {
    logSpy.mockRestore();
  }
}

/** Logs in through the API and returns a CSRF-aware authenticated agent. */
export async function loginTestUser(
  email: string,
  password: string,
): Promise<{ agent: TestAgent; response: request.Response }> {
  const agent = request.agent(app);
  const response = await agent.post('/api/auth/login').send({ email, password });
  const csrfToken = extractCookieValue(response.headers['set-cookie'], 'dayline_csrf');
  if (csrfToken) attachCsrfHeader(agent, csrfToken);
  return { agent, response };
}

/**
 * Registers a user through the full OTP flow:
 * 1. POST /api/auth/register (starts OTP registration, no session yet)
 * 2. Reads the OTP code logged to the console (SMTP is unconfigured in tests)
 * 3. POST /api/auth/verify-otp (creates the account and sets the cookie)
 *
 * Returns an authenticated supertest agent plus the registered user's data.
 */
export async function registerTestUser(
  overrides: RegisterOverrides = {},
): Promise<RegisteredUser> {
  const agent = request.agent(app);
  const password = overrides.password ?? 'Password123!';
  const email = (overrides.email ?? `user-${randomUUID()}@example.com`).toLowerCase();

  // Capture the OTP code that sendOtpEmail logs to the console when SMTP is off.
  let otpCode: string | null = null;
  const originalLog = console.log.bind(console);
  const logSpy = vi
    .spyOn(console, 'log')
    .mockImplementation((...args: unknown[]) => {
      const message = args.join(' ');
      const match = /code for [^:]+: (\d+)/.exec(message);
      if (match) otpCode = match[1];
      // eslint-disable-next-line no-console
      originalLog(...args);
    });

  try {
    const registerResponse = await agent.post('/api/auth/register').send({
      name: overrides.name ?? 'Test User',
      email,
      password,
      timezone: overrides.timezone ?? 'UTC',
    });
    if (registerResponse.status !== 201) {
      throw new Error(
        `Registration failed (${registerResponse.status}): ${JSON.stringify(registerResponse.body)}`,
      );
    }
    // Registration no longer creates a session or returns a user/cookie.
    expect(registerResponse.body.data.otpSent).toBe(true);
    expect(registerResponse.body.data.emailVerified).toBe(false);
    expect(String(registerResponse.headers['set-cookie'] ?? '')).not.toMatch(/dayline_token=/);

    if (!otpCode) {
      throw new Error(
        'Could not capture the OTP code from the console (is SMTP configured in tests?).',
      );
    }

    const verifyResponse = await agent
      .post('/api/auth/verify-otp')
      .send({ email, code: otpCode, purpose: 'register' });
    if (verifyResponse.status !== 200) {
      throw new Error(
        `OTP verification failed (${verifyResponse.status}): ${JSON.stringify(verifyResponse.body)}`,
      );
    }

    const cookies = verifyResponse.headers['set-cookie'];
    const setCookie = Array.isArray(cookies) ? cookies.join('; ') : String(cookies ?? '');
    const csrfToken =
      extractCookieValue(registerResponse.headers['set-cookie'], 'dayline_csrf') ??
      extractCookieValue(verifyResponse.headers['set-cookie'], 'dayline_csrf');
    if (csrfToken) {
      attachCsrfHeader(agent, csrfToken);
    }
    const { user, settings } = verifyResponse.body.data;
    return {
      ...user,
      password,
      agent,
      setCookie,
      settings,
    };
  } finally {
    logSpy.mockRestore();
  }
}

/** Today's YYYY-MM-DD key in the given timezone (UTC by default). */
export function dateKeyNow(timezone = 'UTC'): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function addDaysToKey(key: string, amount: number): string {
  const date = new Date(`${key}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}
