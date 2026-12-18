import { Router } from 'express';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { validate, validateObjectId } from '../middleware/validation';
import * as taskController from '../controllers/taskController';
import { createTaskSchema, updateTaskSchema, taskFiltersSchema } from '../utils/validationSchemas';

const router = Router();

router.use(authenticate);

// Task routes
router.get('/', validate(taskFiltersSchema, 'query'), taskController.getTasks);
router.get('/stats', taskController.getTaskStats);
router.post('/', validate(createTaskSchema), taskController.createTask);
router.post('/reorder', taskController.reorderTasks);
router.get('/:id', validateObjectId('id'), taskController.getTask);
router.patch('/:id', validateObjectId('id'), validate(updateTaskSchema), taskController.updateTask);
router.delete('/:id', validateObjectId('id'), taskController.deleteTask);
router.post('/:id/complete', validateObjectId('id'), taskController.completeTask);

export default router;