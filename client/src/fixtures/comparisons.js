import { changes } from './changes.js';

const base = {
  projectId: 1,
  projectName: 'Cedar Heights',
  fromVersionId: 1,
  toVersionId: 2,
  fromVersion: 1,
  toVersion: 2,
  createdAt: '2026-12-02T10:31:00.000Z',
};

// GET /api/comparisons/:id for a successful run.
export const completedComparison = {
  ...base,
  id: 1,
  status: 'completed',
  errorMessage: null,
  attemptCount: 1,
  model: 'gpt-4o-mini',
  promptTokens: 420,
  completionTokens: 310,
  completedAt: '2026-12-02T10:31:04.000Z',
  changeCount: changes.length,
  changes,
};

// The same comparison after an AI timeout: no changes, retryable.
export const failedComparison = {
  ...base,
  id: 1,
  status: 'failed',
  errorMessage: 'AI request timed out after 20 seconds.',
  attemptCount: 1,
  model: null,
  promptTokens: null,
  completionTokens: null,
  completedAt: null,
  changeCount: 0,
  changes: [],
};
