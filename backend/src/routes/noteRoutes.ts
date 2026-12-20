import { Router } from 'express';
import {
  create,
  list,
  remove,
  update,
} from '../controllers/noteController';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { pageQuerySchema } from '../validators/common';
import {
  createNoteSchema,
  noteIdParamsSchema,
  updateNoteSchema,
} from '../validators/projectValidators';

const router = Router();
router.use(requireAuth);

router.get('/', validate({ query: pageQuerySchema }), list);
router.post('/', validate({ body: createNoteSchema }), create);
router.patch(
  '/:id',
  validate({ params: noteIdParamsSchema, body: updateNoteSchema }),
  update,
);
router.delete('/:id', validate({ params: noteIdParamsSchema }), remove);

export default router;
