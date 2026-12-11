import apiClient from "./apiClient";

export const authService = {
  register: (payload) => apiClient.post("/auth/register", payload).then((r) => r.data),
  login: (payload) => apiClient.post("/auth/login", payload).then((r) => r.data),
  refresh: () => apiClient.post("/auth/refresh").then((r) => r.data),
  logout: () => apiClient.post("/auth/logout").then((r) => r.data),
  getProfile: () => apiClient.get("/auth/profile").then((r) => r.data),
  updateProfile: (payload) => apiClient.put("/auth/profile", payload).then((r) => r.data),
  uploadAvatar: (file) => {
    const formData = new FormData();
    formData.append("image", file);
    return apiClient
      .post("/auth/upload-image", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data);
  },
};
