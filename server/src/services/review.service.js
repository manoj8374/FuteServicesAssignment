import { ROLES, WORKFLOW_ROLES } from '../constants.js';
import { withTransaction } from '../db/transaction.js';
import * as alertRepository from '../repositories/alert.repository.js';
import * as changeRepository from '../repositories/change.repository.js';
import * as decisionRepository from '../repositories/decision.repository.js';
import * as organisationRepository from '../repositories/organisation.repository.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnverifiedChangeError,
  ValidationError,
} from '../utils/errors.js';

// Designers and reviewers may list changes in any status.
export function listChanges(user, filters) {
  if (!WORKFLOW_ROLES.includes(user.role)) throw new ForbiddenError();
  return changeRepository.list(user.orgId, filters);
}

// The approved-change feed, visible to everyone in the organisation.
// The status is fixed here; callers cannot ask for anything else.
export function listApprovedChanges(user, { projectId } = {}) {
  return changeRepository.list(user.orgId, { status: 'approved', projectId });
}

export function listDecisions(user) {
  if (!WORKFLOW_ROLES.includes(user.role)) throw new ForbiddenError();
  return decisionRepository.listByOrg(user.orgId);
}

function alertMessage(change, impact) {
  const from = change.oldValue ?? 'not set';
  const to = change.newValue ?? 'removed';
  const inferred = impact.isInferred ? ' (AI-inferred impact)' : '';
  return `${change.projectName}: ${change.fieldName} changed from "${from}" to "${to}". Suggested action: ${impact.suggestedAction}${inferred}`;
}

// Approves or rejects one change. This is the only code path that can make
// a change 'approved', and it does everything in one transaction:
//   1. conditional update: pending -> approved/rejected (0 rows = stop).
//      An unverified change can be rejected but never approved.
//   2. write the decision record
//   3. on approval, create one alert per affected department
// If any step fails, none of it is saved.
export async function decide(user, changeId, { decision, comment }) {
  // The route already requires the reviewer role; this repeats the check so
  // the rule holds even if the function is called from somewhere else.
  if (user.role !== ROLES.REVIEWER) {
    throw new ForbiddenError('Only a reviewer can approve or reject changes.');
  }

  const organisation = await organisationRepository.findById(user.orgId);
  const commentRequired =
    decision === 'approved'
      ? organisation.requireApproveComment
      : organisation.requireRejectComment;
  if (commentRequired && !comment) {
    throw new ValidationError(
      `${organisation.name} requires a comment when a change is ${decision}.`
    );
  }

  return withTransaction(async (db) => {
    const updated = await changeRepository.decideIfPending(user.orgId, changeId, decision, db);
    if (!updated) {
      const existing = await changeRepository.findById(user.orgId, changeId, db);
      if (!existing) throw new NotFoundError('Change');
      if (existing.status === 'pending') throw new UnverifiedChangeError();
      throw new ConflictError(`This change was already ${existing.status}.`);
    }

    await decisionRepository.insert(
      user.orgId,
      { changeId, reviewerId: user.id, decision, comment },
      db
    );

    const change = await changeRepository.findById(user.orgId, changeId, db);
    if (decision === 'approved') {
      for (const impact of change.impacts) {
        await alertRepository.insert(
          user.orgId,
          { changeId, department: impact.department, message: alertMessage(change, impact) },
          db
        );
      }
    }
    return change;
  });
}
