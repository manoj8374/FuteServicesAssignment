import { Router } from 'express';
import { ROLES, WORKFLOW_ROLES } from '../constants.js';
import * as comparisonController from '../controllers/comparison.controller.js';
import * as projectController from '../controllers/project.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { aiLimiter } from '../middleware/rateLimiters.js';
import { requireRole } from '../middleware/requireRole.js';
import { uploadSingleFile } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createComparisonBody, idParam } from '../validation/schemas.js';

// Mounted at /api/projects
export const projectRouter = Router();
projectRouter.use(authenticate);

projectRouter.get('/', asyncHandler(projectController.listProjects));

projectRouter.get(
  '/:id',
  validate({ params: idParam }),
  asyncHandler(projectController.getProject)
);

// Document versions can contain unapproved changes, so only the roles that
// work on them (designer, reviewer) may read them.
projectRouter.get(
  '/:id/versions',
  requireRole(...WORKFLOW_ROLES),
  validate({ params: idParam }),
  asyncHandler(projectController.listVersions)
);

projectRouter.post(
  '/:id/versions',
  requireRole(ROLES.DESIGNER),
  validate({ params: idParam }),
  uploadSingleFile,
  asyncHandler(projectController.uploadVersion)
);

projectRouter.get(
  '/:id/comparisons',
  requireRole(...WORKFLOW_ROLES),
  validate({ params: idParam }),
  asyncHandler(comparisonController.listForProject)
);

projectRouter.post(
  '/:id/comparisons',
  requireRole(ROLES.DESIGNER),
  aiLimiter,
  validate({ params: idParam, body: createComparisonBody }),
  asyncHandler(comparisonController.create)
);

// Mounted at /api/versions
export const versionRouter = Router();
versionRouter.use(authenticate);

// The original file, streamed from storage through the server so the same
// organisation and role checks apply. The bucket itself is never public.
versionRouter.get(
  '/:id/file',
  requireRole(...WORKFLOW_ROLES),
  validate({ params: idParam }),
  asyncHandler(projectController.downloadVersionFile)
);

versionRouter.get(
  '/:id',
  requireRole(...WORKFLOW_ROLES),
  validate({ params: idParam }),
  asyncHandler(projectController.getVersion)
);
