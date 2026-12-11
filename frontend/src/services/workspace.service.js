import apiClient from "./apiClient";

export const workspaceService = {
  list: () => apiClient.get("/workspaces").then((r) => r.data),
  create: (payload) => apiClient.post("/workspaces", payload).then((r) => r.data),
  get: (wsId) => apiClient.get(`/workspaces/${wsId}`).then((r) => r.data),
  update: (wsId, payload) =>
    apiClient.patch(`/workspaces/${wsId}`, payload).then((r) => r.data),
  addMember: (wsId, payload) =>
    apiClient.post(`/workspaces/${wsId}/members`, payload).then((r) => r.data),
  updateMemberRole: (wsId, memberId, role) =>
    apiClient
      .patch(`/workspaces/${wsId}/members/${memberId}`, { role })
      .then((r) => r.data),
  removeMember: (wsId, memberId) =>
    apiClient.delete(`/workspaces/${wsId}/members/${memberId}`).then((r) => r.data),
  getAuditLogs: (wsId, params = {}) =>
    apiClient.get(`/workspaces/${wsId}/audit-logs`, { params }).then((r) => r.data),
};
