import { Router } from 'express';
import {
  categories,
  daily,
  insights,
  overview,
  series,
  summary,
} from '../controllers/analyticsController';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  analyticsDateQuerySchema,
  analyticsRangeQuerySchema,
  analyticsSeriesQuerySchema,
} from '../validators/analyticsValidators';

const router = Router();
router.use(requireAuth);

router.get('/overview', validate({ query: analyticsRangeQuerySchema }), overview);
router.get('/summary', validate({ query: analyticsRangeQuerySchema }), summary);
router.get('/series', validate({ query: analyticsSeriesQuerySchema }), series);
router.get(
  '/categories',
  validate({ query: analyticsRangeQuerySchema }),
  categories,
);
router.get('/insights', validate({ query: analyticsRangeQuerySchema }), insights);
router.get('/daily', validate({ query: analyticsDateQuerySchema }), daily);

export default router;
