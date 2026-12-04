import { Router } from 'express';
import { ROLES, WORKFLOW_ROLES } from '../constants.js';
import * as comparisonController from '../controllers/comparison.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { aiLimiter } from '../middleware/rateLimiters.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { idParam } from '../validation/schemas.js';

// Mounted at /api/comparisons
export const comparisonRouter = Router();
comparisonRouter.use(authenticate);

comparisonRouter.get(
  '/:id',
  requireRole(...WORKFLOW_ROLES),
  validate({ params: idParam }),
  asyncHandler(comparisonController.get)
);

comparisonRouter.post(
  '/:id/retry',
  requireRole(ROLES.DESIGNER),
  aiLimiter,
  validate({ params: idParam }),
  asyncHandler(comparisonController.retry)
);
