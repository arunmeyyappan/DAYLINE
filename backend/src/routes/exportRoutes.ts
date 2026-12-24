import { Router } from 'express';
import { fullExport } from '../controllers/exportController';
import { requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);
router.get('/full', fullExport);

export default router;
