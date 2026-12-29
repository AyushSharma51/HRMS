
import axios from "axios";

const api = axios.create({
  baseURL: (
    import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"
  ).replace(/\/+$/, ""),
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Attach JWT to authenticated requests.
// Recovery requests explicitly set skipAuth: true.
api.interceptors.request.use((config) => {
  if (config.skipAuth) {
    if (config.headers?.delete) {
      config.headers.delete("Authorization");
    } else {
      delete config.headers.Authorization;
    }

    return config;
  }

  const token = localStorage.getItem("sofsure_hrms_token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export default api;
