import { app } from './app';
import { env } from './config/env';
import { connectDatabase, disconnectDatabase } from './config/database';
import { fixDuplicateActiveSessions } from './scripts/fixDuplicateActiveSessions';
import { markLegacyUsersVerified } from './scripts/markLegacyUsersVerified';
import { initWebPush } from './services/webPushService';
import { initReminderScheduler } from './services/scheduler';
import {
  AuthAuditLog,
  AuthSession,
  FocusSession,
  OtpCode,
  OtpRateLimit,
} from './models';

async function ensureOtpCodeIndex(): Promise<void> {
  try {
    // Drop the old non-unique index if it exists, then recreate with unique: true
    await OtpCode.collection.dropIndex('email_1_purpose_1');
    // eslint-disable-next-line no-console
    console.log('[database] dropped legacy OtpCode email_1_purpose_1 index');
  } catch (error: unknown) {
    // Ignore "index not found" errors (code 27)
    const err = error as { code?: number };
    if (err.code !== 27) {
      // eslint-disable-next-line no-console
      console.warn('[database] could not drop legacy OtpCode index:', error);
    }
  }
  // Now create all OtpCode indexes (including the unique compound index)
  await OtpCode.createIndexes();
}

async function ensureFocusSessionIndexes(): Promise<void> {
  try {
    // Drop the old non-unique userId_1 index if it exists, then recreate with unique partial index
    await FocusSession.collection.dropIndex('userId_1');
    // eslint-disable-next-line no-console
    console.log('[database] dropped legacy FocusSession userId_1 index');
  } catch (error: unknown) {
    // Ignore "index not found" errors (code 27)
    const err = error as { code?: number };
    if (err.code !== 27) {
      // eslint-disable-next-line no-console
      console.warn('[database] could not drop legacy FocusSession index:', error);
    }
  }
  // Now create all FocusSession indexes (including the unique partial index)
  await FocusSession.createIndexes();
}

async function start(): Promise<void> {
  await connectDatabase();

  // Initialize web push (generates VAPID keys if needed)
  initWebPush();

  // Initialize reminder scheduler
  initReminderScheduler();

  // Ensure no user has duplicate active focus sessions before the unique
  // partial index is created, then create all FocusSession indexes.
  await fixDuplicateActiveSessions();
  await markLegacyUsersVerified();
  await Promise.all([
    ensureFocusSessionIndexes(),
    AuthSession.createIndexes(),
    ensureOtpCodeIndex(),
    OtpRateLimit.createIndexes(),
    AuthAuditLog.createIndexes(),
  ]);

  const server = app.listen(env.PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`\n  DAYLINE API listening on http://localhost:${env.PORT}\n`);
  });

  const shutdown = async (signal: string) => {
    // eslint-disable-next-line no-console
    console.log(`\n[api] ${signal} received — shutting down.`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

start().catch((error) => {
  // eslint-disable-next-line no-console
  console.error('[api] failed to start', error);
  process.exit(1);
});
