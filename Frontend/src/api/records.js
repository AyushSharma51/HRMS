import api from "./client";
import { getApiError } from "./auth";

// Backend API calls for Profile, Employees, Holidays, and Payslips.
// Uses the shared axios client, which attaches the JWT bearer token.
export const COMPANY_ID = 1;

async function request(method, path, data = undefined, config = {}) {
  try {
    const response = await api.request({
      method,
      url: `/api${path}`,
      data,
      ...config,
    });
    return response.data;
  } catch (error) {
    throw new Error(getApiError(error), { cause: error });
  }
}

// The signed-in account: { id, email, role, employee_id, is_active }
export const getMe = () => request("GET", "/auth/me");

// Employees
export const getEmployees = () => request("GET", `/employees/?company_id=${COMPANY_ID}`);

export const getEmployee = (id) => request("GET", `/employees/${id}`);

export const createEmployee = (payload) => request("POST", "/employees/", payload);

export const updateEmployee = (id, payload) => request("PATCH", `/employees/${id}`, payload);

// Designations
export const getDesignations = () => request("GET", `/designations/?company_id=${COMPANY_ID}`);

// Holidays (Admin/HR can create, update, delete)
export const getHolidays = (params = {}) =>
  request("GET", "/holidays/", undefined, { params });

export const createHoliday = (payload) => request("POST", "/holidays/", payload);

export const updateHoliday = (id, payload) => request("PATCH", `/holidays/${id}`, payload);

export const deleteHoliday = (id) => request("DELETE", `/holidays/${id}`);

// Payroll
export const getPayrolls = () => request("GET", "/payroll/");

export const getEmployeePayroll = (employeeId) =>
  request("GET", `/payroll/employee/${employeeId}`);
