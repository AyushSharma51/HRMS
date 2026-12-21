// import { clearToken, getToken } from "./auth";
// import { API_BASE } from "./base";
<<<<<<< HEAD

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


import { INITIAL_EMPLOYEES } from "../data/employeesData";

const STORAGE_KEY = "hrms_demo_notices";

// Sample notices shown the first time the page opens.
const INITIAL_NOTICES = [
  {
    id: 1,
    title: "Welcome to HRMS",
    body: "Welcome to our HRMS platform. Please explore the available features.",
    category: "general",
    attachment_url: "",
    audience_type: "all",
    employee_id: null,
    scheduled_at: null,
    is_important: true,
    is_pinned: true,
  },
  {
    id: 2,
    title: "Monthly Team Meeting",
    body: "The monthly team meeting will be held on Friday. Please coordinate with your manager.",
    category: "event",
    attachment_url: "",
    audience_type: "all",
    employee_id: null,
    scheduled_at: null,
    is_important: false,
    is_pinned: false,
  },
];

// Read notices from localStorage.
// If no notices exist, initialize with sample data.
function readNotices() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);

    if (stored) {
      return JSON.parse(stored);
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_NOTICES));
    return INITIAL_NOTICES;
  } catch {
    return INITIAL_NOTICES;
  }
}

// Save notices to localStorage.
function saveNotices(notices) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notices));
}

// Get all notices.
export async function getNotices() {
  return readNotices();
}

// Get employees for the individual audience dropdown.
export async function getEmployees() {
  return INITIAL_EMPLOYEES.map((emp, index) => {
    const [first_name, ...rest] = emp.fullName.split(" ");

    return {
      id: index + 1,
      first_name,
      last_name: rest.join(" "),
      employee_code: emp.id,
    };
  });
}

// Create a new notice.
export async function createNotice(data) {
  const notices = readNotices();

  const newNotice = {
    ...data,
    id: Date.now(),
  };

  saveNotices([newNotice, ...notices]);

  return newNotice;
}

// Update an existing notice.
export async function updateNotice(id, data) {
  const notices = readNotices();

  const updatedNotices = notices.map((notice) =>
    notice.id === id
      ? { ...notice, ...data }
      : notice
  );

  saveNotices(updatedNotices);

  return updatedNotices.find((notice) => notice.id === id);
}

// Delete a notice.
export async function deleteNotice(id) {
  const notices = readNotices();

  const updatedNotices = notices.filter(
    (notice) => notice.id !== id
  );

  saveNotices(updatedNotices);

  return null;
}
=======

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
>>>>>>> 4b80ffe087ff36c772dd93008a39b5328cbadcc5
