
import { request } from "../utils/request";

export const payrollApi = {
  getPayrolls(params = {}) {
    return request("GET", "/api/payroll/", undefined, { params });
  },

  getEmployeePayroll(employeeId) {
    return request("GET", `/api/payroll/employee/${employeeId}`);
  },
};
