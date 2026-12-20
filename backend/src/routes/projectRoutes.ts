import { Router } from 'express';
import {
  create,
  list,
  remove,
  update,
} from '../controllers/projectController';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  createProjectSchema,
  projectIdParamsSchema,
  updateProjectSchema,
} from '../validators/projectValidators';

const router = Router();
router.use(requireAuth);

router.get('/', list);
router.post('/', validate({ body: createProjectSchema }), create);
router.patch(
  '/:id',
  validate({ params: projectIdParamsSchema, body: updateProjectSchema }),
  update,
);
router.delete('/:id', validate({ params: projectIdParamsSchema }), remove);

export default router;
