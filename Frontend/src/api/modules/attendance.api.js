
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

export const attendanceApi = {
  // --------------------------------------------------
  // EMPLOYEE CHECK-IN / CHECK-OUT
  // --------------------------------------------------

  checkIn(workMode = "office") {
    return request(
      "POST",
      "/api/attendance/check-in",
      undefined,
      {
        params: { work_mode: workMode },
      }
    );
  },

  checkOut() {
    return request("POST", "/api/attendance/check-out");
  },

  // --------------------------------------------------
  // EMPLOYEE ATTENDANCE HISTORY
  // --------------------------------------------------

  getMyRecords(fromDate = null, toDate = null) {
    return request("GET", "/api/attendance/me", undefined, {
      params: {
        ...(fromDate ? { from_date: fromDate } : {}),
        ...(toDate ? { to_date: toDate } : {}),
      },
    });
  },

  getMySummary(month, year) {
    return request(
      "GET",
      "/api/attendance/me/summary",
      undefined,
      {
        params: { month, year },
      }
    );
  },

  // --------------------------------------------------
  // ATTENDANCE CORRECTIONS
  // --------------------------------------------------

  requestCorrection(correctionData) {
    return request(
      "POST",
      "/api/attendance/corrections",
      correctionData
    );
  },

  getMyCorrections() {
    return request("GET", "/api/attendance/corrections/me");
  },
};
