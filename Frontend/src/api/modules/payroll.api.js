
import { request } from "../utils/request";

export const payrollApi = {
  // Get all payroll records (Admin/HR).
  getPayrolls(params = {}) {
    return request("GET", "/api/payroll/", undefined, { params });
  },

  // Admin/HR: generate draft payroll for all eligible employees.
generateBulkPayroll(data) {
  return request("POST", "/api/payroll/generate", data, {
    timeout: 60000,
  });
},

  // Get payroll records for a specific employee.
  getEmployeePayroll(employeeId) {
    return request("GET", `/api/payroll/employee/${employeeId}`);
  },
  updatePayrollStatus(payrollId, status) {
    return request(
      "PATCH",
      `/api/payroll/${payrollId}/status`,
      { status }
    );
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
