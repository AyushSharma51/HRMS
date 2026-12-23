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

export const INITIAL_EMPLOYEES = [
  {
    id: "EMP-0142",
    fullName: "Priya Sharma",
    email: "priya.sharma@company.com",
    loginId: "priya.sharma",
    phone: "+91 98765 43210",
    address: "Sector 17, Chandigarh",
    emergencyContact: "Rakesh Sharma (+91 98765 11111)",
    jobTitle: "Senior Software Engineer",
    department: "Engineering",
    joiningDate: "2024-03-15",
    reportingManager: "A. Mehta",
    role: "Employee",
    status: "Active",
    lastWorkingDay: "",
    bankAccountNumber: "XXXX-XXXX-4821",
    ifscCode: "HDFC0001234",
    panNumber: "ABCPS1234F",
    uanNumber: "100987654321",
    documents: ["Aadhaar Card", "PAN Card", "Offer Letter"],
    pendingApproval: null,
  },
  {
    id: "EMP-0101",
    fullName: "Ananya Verma",
    email: "ananya.verma@company.com",
    loginId: "ananya.verma",
    phone: "+91 98111 22334",
    address: "Sector 5, Panchkula",
    emergencyContact: "Vikram Verma (+91 98111 55667)",
    jobTitle: "HR Lead",
    department: "Human Resources",
    joiningDate: "2022-08-01",
    reportingManager: "Director",
    role: "HR",
    status: "Active",
    lastWorkingDay: "",
    bankAccountNumber: "XXXX-XXXX-9012",
    ifscCode: "ICIC0000456",
    panNumber: "DEFPV5678K",
    uanNumber: "100123456789",
    documents: ["Aadhaar Card", "PAN Card", "Offer Letter", "NDA"],
    pendingApproval: null,
  },
  {
    id: "EMP-0118",
    fullName: "Arjun Mehta",
    email: "arjun.mehta@company.com",
    loginId: "arjun.mehta",
    phone: "+91 98222 33445",
    address: "Phase 7, Mohali",
    emergencyContact: "Neha Mehta (+91 98222 66778)",
    jobTitle: "Engineering Manager",
    department: "Engineering",
    joiningDate: "2023-01-10",
    reportingManager: "VP Engineering",
    role: "Manager",
    status: "Active",
    lastWorkingDay: "",
    bankAccountNumber: "XXXX-XXXX-3310",
    ifscCode: "SBIN0007890",
    panNumber: "GHIPM9012L",
    uanNumber: "100456789123",
    documents: ["Aadhaar Card", "PAN Card", "Offer Letter"],
    pendingApproval: null,
  },
];

export function generateNextEmployeeId(employees) {
  const maxNum = employees.reduce((max, emp) => {
    const num = parseInt(String(emp.id || "").replace(/\D/g, ""), 10);
    return Number.isNaN(num) ? max : Math.max(max, num);
  }, 142);
  return `EMP-${String(maxNum + 1).padStart(4, "0")}`;
}

export function generateLoginId(fullName, existingEmployees) {
  const base =
    fullName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, "")
      .split(/\s+/)
      .slice(0, 2)
      .join(".") || "employee";

  let candidate = base;
  let counter = 1;
  const taken = new Set(existingEmployees.map((e) => e.loginId));
  while (taken.has(candidate)) {
    counter += 1;
    candidate = `${base}${counter}`;
  }
  return candidate;
}