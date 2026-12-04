import { Router } from 'express';
import * as alertController from '../controllers/alert.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { idParam } from '../validation/schemas.js';

// Mounted at /api/alerts
export const alertRouter = Router();
alertRouter.use(authenticate);

alertRouter.get('/', asyncHandler(alertController.listAlerts));

alertRouter.post(
  '/:id/read',
  validate({ params: idParam }),
  asyncHandler(alertController.markRead)
);
