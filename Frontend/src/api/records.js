import api from "./client";
import { getApiError } from "./auth";

// Read-only backend calls for the Profile and Payslips screens.
// Uses the shared axios client, which attaches the JWT bearer token.
// TODO: take the company id from the logged-in user once the backend exposes it.
export const COMPANY_ID = 1;

async function get(path) {
  try {
    const { data } = await api.get(`/api${path}`);
    return data;
  } catch (error) {
    throw new Error(getApiError(error), { cause: error });
  }
}

// The signed-in account: { id, email, role, employee_id, is_active }
export const getMe = () => get("/auth/me");

export const getEmployees = () => get(`/employees/?company_id=${COMPANY_ID}`);

export const getEmployee = (id) => get(`/employees/${id}`);

export const getDesignations = () => get(`/designations/?company_id=${COMPANY_ID}`);

// All payroll records: [{ id, employee_id, basic_salary, pf, esi, gross_salary, net_salary, month, year }]
export const getPayrolls = () => get("/payroll/");

export const getEmployeePayroll = (employeeId) => get(`/payroll/employee/${employeeId}`);
