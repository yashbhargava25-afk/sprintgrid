import apiClient from "./apiClient";

export const reportService = {
  getAnalytics: (wsId, params = {}) =>
    apiClient.get(`/workspaces/${wsId}/analytics`, { params }).then((r) => r.data),
  exportFile: (wsId, params = {}) =>
    apiClient
      .get(`/workspaces/${wsId}/reports/export`, {
        params,
        responseType: "blob",
      })
      .then((r) => r.data),
};
