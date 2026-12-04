import { Router } from 'express';
import { ROLES, WORKFLOW_ROLES } from '../constants.js';
import * as changeController from '../controllers/change.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  approvedFeedQuery,
  decisionBody,
  idParam,
  listChangesQuery,
} from '../validation/schemas.js';

// Mounted at /api/changes
export const changeRouter = Router();
changeRouter.use(authenticate);

// Approved-change feed: every role in the organisation.
changeRouter.get(
  '/approved',
  validate({ query: approvedFeedQuery }),
  asyncHandler(changeController.listApproved)
);

// All changes with optional ?status= and ?projectId= filters (pending review screen).
changeRouter.get(
  '/',
  requireRole(...WORKFLOW_ROLES),
  validate({ query: listChangesQuery }),
  asyncHandler(changeController.listChanges)
);

// Approve or reject: reviewers only.
changeRouter.post(
  '/:id/decision',
  requireRole(ROLES.REVIEWER),
  validate({ params: idParam, body: decisionBody }),
  asyncHandler(changeController.decide)
);

// Mounted at /api/decisions
export const decisionRouter = Router();
decisionRouter.use(authenticate);

decisionRouter.get(
  '/',
  requireRole(...WORKFLOW_ROLES),
  asyncHandler(changeController.listDecisions)
);
