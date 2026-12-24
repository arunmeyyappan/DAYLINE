import { Router } from 'express';
import {
  active,
  cancel,
  complete,
  history,
  pause,
  resume,
  saveNote,
  start,
  stats,
} from '../controllers/focusController';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  focusHistoryQuerySchema,
  focusIdParamsSchema,
  focusNoteSchema,
  focusStatsQuerySchema,
  startFocusSchema,
} from '../validators/focusValidators';

const router = Router();
router.use(requireAuth);

router.get('/active', active);
router.get('/stats', validate({ query: focusStatsQuerySchema }), stats);
router.get('/sessions', validate({ query: focusHistoryQuerySchema }), history);
router.post('/sessions', validate({ body: startFocusSchema }), start);
router.patch(
  '/sessions/:id/pause',
  validate({ params: focusIdParamsSchema }),
  pause,
);
router.patch(
  '/sessions/:id/resume',
  validate({ params: focusIdParamsSchema }),
  resume,
);
router.post(
  '/sessions/:id/complete',
  validate({ params: focusIdParamsSchema }),
  complete,
);
router.post(
  '/sessions/:id/cancel',
  validate({ params: focusIdParamsSchema }),
  cancel,
);
router.patch(
  '/sessions/:id/note',
  validate({ params: focusIdParamsSchema, body: focusNoteSchema }),
  saveNote,
);

export default router;
