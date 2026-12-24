import { Router } from 'express';
import {
  changeMyPassword,
  confirmMyEmailChange,
  confirmVerificationEmail,
  getOtpConfig,
  listMySessions,
  login,
  loginOtpRequest,
  loginOtpVerify,
  logout,
  me,
  myAuthActivity,
  passwordForgot,
  passwordReset,
  register,
  removeMe,
  requestEmailChange,
  revokeMyOtherSessions,
  revokeMySession,
  sendOtp,
  sendVerificationEmail,
  updateMe,
  verifyOtp,
} from '../controllers/authController';
import {
  googleAuthCallback,
  startGoogleAuth,
  startGoogleLink,
  unlinkGoogle,
} from '../controllers/googleAuthController';
import { requireAuth } from '../middleware/auth';
import { authLimiter } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import {
  authActivityQuerySchema,
  changePasswordSchema,
  deleteAccountSchema,
  emailChangeConfirmSchema,
  emailChangeRequestSchema,
  loginOtpRequestSchema,
  loginOtpVerifySchema,
  loginSchema,
  passwordForgotSchema,
  passwordResetSchema,
  registerSchema,
  sendOtpSchema,
  updateProfileSchema,
  verifyEmailConfirmSchema,
  verifyEmailSendSchema,
  verifyOtpSchema,
} from '../validators/authValidators';
import { objectIdSchema } from '../validators/common';
import { z } from 'zod';

const router = Router();
const sessionIdParamsSchema = z.object({ id: objectIdSchema });

router.get('/config', getOtpConfig);
router.post('/register', authLimiter, validate({ body: registerSchema }), register);
router.post('/login', authLimiter, validate({ body: loginSchema }), login);
router.post('/send-otp', authLimiter, validate({ body: sendOtpSchema }), sendOtp);
router.post('/verify-otp', authLimiter, validate({ body: verifyOtpSchema }), verifyOtp);
router.post('/logout', logout);

// Passwordless email OTP sign-in.
router.post(
  '/login/otp',
  authLimiter,
  validate({ body: loginOtpRequestSchema }),
  loginOtpRequest,
);
router.post(
  '/login/otp/verify',
  authLimiter,
  validate({ body: loginOtpVerifySchema }),
  loginOtpVerify,
);

// Password reset and email verification for unverified accounts.
router.post(
  '/password/forgot',
  authLimiter,
  validate({ body: passwordForgotSchema }),
  passwordForgot,
);
router.post(
  '/password/reset',
  authLimiter,
  validate({ body: passwordResetSchema }),
  passwordReset,
);
router.post(
  '/email/verify/send',
  authLimiter,
  validate({ body: verifyEmailSendSchema }),
  sendVerificationEmail,
);
router.post(
  '/email/verify/confirm',
  authLimiter,
  validate({ body: verifyEmailConfirmSchema }),
  confirmVerificationEmail,
);

// Google Sign-In (server-side authorization-code redirect flow).
router.get('/google', authLimiter, startGoogleAuth);
router.get('/google/callback', authLimiter, googleAuthCallback);
router.get('/google/link', authLimiter, requireAuth, startGoogleLink);

router.get('/me', requireAuth, me);
router.patch(
  '/me',
  requireAuth,
  validate({ body: updateProfileSchema }),
  updateMe,
);
router.delete(
  '/me',
  requireAuth,
  validate({ body: deleteAccountSchema }),
  removeMe,
);

// Signed-in account security actions.
router.patch(
  '/password',
  requireAuth,
  validate({ body: changePasswordSchema }),
  changeMyPassword,
);
router.post(
  '/email/change/request',
  requireAuth,
  validate({ body: emailChangeRequestSchema }),
  requestEmailChange,
);
router.post(
  '/email/change/confirm',
  requireAuth,
  validate({ body: emailChangeConfirmSchema }),
  confirmMyEmailChange,
);

// Google unlink for signed-in accounts (linking is done via GET /google/link).
router.post('/google/unlink', requireAuth, unlinkGoogle);

// Active session management and auth audit log.
router.get('/sessions', requireAuth, listMySessions);
router.delete('/sessions', requireAuth, revokeMyOtherSessions);
router.delete(
  '/sessions/:id',
  requireAuth,
  validate({ params: sessionIdParamsSchema }),
  revokeMySession,
);
router.get(
  '/activity',
  requireAuth,
  validate({ query: authActivityQuerySchema }),
  myAuthActivity,
);

export default router;
