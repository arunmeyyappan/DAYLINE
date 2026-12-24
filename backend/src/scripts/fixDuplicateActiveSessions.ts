/**
 * One-time migration: completes/cancels duplicate active focus sessions so the
 * unique partial index `{ userId: 1 }` (partial on status running/paused) can
 * be created safely on databases that already contain data.
 *
 * For every user with more than one active session, the most recently started
 * session is kept and every older active session is marked cancelled.
 *
 * Usage:
 *   tsx src/scripts/fixDuplicateActiveSessions.ts
 */
import { connectDatabase, disconnectDatabase } from '../config/database';
import { FocusSession } from '../models';

export async function fixDuplicateActiveSessions(): Promise<void> {
  // Find users that have more than one active (running or paused) session.
  const duplicates = await FocusSession.aggregate<{ _id: unknown; count: number }>([
    {
      $match: { status: { $in: ['running', 'paused'] } },
    },
    { $group: { _id: '$userId', count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
  ]);

  let fixedUsers = 0;
  let fixedSessions = 0;

  for (const { _id: userId } of duplicates) {
    // Keep the most recently started active session; cancel the rest.
    const active = await FocusSession.find({
      userId,
      status: { $in: ['running', 'paused'] },
    })
      .sort({ startedAt: -1 })
      .lean<{ _id: unknown; status: string }[]>();

    const toCancel = active.slice(1);
    for (const session of toCancel) {
      await FocusSession.updateOne(
        { _id: session._id },
        {
          $set: {
            status: 'cancelled',
            endedAt: new Date(),
            pausedAt: null,
          },
        },
      );
      fixedSessions += 1;
    }
    fixedUsers += 1;
  }

  // eslint-disable-next-line no-console
  console.log(
    `[migration] fixDuplicateActiveSessions: cancelled ${fixedSessions} duplicate active session(s) across ${fixedUsers} user(s).`,
  );
}

async function main(): Promise<void> {
  await connectDatabase();
  try {
    await fixDuplicateActiveSessions();
  } finally {
    await disconnectDatabase();
  }
}

// Only run automatically when executed directly (e.g. `tsx src/scripts/...`);
// importing this module from server.ts must not start a second connection.
if (require.main === module) {
  main().catch((error) => {
    // eslint-disable-next-line no-console
    console.error('[migration] fixDuplicateActiveSessions failed:', error);
    process.exit(1);
  });
}
