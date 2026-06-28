// services/api.js
// A single axios instance so we don't repeat the base URL everywhere.

import axios from "axios";

console.log("API URL:", import.meta.env.VITE_API_URL);

const api = axios.create({
  // Reads from client/.env (VITE_API_URL). Falls back to port 5000
  // in case the .env file is missing. Update this if your server
  // runs on a different port (e.g. if 5000 is taken by AirPlay on Mac).
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
});

// Before every request, attach the JWT token (if we have one) so
// protected routes work automatically once the user is logged in.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
