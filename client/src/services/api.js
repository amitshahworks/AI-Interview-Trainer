import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5001/api",
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const requestUrl = String(error?.config?.url || "");
    const isAuthAttempt =
      requestUrl.includes("/auth/login") ||
      requestUrl.includes("/auth/register") ||
      requestUrl.includes("/auth/demo");

    if (status === 401 && !isAuthAttempt) {
      localStorage.removeItem("user");
      localStorage.removeItem("token");
      window.dispatchEvent(
        new CustomEvent("auth:expired", {
          detail: {
            message: error?.response?.data?.message || "Your session expired. Please log in again.",
          },
        })
      );
    }

    return Promise.reject(error);
  }
);

export default api;
