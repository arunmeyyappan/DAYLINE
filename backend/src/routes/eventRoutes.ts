import { Router } from 'express';
import {
  create,
  exportIcs,
  getOne,
  importIcs,
  list,
  remove,
  update,
} from '../controllers/eventController';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  createEventSchema,
  eventIdParamsSchema,
  eventRangeQuerySchema,
  importEventsSchema,
  updateEventSchema,
} from '../validators/eventValidators';

const router = Router();
router.use(requireAuth);

router.get('/', validate({ query: eventRangeQuerySchema }), list);
router.get('/export.ics', exportIcs);
router.get('/:id', validate({ params: eventIdParamsSchema }), getOne);
router.post('/', validate({ body: createEventSchema }), create);
router.post('/import', validate({ body: importEventsSchema }), importIcs);
router.patch(
  '/:id',
  validate({ params: eventIdParamsSchema, body: updateEventSchema }),
  update,
);
router.delete('/:id', validate({ params: eventIdParamsSchema }), remove);

export default router;
