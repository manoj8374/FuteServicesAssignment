import { apiClient } from './apiClient.js';

export const comparisonService = {
  listForProject: async (projectId) =>
    (await apiClient.get(`/projects/${projectId}/comparisons`)).comparisons,

  // Includes the comparison's changes.
  get: async (comparisonId) =>
    (await apiClient.get(`/comparisons/${comparisonId}`)).comparison,

  // Runs the AI. On AI failure this rejects with an ApiError whose
  // details.comparisonId identifies the failed (retryable) comparison.
  run: async (projectId, fromVersionId, toVersionId) =>
    (await apiClient.post(`/projects/${projectId}/comparisons`, { fromVersionId, toVersionId }))
      .comparison,

  retry: async (comparisonId) =>
    (await apiClient.post(`/comparisons/${comparisonId}/retry`)).comparison,
};
