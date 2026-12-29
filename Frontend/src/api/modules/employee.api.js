
import { request } from "../utils/request";

export const employeeApi = {
  // Employee CRUD
  getEmployees(companyId = null) {
    return request("GET", "/api/employees/", undefined, {
      params: companyId ? { company_id: companyId } : {},
    });
  },

  getEmployee(employeeId) {
    return request("GET", `/api/employees/${employeeId}`);
  },

  createEmployee(employeeData) {
    return request("POST", "/api/employees/", employeeData);
  },

  updateEmployee(employeeId, employeeData) {
    return request(
      "PATCH",
      `/api/employees/${employeeId}`,
      employeeData
    );
  },

  deleteEmployee(employeeId) {
    return request("DELETE", `/api/employees/${employeeId}`);
  },

  getDeletedEmployees(companyId = null) {
    return request("GET", "/api/employees/deleted", undefined, {
      params: companyId ? { company_id: companyId } : {},
    });
  },

  restoreEmployee(employeeId) {
    return request("PATCH", `/api/employees/${employeeId}/restore`);
  },

  // Employee profile photos
  async uploadEmployeePhoto(employeeId, file) {
    const formData = new FormData();
    formData.append("file", file);

    return request(
      "POST",
      `/api/employees/${employeeId}/photo`,
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }
    );
  },

  getEmployeePhoto(employeeId) {
    return request("GET", `/api/employees/${employeeId}/photo`);
  },

  deleteEmployeePhoto(employeeId) {
    return request("DELETE", `/api/employees/${employeeId}/photo`);
  },

  // Organization Chart
  getOrganizationTree(companyId = null) {
    return request(
      "GET",
      "/api/organization/tree",
      undefined,
      {
        params: companyId ? { company_id: companyId } : {},
      }
    );
  },
};
