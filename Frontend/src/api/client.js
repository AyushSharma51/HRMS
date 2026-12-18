import axios from "axios";

// Authentication is designed around secure HttpOnly cookies. The browser
// sends/receives the session cookie; JavaScript never stores a password/token.
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8000",
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

export default api;
