import { apiClient } from './apiClient.js';

export const projectService = {
  list: async () => (await apiClient.get('/projects')).projects,

  get: async (projectId) => (await apiClient.get(`/projects/${projectId}`)).project,

  listVersions: async (projectId) =>
    (await apiClient.get(`/projects/${projectId}/versions`)).versions,

  // Includes the stored document text.
  getVersion: async (versionId) => (await apiClient.get(`/versions/${versionId}`)).version,

  uploadVersion: async (projectId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return (await apiClient.upload(`/projects/${projectId}/versions`, formData)).version;
  },
};
