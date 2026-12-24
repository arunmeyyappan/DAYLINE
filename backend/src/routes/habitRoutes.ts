import { Router } from 'express';
import {
  create,
  list,
  remove,
  toggle,
  update,
} from '../controllers/habitController';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  createHabitSchema,
  habitIdParamsSchema,
  habitListQuerySchema,
  toggleHabitSchema,
  updateHabitSchema,
} from '../validators/habitValidators';

const router = Router();
router.use(requireAuth);

router.get('/', validate({ query: habitListQuerySchema }), list);
router.post('/', validate({ body: createHabitSchema }), create);
router.patch(
  '/:id',
  validate({ params: habitIdParamsSchema, body: updateHabitSchema }),
  update,
);
router.delete('/:id', validate({ params: habitIdParamsSchema }), remove);
router.post(
  '/:id/toggle',
  validate({ params: habitIdParamsSchema, body: toggleHabitSchema }),
  toggle,
);

export default router;
