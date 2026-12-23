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

export const designationApi = {
  getAll: (params = {}) =>
    request("get", "/api/designations/", undefined, { params }),

  getById: (designationId) =>
    request("get", `/api/designations/${designationId}`),

  create: (designationData) =>
    request("post", "/api/designations/", designationData),

  update: (designationId, designationData) =>
    request("patch", `/api/designations/${designationId}`, designationData),
};