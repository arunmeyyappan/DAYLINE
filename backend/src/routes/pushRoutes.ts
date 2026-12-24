import { Router } from 'express';
import {
  getVapidKey,
  subscribePush,
  unsubscribePush,
  listPushSubscriptions,
  testPush,
} from '../controllers/pushController';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { subscribePushSchema, testPushSchema } from '../validators/pushValidators';

const router = Router();
router.use(requireAuth);

router.get('/vapid', getVapidKey);
router.post('/subscribe', validate({ body: subscribePushSchema.shape.body }), subscribePush);
router.delete('/subscribe/:endpoint', unsubscribePush);
router.get('/subscriptions', listPushSubscriptions);
router.post('/test', validate({ body: testPushSchema.shape.body }), testPush);

export default router;