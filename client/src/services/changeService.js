import { apiClient, queryString } from './apiClient.js';

export const changeService = {
  // Designers and reviewers. Filters: { status, projectId }.
  list: async (filters) => (await apiClient.get(`/changes${queryString(filters)}`)).changes,

  // Everyone. Filters: { projectId }.
  listApproved: async (filters) =>
    (await apiClient.get(`/changes/approved${queryString(filters)}`)).changes,

  // Reviewers only. decision is 'approved' or 'rejected'.
  decide: async (changeId, decision, comment) =>
    (await apiClient.post(`/changes/${changeId}/decision`, { decision, comment })).change,

  listDecisions: async () => (await apiClient.get('/decisions')).decisions,
};
