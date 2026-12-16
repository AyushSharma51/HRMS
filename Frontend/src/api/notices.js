// All backend calls for the Notices page live here.
// TODO: take the company id from the logged-in user once JWT auth is merged.
export const COMPANY_ID = 1;

// Shared helper: sends a request and turns backend errors into readable messages.
async function request(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const detail = data?.detail;
    // FastAPI validation errors (422) come back as an array
    if (Array.isArray(detail)) throw new Error(detail.map((e) => e.msg).join(", "));
    throw new Error(detail || `Request failed (${res.status}). Check the backend terminal.`);
  }

  // DELETE returns 204 with no body
  return res.status === 204 ? null : res.json();
}

export const getNotices = () =>
  request(`/notices/?company_id=${COMPANY_ID}&include_scheduled=true`);

export const getEmployees = () => request(`/employees/?company_id=${COMPANY_ID}`);

export const createNotice = (data) =>
  request("/notices/", {
    method: "POST",
    body: JSON.stringify({ ...data, company_id: COMPANY_ID }),
  });

export const updateNotice = (id, data) =>
  request(`/notices/${id}`, { method: "PATCH", body: JSON.stringify(data) });

export const deleteNotice = (id) => request(`/notices/${id}`, { method: "DELETE" });