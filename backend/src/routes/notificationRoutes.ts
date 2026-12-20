import { Router } from 'express';
import {
  list,
  markAllRead,
  markRead,
} from '../controllers/notificationController';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { notificationListQuerySchema } from '../validators/analyticsValidators';
import { idParamSchema } from '../validators/common';

const router = Router();
router.use(requireAuth);

router.get('/', validate({ query: notificationListQuerySchema }), list);
router.patch('/:id/read', validate({ params: idParamSchema }), markRead);
router.post('/read-all', markAllRead);

export default router;
