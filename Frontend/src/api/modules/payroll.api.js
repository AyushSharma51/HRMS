
import { request } from "../utils/request";

export const payrollApi = {
  // Get all payroll records (Admin/HR).
  getPayrolls(params = {}) {
    return request("GET", "/api/payroll/", undefined, { params });
  },

  // Get payroll records for a specific employee.
  getEmployeePayroll(employeeId) {
    return request("GET", `/api/payroll/employee/${employeeId}`);
  },

  // Employee: download their own original payslip PDF.
  downloadMyPayslip(year, month) {
    return request(
      "GET",
      `/api/payslip/${year}/${month}`,
      undefined,
      { responseType: "blob" }
    );
  },

  // Admin/HR: download a selected employee's original payslip PDF.
  downloadEmployeePayslip(employeeId, year, month) {
    return request(
      "GET",
      `/api/payslip/employee/${employeeId}/${year}/${month}`,
      undefined,
      { responseType: "blob" }
    );
  },
};
