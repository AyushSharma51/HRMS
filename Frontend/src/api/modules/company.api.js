
import api from "../client";
import { getApiError } from "../utils/apiError";

// Shared request handler.
async function request(method, url, data = undefined) {
  try {
    const response = await api.request({
      method,
      url,
      data,
    });

    return response.data;
  } catch (error) {
    throw new Error(getApiError(error), { cause: error });
  }
}

export const companyApi = {
  // Get companies accessible to the logged-in user.
  getCompanies() {
    return request("GET", "/api/companies/");
  },

  // Get a specific company.
  getCompany(companyId) {
    return request("GET", `/api/companies/${companyId}`);
  },

  // Create a company (Admin only).
  createCompany(companyData) {
    return request("POST", "/api/companies/", companyData);
  },

  // Update a company (Admin only).
  updateCompany(companyId, companyData) {
    return request(
      "PATCH",
      `/api/companies/${companyId}`,
      companyData
    );
  },
};
