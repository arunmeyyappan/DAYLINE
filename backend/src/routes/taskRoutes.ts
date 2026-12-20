import { Router } from 'express';
import {
  complete,
  create,
  getOne,
  list,
  remove,
  reopen,
  stats,
  update,
} from '../controllers/taskController';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  createTaskSchema,
  taskIdParamsSchema,
  taskListQuerySchema,
  taskStatsQuerySchema,
  updateTaskSchema,
} from '../validators/taskValidators';

const router = Router();
router.use(requireAuth);

router.get('/', validate({ query: taskListQuerySchema }), list);
router.get('/stats', validate({ query: taskStatsQuerySchema }), stats);
router.get('/:id', validate({ params: taskIdParamsSchema }), getOne);

router.post('/', validate({ body: createTaskSchema }), create);
router.patch(
  '/:id',
  validate({ params: taskIdParamsSchema, body: updateTaskSchema }),
  update,
);
router.delete('/:id', validate({ params: taskIdParamsSchema }), remove);
router.post('/:id/complete', validate({ params: taskIdParamsSchema }), complete);
router.post('/:id/reopen', validate({ params: taskIdParamsSchema }), reopen);

export default router;
