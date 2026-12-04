import { apiClient } from './apiClient.js';

// Each call resolves to { user, organisation }.
export const authService = {
  login: (email, password) => apiClient.post('/auth/login', { email, password }),
  logout: () => apiClient.post('/auth/logout'),
  me: () => apiClient.get('/auth/me'),
  // Resolves to { accounts, password }; empty unless the server enables it.
  demoAccounts: () => apiClient.get('/auth/demo-accounts'),
};
