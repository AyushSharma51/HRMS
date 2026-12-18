// Backend base URL: VITE_API_URL when set (deployed backend), otherwise a
// relative path handled by the Vite dev proxy.
export const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
