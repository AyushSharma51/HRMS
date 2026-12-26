
import { request } from "../utils/request";

export const designationApi = {
  getDesignations(companyId = null) {
    return request("GET", "/api/designations/", undefined, {
      params: companyId ? { company_id: companyId } : {},
    });
  },

  getDesignation(designationId) {
    return request("GET", `/api/designations/${designationId}`);
  },

  createDesignation(designationData) {
    return request("POST", "/api/designations/", designationData);
  },

  updateDesignation(designationId, designationData) {
    return request(
      "PATCH",
      `/api/designations/${designationId}`,
      designationData
    );
  },
};
