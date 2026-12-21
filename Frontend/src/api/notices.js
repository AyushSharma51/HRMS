// import { clearToken, getToken } from "./auth";
// import { API_BASE } from "./base";

// // All backend calls for the Notices page live here.
// // TODO: take the company id from the logged-in user once JWT auth is merged.
// export const COMPANY_ID = 1;

// // Shared helper: sends a request and turns backend errors into readable messages.
// async function request(path, options = {}) {
//   const token = getToken();

//   const res = await fetch(`${API_BASE}/api${path}`, {
//     headers: {
//       "Content-Type": "application/json",
//       ...(token ? { Authorization: `Bearer ${token}` } : {}),
//     },
//     ...options,
//   });

//   // An expired or invalid token sends the user back to the login screen.
//   if (res.status === 401) {
//     clearToken();
//     window.location.reload();
//     throw new Error("Session expired. Please log in again.");
//   }

//   if (!res.ok) {
//     const data = await res.json().catch(() => null);
//     const detail = data?.detail;
//     // FastAPI validation errors (422) come back as an array
//     if (Array.isArray(detail)) throw new Error(detail.map((e) => e.msg).join(", "));
//     throw new Error(detail || `Request failed (${res.status}). Check the backend terminal.`);
//   }

//   // DELETE returns 204 with no body
//   return res.status === 204 ? null : res.json();
// }

// export const getNotices = () =>
//   request(`/notices/?company_id=${COMPANY_ID}&include_scheduled=true`);

// export const getEmployees = () => request(`/employees/?company_id=${COMPANY_ID}`);

// export const createNotice = (data) =>
//   request("/notices/", {
//     method: "POST",
//     body: JSON.stringify({ ...data, company_id: COMPANY_ID }),
//   });

// export const updateNotice = (id, data) =>
//   request(`/notices/${id}`, { method: "PATCH", body: JSON.stringify(data) });

// export const deleteNotice = (id) => request(`/notices/${id}`, { method: "DELETE" });


import api from "./client";
import { getApiError } from "./auth";

export const COMPANY_ID = 1;

async function request(method, path, payload) {
  try {
    const { data } = await api.request({ method, url: `/api${path}`, data: payload });
    return data;
  } catch (error) {
    throw new Error(getApiError(error), { cause: error });
  }
}

// Get all notices.
export const getNotices = () =>
  request("get", `/notices/?company_id=${COMPANY_ID}&include_scheduled=true`);

// Get employees for the individual audience dropdown.
export const getEmployees = () =>
  request("get", `/employees/?company_id=${COMPANY_ID}`);

// Create a new notice.
export const createNotice = (notice) =>
  request("post", "/notices/", { ...notice, company_id: COMPANY_ID });

// Update an existing notice.
export const updateNotice = (id, notice) =>
  request("patch", `/notices/${id}`, notice);

// Delete a notice.
export const deleteNotice = (id) => request("delete", `/notices/${id}`);