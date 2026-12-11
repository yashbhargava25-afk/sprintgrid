import apiClient from "./apiClient";

export const notificationService = {
  list: (wsId, params = {}) =>
    apiClient
      .get(`/workspaces/${wsId}/notifications`, { params })
      .then((r) => r.data),
  markAsRead: (wsId, id) =>
    apiClient
      .patch(`/workspaces/${wsId}/notifications/${id}/read`)
      .then((r) => r.data),
  markAllRead: (wsId) =>
    apiClient
      .patch(`/workspaces/${wsId}/notifications/read-all`)
      .then((r) => r.data),
  remove: (wsId, id) =>
    apiClient
      .delete(`/workspaces/${wsId}/notifications/${id}`)
      .then((r) => r.data),
  clearAll: (wsId) =>
    apiClient.delete(`/workspaces/${wsId}/notifications`).then((r) => r.data),
};
