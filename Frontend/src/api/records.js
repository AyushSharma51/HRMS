import { clearToken, getToken } from "./auth";
import { API_BASE } from "./base";
import { COMPANY_ID } from "./notices";

// Read-only calls for the Profile and Payslips screens.
// Same conventions as notices.js: bearer token, 401 -> clear token and reload,
// readable error messages. Only GET requests live here.
async function get(path) {
  const token = getToken();

  const res = await fetch(`${API_BASE}/api${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (res.status === 401) {
    clearToken();
    window.location.reload();
    throw new Error("Session expired. Please log in again.");
  }

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const detail = data?.detail;
    if (Array.isArray(detail)) throw new Error(detail.map((e) => e.msg).join(", "));
    throw new Error(detail || `Request failed (${res.status}).`);
  }

  return res.json();
}

// The signed-in account: { id, email, role, employee_id, is_active }
export const getMe = () => get("/auth/me");

export const getEmployee = (id) => get(`/employees/${id}`);

export const getDesignations = () => get(`/designations/?company_id=${COMPANY_ID}`);

// All payroll records: [{ id, employee_id, basic_salary, pf, esi, gross_salary, net_salary, month, year }]
export const getPayrolls = () => get("/payroll/");

export const getEmployeePayroll = (employeeId) => get(`/payroll/employee/${employeeId}`);
