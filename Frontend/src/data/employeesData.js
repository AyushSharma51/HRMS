export const ROLES = ["HR", "Admin", "Manager", "Employee"];

const ADMIN_HR_ROLES = new Set(["admin", "hr", "admin_hr"]);

function normalizeRole(role) {
  return String(role || "").trim().toLowerCase();
}

export const CAN_CREATE_EMPLOYEE = (role) => ADMIN_HR_ROLES.has(normalizeRole(role));
export const CAN_EDIT_ANY_EMPLOYEE = (role) => ADMIN_HR_ROLES.has(normalizeRole(role));

// Fields that require HR/Admin approval when modified by a regular Employee
export const SENSITIVE_FIELDS = new Set([
  "fullName",
  "email",
  "jobTitle",
  "department",
  "joiningDate",
  "reportingManager",
  "role",
  "status",
  "lastWorkingDay",
  "bankAccountNumber",
  "ifscCode",
  "panNumber",
  "uanNumber",
]);

