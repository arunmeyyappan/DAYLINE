import { Router } from 'express';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { validate } from '../middleware/validation';
import { asyncHandler } from '../middleware/asyncHandler';
import * as authController from '../controllers/authController';
import { registerSchema, loginSchema, refreshTokenSchema, changePasswordSchema, updateProfileSchema, userSettingsSchema } from '../utils/validationSchemas';

const router = Router();

// Public routes
router.post('/register', validate(registerSchema), asyncHandler(authController.register));
router.post('/login', validate(loginSchema), asyncHandler(authController.login));
router.post('/refresh', validate(refreshTokenSchema), asyncHandler(authController.refreshToken));

// Protected routes
router.post('/logout', authenticate, asyncHandler(authController.logout));
router.get('/me', authenticate, asyncHandler(authController.getMe));
router.patch('/me', authenticate, validate(updateProfileSchema), asyncHandler(authController.updateMe));
router.patch('/me/settings', authenticate, validate(userSettingsSchema), asyncHandler(authController.updateSettings));
router.post('/me/password', authenticate, validate(changePasswordSchema), asyncHandler(authController.changePassword));

// Device registration
router.post('/device/register', authenticate, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const { deviceId, type, name, platform, platformVersion, appVersion, publicKey } = req.body;
  
  // In a real implementation, you would save/update the device
  // For now, just return success
  res.json({ success: true, message: 'Device registered' });
}));

export default router;