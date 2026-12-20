import { randomUUID } from 'node:crypto';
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

export async function registerTestUser(
  overrides: RegisterOverrides = {},
): Promise<RegisteredUser> {
  const agent = request.agent(app);
  const password = overrides.password ?? 'Password123!';
  const payload = {
    name: overrides.name ?? 'Test User',
    email: overrides.email ?? `user-${randomUUID()}@example.com`,
    password,
    timezone: overrides.timezone ?? 'UTC',
  };
  const response = await agent.post('/api/auth/register').send(payload);
  if (response.status !== 201) {
    throw new Error(
      `Registration failed (${response.status}): ${JSON.stringify(response.body)}`,
    );
  }
  const cookies = response.headers['set-cookie'];
  const setCookie = Array.isArray(cookies) ? cookies.join('; ') : String(cookies ?? '');
  return {
    ...response.body.data.user,
    password,
    agent,
    setCookie,
    settings: response.body.data.settings,
  };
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
