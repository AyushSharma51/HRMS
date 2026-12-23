import api from "../client";
import { getApiError } from "../utils/apiError";

async function request(method, url, data, config = {}) {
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
  getAll: (params = {}) =>
    request("get", "/api/employees/", undefined, { params }),

  getById: (employeeId) =>
    request("get", `/api/employees/${employeeId}`),

  getDeleted: (params = {}) =>
    request("get", "/api/employees/deleted", undefined, { params }),

  create: (employeeData) =>
    request("post", "/api/employees/", employeeData),

  update: (employeeId, employeeData) =>
    request("patch", `/api/employees/${employeeId}`, employeeData),

  remove: (employeeId) =>
    request("delete", `/api/employees/${employeeId}`),

  restore: (employeeId) =>
    request("patch", `/api/employees/${employeeId}/restore`),

  uploadPhoto: (employeeId, file) => {
    const formData = new FormData();
    formData.append("file", file);

    return request(
      "post",
      `/api/employees/${employeeId}/photo`,
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }
    );
  },

  getPhoto: (employeeId) =>
    request("get", `/api/employees/${employeeId}/photo`),

  deletePhoto: (employeeId) =>
    request("delete", `/api/employees/${employeeId}/photo`),
};