
import { request } from "../utils/request";

export const attendanceApi = {
  // Employee check-in / check-out
  checkIn(workMode = "office") {
    return request("POST", "/api/attendance/check-in", undefined, {
      params: { work_mode: workMode },
    });
  },

  checkOut() {
    return request("POST", "/api/attendance/check-out");
  },

  // Employee attendance history
  getMyRecords(fromDate = null, toDate = null) {
    return request("GET", "/api/attendance/me", undefined, {
      params: {
        ...(fromDate ? { from_date: fromDate } : {}),
        ...(toDate ? { to_date: toDate } : {}),
      },
    });
  },

  getMySummary(month, year) {
    return request("GET", "/api/attendance/me/summary", undefined, {
      params: { month, year },
    });
  },

  // Attendance corrections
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
    // Leave management
  getLeaveTypes() {
    return request("GET", "/api/leaves/types");
  },

  getLeaveBalance(year) {
    return request("GET", "/api/leaves/balance", undefined, {
      params: year ? { year } : {},
    });
  },

  applyForLeave(leaveData) {
    return request("POST", "/api/leaves/", leaveData);
  },

  getMyLeaves(params = {}) {
    return request("GET", "/api/leaves/me", undefined, {
      params,
    });
  },

  getLeaveRequests(params = {}) {
    return request("GET", "/api/leaves/", undefined, {
      params,
    });
  },

  reviewLeave(leaveId, decision) {
    return request("PATCH", `/api/leaves/${leaveId}/review`, decision);
  },

  getLeave(leaveId) {
    return request("GET", `/api/leaves/${leaveId}`);
  },
};