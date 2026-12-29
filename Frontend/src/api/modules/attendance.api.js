
import { request } from "../utils/request";

export const attendanceApi = {
  // ==========================================
  // EMPLOYEE ATTENDANCE
  // ==========================================

  // Employee check-in
  checkIn(workMode = "office") {
    return request("POST", "/api/attendance/check-in", undefined, {
      params: { work_mode: workMode },
    });
  },

  // Employee check-out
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

  // Employee monthly attendance summary
  getMySummary(month, year) {
    return request("GET", "/api/attendance/me/summary", undefined, {
      params: { month, year },
    });
  },

  // ==========================================
  // ATTENDANCE CORRECTIONS
  // ==========================================

  // Employee requests an attendance correction
  requestCorrection(correctionData) {
    return request(
      "POST",
      "/api/attendance/corrections",
      correctionData
    );
  },

  // Employee correction history
  getMyCorrections() {
    return request("GET", "/api/attendance/corrections/me");
  },

  // HR/Admin: Get all correction requests
  getCorrectionRequests(params = {}) {
    return request("GET", "/api/attendance/corrections", undefined, {
      params,
    });
  },

  // HR/Admin: Approve or reject correction
  reviewCorrection(correctionId, decision) {
    return request(
      "PATCH",
      `/api/attendance/corrections/${correctionId}`,
      decision
    );
  },

  // ==========================================
  // HR / ADMIN DAILY LOGS
  // ==========================================

  // Get all employee attendance records
  getRecords(params = {}) {
    return request("GET", "/api/attendance/", undefined, {
      params,
    });
  },

  // Get daily attendance dashboard statistics
  getDashboard(day = null) {
    return request("GET", "/api/attendance/dashboard", undefined, {
      params: day ? { day } : {},
    });
  },

  // Get one attendance record
  getRecord(recordId) {
    return request("GET", `/api/attendance/${recordId}`);
  },

  // HR/Admin: Create a manual attendance record
  createRecord(recordData) {
    return request("POST", "/api/attendance/", recordData);
  },

  // HR/Admin: Update an attendance record
  updateRecord(recordId, recordData) {
    return request(
      "PATCH",
      `/api/attendance/${recordId}`,
      recordData
    );
  },

  // ==========================================
  // LEAVE MANAGEMENT
  // ==========================================

  // Get available leave types
  getLeaveTypes() {
    return request("GET", "/api/leaves/types");
  },

  // Get employee leave balance
  getLeaveBalance(year) {
    return request("GET", "/api/leaves/balance", undefined, {
      params: year ? { year } : {},
    });
  },

  // Employee applies for leave
  applyForLeave(leaveData) {
    return request("POST", "/api/leaves/", leaveData);
  },

  // Employee leave history
  getMyLeaves(params = {}) {
    return request("GET", "/api/leaves/me", undefined, {
      params,
    });
  },

  // HR/Admin: Get all leave requests
  getLeaveRequests(params = {}) {
    return request("GET", "/api/leaves/", undefined, {
      params,
    });
  },

  // HR/Admin: Approve or reject leave
  reviewLeave(leaveId, decision) {
    return request(
      "PATCH",
      `/api/leaves/${leaveId}/review`,
      decision
    );
  },

  // Get one leave request
  getLeave(leaveId) {
    return request("GET", `/api/leaves/${leaveId}`);
  },
};
