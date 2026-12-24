import { Router } from 'express';
import {
  apply,
  create,
  list,
  remove,
  update,
} from '../controllers/templateController';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  applyTemplateSchema,
  createTemplateSchema,
  templateIdParamsSchema,
  updateTemplateSchema,
} from '../validators/templateValidators';

const router = Router();
router.use(requireAuth);

router.get('/', list);
router.post('/', validate({ body: createTemplateSchema }), create);
router.patch(
  '/:id',
  validate({ params: templateIdParamsSchema, body: updateTemplateSchema }),
  update,
);
router.delete('/:id', validate({ params: templateIdParamsSchema }), remove);
router.post(
  '/:id/apply',
  validate({ params: templateIdParamsSchema, body: applyTemplateSchema }),
  apply,
);

export default router;
