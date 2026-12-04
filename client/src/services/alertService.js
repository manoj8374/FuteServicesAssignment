import { apiClient } from './apiClient.js';

export const alertService = {
  // Resolves to { alerts, unreadCount } for the user's department.
  list: () => apiClient.get('/alerts'),
  markRead: (alertId) => apiClient.post(`/alerts/${alertId}/read`),
};
