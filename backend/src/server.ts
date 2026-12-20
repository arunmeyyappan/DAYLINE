import { app } from './app';
import { env } from './config/env';
import { connectDatabase, disconnectDatabase } from './config/database';

async function start(): Promise<void> {
  await connectDatabase();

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
