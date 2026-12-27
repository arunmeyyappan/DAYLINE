import 'dotenv/config';
import { z } from 'zod';

const optionalTrimmed = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().optional(),
);

const optionalUrl = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().url().optional(),
);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET must be at least 32 characters long'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  COOKIE_NAME: z.string().default('dayline_token'),
  COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  COOKIE_SECURE: z.enum(['true', 'false']).optional(),
  SERVE_STATIC: z.string().default('true'),

  // Where users are sent after OAuth sign-in (defaults to the first CLIENT_ORIGIN).
  FRONTEND_URL: optionalUrl,

  // Google OAuth (server-side authorization-code flow). Optional: when any of
  // these are missing, the Google routes redirect back to /login with an error.
  GOOGLE_CLIENT_ID: optionalTrimmed,
  GOOGLE_CLIENT_SECRET: optionalTrimmed,
  GOOGLE_REDIRECT_URI: optionalUrl,

  // Cloudinary (server-side signed profile-picture uploads). Optional: when
  // missing, avatar uploads return 503 and the rest of the app works normally.
  CLOUDINARY_CLOUD_NAME: optionalTrimmed,
  CLOUDINARY_API_KEY: optionalTrimmed,
  CLOUDINARY_API_SECRET: optionalTrimmed,

  // SMTP mail transport used to deliver OTP codes. Optional: when incomplete,
  // codes are logged to the console instead of being emailed.
  SMTP_HOST: optionalTrimmed,
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: optionalTrimmed,
  SMTP_PASS: optionalTrimmed,
  SMTP_FROM_NAME: z.string().default('DAYLINE'),
  SMTP_FROM: optionalTrimmed,

  // OTP one-time password configuration.
  OTP_LENGTH: z.coerce.number().int().min(4).max(10).default(6),
  OTP_EXPIRES_IN_MINUTES: z.coerce.number().int().positive().default(10),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  OTP_MAX_PER_HOUR: z.coerce.number().int().positive().default(10),
  OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().nonnegative().default(60),

  // VAPID email for Web Push (used in VAPID subject for push notifications).
  VAPID_EMAIL: optionalTrimmed,
  // Persistent Web Push VAPID key pair. Strongly recommended in production so
  // push subscriptions survive server restarts (generate with
  // `npx web-push generate-vapid-keys`).
  VAPID_PUBLIC_KEY: optionalTrimmed,
  VAPID_PRIVATE_KEY: optionalTrimmed,
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  // eslint-disable-next-line no-console
  console.error(
    `\nDAYLINE could not start because the environment is misconfigured:\n${issues}\n\n` +
      'Create backend/.env from backend/.env.example (or run `npm run setup` at the repository root).\n',
  );
  process.exit(1);
}

const allowedOrigins = parsed.data.CLIENT_ORIGIN.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const isProduction = parsed.data.NODE_ENV === 'production';

function isLocalMongoUri(uri: string): boolean {
  try {
    const hostname = new URL(uri).hostname.toLowerCase();
    return ['localhost', '127.0.0.1', '0.0.0.0', '::1', '[::1]'].includes(hostname);
  } catch {
    return /(?:^|@)(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::|\/|$)/i.test(uri);
  }
}

if ((isProduction || process.env.RENDER === 'true') && isLocalMongoUri(parsed.data.MONGODB_URI)) {
  // eslint-disable-next-line no-console
  console.error(
    '\nDAYLINE cannot connect to a local MongoDB in production or on Render.\n' +
      'Set MONGODB_URI in the Render dashboard (Environment tab) to your MongoDB Atlas connection string:\n' +
      '  mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/dayline?retryWrites=true&w=majority\n' +
      'Also allow Render to reach Atlas under Atlas -> Network Access, and URL-encode special characters in the password.\n',
  );
  process.exit(1);
}

const smtpConfigured = Boolean(
  parsed.data.SMTP_HOST &&
    parsed.data.SMTP_USER &&
    parsed.data.SMTP_PASS &&
    parsed.data.SMTP_FROM,
);

if (isProduction && !smtpConfigured) {
  // Registration, passwordless sign-in and password resets all depend on OTP
  // emails. Falling back to printing codes to the server console would make
  // those flows fail silently for real users in production.
  // eslint-disable-next-line no-console
  console.error(
    '\nDAYLINE cannot start in production without SMTP email delivery configured.\n' +
      'Set SMTP_HOST, SMTP_USER, SMTP_PASS and SMTP_FROM in backend/.env (see backend/.env.example).\n',
  );
  process.exit(1);
}

const vapidConfigured = Boolean(
  parsed.data.VAPID_PUBLIC_KEY && parsed.data.VAPID_PRIVATE_KEY,
);

if (Boolean(parsed.data.VAPID_PUBLIC_KEY) !== Boolean(parsed.data.VAPID_PRIVATE_KEY)) {
  // eslint-disable-next-line no-console
  console.error(
    '\nDAYLINE could not start because the VAPID key pair is incomplete:\n' +
      '  set BOTH VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY, or leave both blank.\n',
  );
  process.exit(1);
}

const googleConfigured = Boolean(
  parsed.data.GOOGLE_CLIENT_ID &&
    parsed.data.GOOGLE_CLIENT_SECRET &&
    parsed.data.GOOGLE_REDIRECT_URI,
);

const cloudinaryConfigured = Boolean(
  parsed.data.CLOUDINARY_CLOUD_NAME &&
    parsed.data.CLOUDINARY_API_KEY &&
    parsed.data.CLOUDINARY_API_SECRET,
);

export const env = {
  ...parsed.data,
  isProduction,
  isTest: parsed.data.NODE_ENV === 'test',
  allowedOrigins,
  serveStatic: parsed.data.SERVE_STATIC !== 'false',
  frontendUrl: parsed.data.FRONTEND_URL ?? allowedOrigins[0] ?? 'http://localhost:5173',
  cookieSameSite: parsed.data.COOKIE_SAMESITE,
  cookieSecure:
    parsed.data.COOKIE_SECURE !== undefined
      ? parsed.data.COOKIE_SECURE === 'true'
      : isProduction,
  google: {
    configured: googleConfigured,
    clientId: parsed.data.GOOGLE_CLIENT_ID,
    clientSecret: parsed.data.GOOGLE_CLIENT_SECRET,
    redirectUri: parsed.data.GOOGLE_REDIRECT_URI,
  },
  cloudinary: {
    configured: cloudinaryConfigured,
    cloudName: parsed.data.CLOUDINARY_CLOUD_NAME,
    apiKey: parsed.data.CLOUDINARY_API_KEY,
    apiSecret: parsed.data.CLOUDINARY_API_SECRET,
  },
  smtp: {
    configured: smtpConfigured,
    host: parsed.data.SMTP_HOST,
    port: parsed.data.SMTP_PORT,
    user: parsed.data.SMTP_USER,
    pass: parsed.data.SMTP_PASS,
    fromName: parsed.data.SMTP_FROM_NAME,
    from: parsed.data.SMTP_FROM,
  },
  otp: {
    length: parsed.data.OTP_LENGTH,
    expiresInMinutes: parsed.data.OTP_EXPIRES_IN_MINUTES,
    maxAttempts: parsed.data.OTP_MAX_ATTEMPTS,
    maxPerHour: parsed.data.OTP_MAX_PER_HOUR,
    resendCooldownSeconds: parsed.data.OTP_RESEND_COOLDOWN_SECONDS,
  },
  vapidEmail: parsed.data.VAPID_EMAIL ?? 'admin@dayline.app',
  vapid: {
    configured: vapidConfigured,
    publicKey: parsed.data.VAPID_PUBLIC_KEY,
    privateKey: parsed.data.VAPID_PRIVATE_KEY,
  },
};
