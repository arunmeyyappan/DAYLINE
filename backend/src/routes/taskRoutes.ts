import { Router } from 'express';
import {
  addTaskDependency,
  bulk,
  complete,
  create,
  getOne,
  list,
  quickAdd,
  quickAddPreview,
  remove,
  removeTaskDependency,
  reorder,
  reopen,
  stats,
  update,
} from '../controllers/taskController';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  bulkTaskSchema,
  createTaskSchema,
  dependencyBodySchema,
  dependencyParamsSchema,
  quickAddSchema,
  reorderTasksSchema,
  taskIdParamsSchema,
  taskListQuerySchema,
  taskStatsQuerySchema,
  updateTaskSchema,
} from '../validators/taskValidators';

const router = Router();
router.use(requireAuth);

router.get('/', validate({ query: taskListQuerySchema }), list);
router.get('/stats', validate({ query: taskStatsQuerySchema }), stats);

router.post('/quick-add', validate({ body: quickAddSchema }), quickAdd);
router.post('/quick-add/preview', validate({ body: quickAddSchema }), quickAddPreview);
router.post('/bulk', validate({ body: bulkTaskSchema }), bulk);
router.patch('/reorder', validate({ body: reorderTasksSchema }), reorder);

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
router.post(
  '/:id/dependencies',
  validate({ params: taskIdParamsSchema, body: dependencyBodySchema }),
  addTaskDependency,
);
router.delete(
  '/:id/dependencies/:dependsOnId',
  validate({ params: dependencyParamsSchema }),
  removeTaskDependency,
);

export default router;
