import { Router } from 'express';
import {
  categories,
  compare,
  daily,
  exportAnalytics,
  goals,
  heatmap,
  insights,
  overview,
  projects,
  series,
  summary,
} from '../controllers/analyticsController';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  analyticsCompareQuerySchema,
  analyticsDateQuerySchema,
  analyticsExportQuerySchema,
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
router.get('/heatmap', validate({ query: analyticsRangeQuerySchema }), heatmap);
router.get('/goals', validate({ query: analyticsRangeQuerySchema }), goals);
router.get('/projects', validate({ query: analyticsRangeQuerySchema }), projects);
router.get('/compare', validate({ query: analyticsCompareQuerySchema }), compare);
router.get(
  '/export',
  validate({ query: analyticsExportQuerySchema }),
  exportAnalytics,
);

export default router;
