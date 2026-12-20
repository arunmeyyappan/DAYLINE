import mongoose from 'mongoose';
import { env } from './env';

export async function connectDatabase(uri: string = env.MONGODB_URI): Promise<void> {
  mongoose.set('strictQuery', true);

  mongoose.connection.on('error', (error) => {
    // eslint-disable-next-line no-console
    console.error('[database] connection error', error);
  });

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 8000,
    maxPoolSize: 10,
  });

  if (!env.isTest) {
    // eslint-disable-next-line no-console
    console.log(`[database] connected to ${mongoose.connection.name}`);
  }
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}
