import { Router } from 'express';
import {
  getMySettings,
  updateMySettings,
} from '../controllers/settingsController';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { updateSettingsSchema } from '../validators/settingsValidators';

const router = Router();
router.use(requireAuth);

router.get('/', getMySettings);
router.patch('/', validate({ body: updateSettingsSchema }), updateMySettings);

export default router;
