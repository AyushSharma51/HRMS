
import api from "../client";
import { getApiError } from "../utils/apiError";

// Shared request handler.
async function request(method, url, data = undefined, config = {}) {
  try {
    const response = await api.request({
      method,
      url,
      data,
      ...config,
    });

    return response.data;
  } catch (error) {
    throw new Error(getApiError(error), { cause: error });
  }
}

export const employeeApi = {
  // --------------------------------------------------
  // EMPLOYEE CRUD
  // --------------------------------------------------

  // Get employees, optionally filtered by company.
  getEmployees(companyId = null) {
    return request("GET", "/api/employees/", undefined, {
      params: companyId ? { company_id: companyId } : {},
    });
  },

  // Get a single employee.
  getEmployee(employeeId) {
    return request("GET", `/api/employees/${employeeId}`);
  },

  // Create an employee.
  createEmployee(employeeData) {
    return request("POST", "/api/employees/", employeeData);
  },

  // Update an employee.
  updateEmployee(employeeId, employeeData) {
    return request(
      "PATCH",
      `/api/employees/${employeeId}`,
      employeeData
    );
  },

  // Soft-delete an employee.
  deleteEmployee(employeeId) {
    return request("DELETE", `/api/employees/${employeeId}`);
  },

  // Get soft-deleted employees.
  getDeletedEmployees(companyId = null) {
    return request("GET", "/api/employees/deleted", undefined, {
      params: companyId ? { company_id: companyId } : {},
    });
  },

  // Restore a soft-deleted employee.
  restoreEmployee(employeeId) {
    return request(
      "PATCH",
      `/api/employees/${employeeId}/restore`
    );
  },

  // --------------------------------------------------
  // EMPLOYEE PROFILE PHOTOS
  // --------------------------------------------------

  // Upload an employee profile photo.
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

  // Get a signed URL for an employee profile photo.
  getEmployeePhoto(employeeId) {
    return request(
      "GET",
      `/api/employees/${employeeId}/photo`
    );
  },

  // Delete an employee profile photo.
  deleteEmployeePhoto(employeeId) {
    return request(
      "DELETE",
      `/api/employees/${employeeId}/photo`
    );
  },
};
