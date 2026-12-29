
import { request } from "../utils/request";

export const leaveApi = {
  // Get available leave types and their yearly allowances
  getLeaveTypes() {
    return request("GET", "/api/leaves/types");
  },

  // Get the logged-in employee's leave balance
  getMyBalance(year = null) {
    return request("GET", "/api/leaves/balance", undefined, {
      params: year ? { year } : {},
    });
  },

  // Apply for a new leave
  applyLeave(leaveData) {
    return request("POST", "/api/leaves/", leaveData);
  },

  // Get the logged-in employee's leave history
  getMyLeaves({
    year,
    status,
    leaveType,
    sortBy = "from_date",
    sortOrder = "desc",
    page = 1,
    pageSize = 10,
  } = {}) {
    return request("GET", "/api/leaves/me", undefined, {
      params: {
        ...(year ? { year } : {}),
        ...(status ? { status } : {}),
        ...(leaveType ? { leave_type: leaveType } : {}),
        sort_by: sortBy,
        sort_order: sortOrder,
        page,
        page_size: pageSize,
      },
    });
  },

  // Get all leave requests (HR/Admin)
  getAllLeaves({
    companyId,
    employeeId,
    leaveType,
    status,
    year,
    page = 1,
    pageSize = 10,
    sortBy = "created_at",
    sortOrder = "desc",
  } = {}) {
    return request("GET", "/api/leaves/", undefined, {
      params: {
        ...(companyId ? { company_id: companyId } : {}),
        ...(employeeId ? { employee_id: employeeId } : {}),
        ...(leaveType ? { leave_type: leaveType } : {}),
        ...(status ? { status } : {}),
        ...(year ? { year } : {}),
        page,
        page_size: pageSize,
        sort_by: sortBy,
        sort_order: sortOrder,
      },
    });
  },

  // Get a specific leave request
  getLeaveById(leaveId) {
    return request("GET", `/api/leaves/${leaveId}`);
  },

  // Approve or reject a leave request
  reviewLeave(leaveId, decision) {
    return request(
      "PATCH",
      `/api/leaves/${leaveId}/review`,
      decision
    );
  },
};
