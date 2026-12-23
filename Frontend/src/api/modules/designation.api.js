
import api from "../client";
import { getApiError } from "../utils/apiError";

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

export const designationApi = {
  // Get designations. Optionally filter by company.
  getDesignations(companyId = null) {
    return request("GET", "/api/designations/", undefined, {
      params: companyId ? { company_id: companyId } : {},
    });
  },

  // Get a specific designation.
  getDesignation(designationId) {
    return request("GET", `/api/designations/${designationId}`);
  },

  // Create a designation (Admin and HR only).
  createDesignation(designationData) {
    return request("POST", "/api/designations/", designationData);
  },

  // Update a designation (Admin and HR only).
  updateDesignation(designationId, designationData) {
    return request(
      "PATCH",
      `/api/designations/${designationId}`,
      designationData
    );
  },
};
