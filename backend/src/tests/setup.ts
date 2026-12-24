import { config } from 'dotenv';

// Load backend/.env (when tests are run from the backend workspace) so an
// optional MONGODB_URI_TEST override is respected, then enforce test defaults.
config();

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.MONGODB_URI_TEST ??
  process.env.TEST_MONGODB_URI ??
  'mongodb://127.0.0.1:27017/dayline_test';
process.env.JWT_SECRET =
  'dayline-test-secret-key-with-plenty-of-length-0123456789';
process.env.JWT_EXPIRES_IN = '1h';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.GOOGLE_CLIENT_ID = 'test-google-client-id.apps.googleusercontent.com';
process.env.GOOGLE_CLIENT_SECRET = 'test-google-client-secret';
process.env.GOOGLE_REDIRECT_URI =
  'http://localhost:4000/api/auth/google/callback';
process.env.SERVE_STATIC = 'false';

// Keep SMTP unconfigured in tests so OTP codes are logged to the console
// instead of attempting real (and possibly failing) SMTP delivery.
process.env.SMTP_HOST = '';
process.env.SMTP_USER = '';
process.env.SMTP_PASS = '';
process.env.SMTP_FROM = '';
