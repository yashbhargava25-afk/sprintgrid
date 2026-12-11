import apiClient from "./apiClient";

export const projectService = {
  list: (wsId) => apiClient.get(`/workspaces/${wsId}/projects`).then((r) => r.data),
  create: (wsId, payload) =>
    apiClient.post(`/workspaces/${wsId}/projects`, payload).then((r) => r.data),
  update: (wsId, projectId, payload) =>
    apiClient
      .patch(`/workspaces/${wsId}/projects/${projectId}`, payload)
      .then((r) => r.data),
};
