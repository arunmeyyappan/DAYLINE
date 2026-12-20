import { Router } from 'express';
import {
  create,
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
  updateEventSchema,
} from '../validators/eventValidators';

const router = Router();
router.use(requireAuth);

router.get('/', validate({ query: eventRangeQuerySchema }), list);
router.post('/', validate({ body: createEventSchema }), create);
router.patch(
  '/:id',
  validate({ params: eventIdParamsSchema, body: updateEventSchema }),
  update,
);
router.delete('/:id', validate({ params: eventIdParamsSchema }), remove);

export default router;
