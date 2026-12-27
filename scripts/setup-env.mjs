#!/usr/bin/env node
/**
 * Creates backend/.env from backend/.env.example when it does not exist and
 * fills in a cryptographically random JWT secret. No credentials are ever
 * committed to the repository.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const examplePath = resolve(root, 'backend', '.env.example');
const envPath = resolve(root, 'backend', '.env');

if (!existsSync(examplePath)) {
  console.error('backend/.env.example is missing.');
  process.exit(1);
}

if (existsSync(envPath)) {
  console.log('backend/.env already exists — leaving it untouched.');
  process.exit(0);
}

const secret = randomBytes(48).toString('hex');
const contents = readFileSync(examplePath, 'utf8').replace(
  /^JWT_SECRET=.*$/m,
  `JWT_SECRET=${secret}`,
);

writeFileSync(envPath, contents, 'utf8');
console.log('Created backend/.env with a freshly generated JWT secret.');
console.log(
  'Review MONGODB_URI (set it to your MongoDB Atlas connection string) and CLIENT_ORIGIN if your setup differs from the defaults.',
);
