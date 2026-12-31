import { request } from "../utils/request";

export const salaryProfileApi = {
  getEmployeeHistory(employeeId) {
    return request(
      "GET",
      `/api/salary-profiles/employee/${employeeId}/history`
    );
  },

  getActiveForEmployee(employeeId, effectiveDate) {
    return request(
      "GET",
      `/api/salary-profiles/employee/${employeeId}/active`,
      undefined,
      {
        params: effectiveDate
          ? { effective_date: effectiveDate }
          : {},
      }
    );
  },

  getProfile(profileId) {
    return request("GET", `/api/salary-profiles/${profileId}`);
  },

  createProfile(data) {
    return request("POST", "/api/salary-profiles/", data);
  },

  updateProfile(profileId, data) {
    return request("PATCH", `/api/salary-profiles/${profileId}`, data);
  },

  deleteProfile(profileId) {
    return request("DELETE", `/api/salary-profiles/${profileId}`);
  },
};
