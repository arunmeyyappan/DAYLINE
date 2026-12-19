import { Router } from 'express';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { validate, validateObjectId } from '../middleware/validation';
import { asyncHandler } from '../middleware/asyncHandler';
import * as taskController from '../controllers/taskController';
import { createTaskSchema, updateTaskSchema, taskFiltersSchema } from '../utils/validationSchemas';

const router = Router();

router.use(authenticate);

// Task routes
router.get('/', validate(taskFiltersSchema, 'query'), asyncHandler(taskController.getTasks));
router.get('/stats', asyncHandler(taskController.getTaskStats));
router.post('/', validate(createTaskSchema), asyncHandler(taskController.createTask));
router.post('/reorder', asyncHandler(taskController.reorderTasks));
router.get('/:id', validateObjectId('id'), asyncHandler(taskController.getTask));
router.patch('/:id', validateObjectId('id'), validate(updateTaskSchema), asyncHandler(taskController.updateTask));
router.delete('/:id', validateObjectId('id'), asyncHandler(taskController.deleteTask));
router.post('/:id/complete', validateObjectId('id'), asyncHandler(taskController.completeTask));

export default router;