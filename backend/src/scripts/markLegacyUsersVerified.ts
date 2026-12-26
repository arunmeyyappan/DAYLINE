import { User } from '../models';

/**
 * Grandfather accounts created before email verification existed. New
 * registrations are only persisted after OTP verification, so any stored
 * account with `emailVerified: false` predates the verification flow. Marking
 * them verified lets existing users sign in while new accounts stay enforced.
 */
export async function markLegacyUsersVerified(): Promise<number> {
  const result = await User.updateMany(
    { emailVerified: { $ne: true } },
    { $set: { emailVerified: true } },
  );
  return result.modifiedCount ?? 0;
}

if (require.main === module) {
  void (async () => {
    const { connectDatabase, disconnectDatabase } = await import('../config/database.js');
    await connectDatabase();
    const updated = await markLegacyUsersVerified();
    // eslint-disable-next-line no-console
    console.log(`[migration] marked ${updated} legacy account(s) as email-verified.`);
    await disconnectDatabase();
  })().catch((error) => {
    // eslint-disable-next-line no-console
    console.error('[migration] failed to mark legacy users verified', error);
    process.exit(1);
  });
}
