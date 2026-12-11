import apiClient from "./apiClient";

export const taskService = {
  list: (wsId, params = {}) =>
    apiClient.get(`/workspaces/${wsId}/tasks`, { params }).then((r) => r.data),
  get: (wsId, taskId) =>
    apiClient.get(`/workspaces/${wsId}/tasks/${taskId}`).then((r) => r.data),
  create: (wsId, payload) =>
    apiClient.post(`/workspaces/${wsId}/tasks`, payload).then((r) => r.data),
  update: (wsId, taskId, payload) =>
    apiClient
      .patch(`/workspaces/${wsId}/tasks/${taskId}`, payload)
      .then((r) => r.data),
  move: (wsId, taskId, payload) =>
    apiClient
      .patch(`/workspaces/${wsId}/tasks/${taskId}/move`, payload)
      .then((r) => r.data),
  remove: (wsId, taskId) =>
    apiClient.delete(`/workspaces/${wsId}/tasks/${taskId}`).then((r) => r.data),
  listComments: (wsId, taskId) =>
    apiClient
      .get(`/workspaces/${wsId}/tasks/${taskId}/comments`)
      .then((r) => r.data),
  createComment: (wsId, taskId, body) =>
    apiClient
      .post(`/workspaces/${wsId}/tasks/${taskId}/comments`, { body })
      .then((r) => r.data),
};
