
import { request } from "../utils/request";

export const attendanceApi = {
  // --------------------------------------------------
  // Employee check-in / check-out
  // --------------------------------------------------

  checkIn(workMode = "office") {
    return request("POST", "/api/attendance/check-in", undefined, {
      params: { work_mode: workMode },
    });
  },

  checkOut() {
    return request("POST", "/api/attendance/check-out");
  },

  // --------------------------------------------------
  // Employee attendance history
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
    return request("GET", "/api/attendance/me/summary", undefined, {
      params: { month, year },
    });
  },

  // --------------------------------------------------
  // Employee attendance corrections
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

  // --------------------------------------------------
  // HR / Admin attendance management
  // --------------------------------------------------

  getDashboard() {
    return request("GET", "/api/attendance/dashboard");
  },

  getRecords(filters = {}) {
    const {
      employee_id,
      from_date,
      to_date,
      status,
      work_mode,
      search,
      sort_by = "work_date",
      sort_order = "desc",
      offset = 0,
      limit = 50,
    } = filters;

    return request("GET", "/api/attendance/", undefined, {
      params: {
        ...(employee_id ? { employee_id } : {}),
        ...(from_date ? { from_date } : {}),
        ...(to_date ? { to_date } : {}),
        ...(status ? { status } : {}),
        ...(work_mode ? { work_mode } : {}),
        ...(search ? { search } : {}),
        sort_by,
        sort_order,
        offset,
        limit,
      },
    });
  },

  getRecord(recordId) {
    return request("GET", `/api/attendance/${recordId}`);
  },

  createRecord(recordData) {
    return request("POST", "/api/attendance/", recordData);
  },

  updateRecord(recordId, recordData) {
    return request(
      "PATCH",
      `/api/attendance/${recordId}`,
      recordData
    );
  },

  // --------------------------------------------------
  // HR / Admin correction requests
  // --------------------------------------------------

  getCorrections() {
    return request("GET", "/api/attendance/corrections");
  },

  reviewCorrection(correctionId, decision) {
    return request(
      "PATCH",
      `/api/attendance/corrections/${correctionId}`,
      decision
    );
  },
};
