import { Router } from 'express';
import {
  login,
  logout,
  me,
  register,
  removeMe,
  updateMe,
} from '../controllers/authController';
import {
  googleAuthCallback,
  startGoogleAuth,
} from '../controllers/googleAuthController';
import { requireAuth } from '../middleware/auth';
import { authLimiter } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import {
  deleteAccountSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '../validators/authValidators';

const router = Router();

router.post('/register', authLimiter, validate({ body: registerSchema }), register);
router.post('/login', authLimiter, validate({ body: loginSchema }), login);
router.post('/logout', logout);

// Google Sign-In (server-side authorization-code redirect flow).
router.get('/google', authLimiter, startGoogleAuth);
router.get('/google/callback', authLimiter, googleAuthCallback);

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

export default router;
