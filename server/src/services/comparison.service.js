import { parseChanges } from '../ai/parseChanges.js';
import { withTransaction } from '../db/transaction.js';
import * as changeRepository from '../repositories/change.repository.js';
import * as comparisonRepository from '../repositories/comparison.repository.js';
import * as documentVersionRepository from '../repositories/documentVersion.repository.js';
import { AiError, ConflictError, NotFoundError, ValidationError } from '../utils/errors.js';
import { getProject } from './project.service.js';

const UNIQUE_VIOLATION = '23505';

export async function getComparison(user, comparisonId) {
  const comparison = await comparisonRepository.findById(user.orgId, comparisonId);
  if (!comparison) throw new NotFoundError('Comparison');
  const changes = await changeRepository.listByComparison(user.orgId, comparisonId);
  return { ...comparison, changes };
}

export async function listForProject(user, projectId) {
  await getProject(user, projectId);
  return comparisonRepository.listByProject(user.orgId, projectId);
}

// Creates the comparison record first (status 'pending'), then runs the AI.
// If the AI fails, the record stays as 'failed' and can be retried.
export async function createAndRun(user, projectId, { fromVersionId, toVersionId }, aiClient) {
  await getProject(user, projectId);

  const [from, to] = await Promise.all([
    documentVersionRepository.findById(user.orgId, fromVersionId),
    documentVersionRepository.findById(user.orgId, toVersionId),
  ]);
  if (!from || !to) throw new NotFoundError('Document version');
  if (from.projectId !== projectId || to.projectId !== projectId) {
    throw new ValidationError('Both versions must belong to this project.');
  }
  if (from.versionNumber >= to.versionNumber) {
    throw new ValidationError('Compare an older version against a newer one.');
  }

  const alreadyCompared = () =>
    new ConflictError(
      'These two versions have already been compared. Open the existing comparison, or retry it if it failed.'
    );

  const existing = await comparisonRepository.findByVersions(user.orgId, from.id, to.id);
  if (existing) throw alreadyCompared();

  let comparisonId;
  try {
    comparisonId = await comparisonRepository.create(user.orgId, {
      projectId,
      fromVersionId: from.id,
      toVersionId: to.id,
      requestedBy: user.id,
    });
  } catch (err) {
    if (err.code === UNIQUE_VIOLATION) throw alreadyCompared();
    throw err;
  }

  return runAttempt(user.orgId, comparisonId, from.contentText, to.contentText, aiClient);
}

export async function retry(user, comparisonId, aiClient) {
  const comparison = await comparisonRepository.findById(user.orgId, comparisonId);
  if (!comparison) throw new NotFoundError('Comparison');
  if (comparison.status === 'completed') {
    throw new ConflictError('This comparison already completed. There is nothing to retry.');
  }

  const [from, to] = await Promise.all([
    documentVersionRepository.findById(user.orgId, comparison.fromVersionId),
    documentVersionRepository.findById(user.orgId, comparison.toVersionId),
  ]);
  return runAttempt(user.orgId, comparisonId, from.contentText, to.contentText, aiClient);
}

async function runAttempt(orgId, comparisonId, oldText, newText, aiClient) {
  const claimed = await comparisonRepository.startAttempt(orgId, comparisonId);
  if (!claimed) {
    throw new ConflictError('This comparison is already running. Wait a moment and refresh.');
  }

  try {
    const reply = await aiClient.compare(oldText, newText);
    const changes = parseChanges(reply.rawText, oldText, newText);

    // Results and the 'completed' status are saved together or not at all.
    await withTransaction(async (db) => {
      const completed = await comparisonRepository.markCompleted(orgId, comparisonId, reply, db);
      if (!completed) throw new ConflictError('This comparison was changed by another request.');

      for (const change of changes) {
        const changeId = await changeRepository.insert(orgId, comparisonId, change, db);
        for (const impact of change.impacts) {
          await changeRepository.insertImpact(orgId, changeId, impact, db);
        }
      }
    });
  } catch (err) {
    const isAiError = err instanceof AiError;
    const message = isAiError
      ? err.message
      : 'The comparison could not be saved because of an unexpected server error.';
    if (!isAiError) console.error(`[comparison ${comparisonId}] attempt failed:`, err);

    await comparisonRepository.markFailed(orgId, comparisonId, message);

    // The caller gets the comparison id so the UI can offer a retry.
    if (isAiError) throw new AiError(err.message, err.code, { comparisonId, retryable: true });
    throw err;
  }

  const comparison = await comparisonRepository.findById(orgId, comparisonId);
  const changes = await changeRepository.listByComparison(orgId, comparisonId);
  return { ...comparison, changes };
}
