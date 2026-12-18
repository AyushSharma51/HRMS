import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  UserPlus,
  Pencil,
  Search,
  ShieldCheck,
  Lock,
  Check,
  X,
} from "lucide-react";
import {
  CAN_CREATE_EMPLOYEE,
  CAN_EDIT_ANY_EMPLOYEE,
  SENSITIVE_FIELDS,
  ROLES,
  generateNextEmployeeId,
  generateLoginId,
} from "../../data/employeesData";
import "./Employees.css";

const AVAILABLE_DOCS = [
  "Aadhaar Card",
  "PAN Card",
  "Offer Letter",
  "Bank Proof",
  "Educational Certificates",
  "NDA",
];

const EMPTY_FORM = {
  fullName: "",
  email: "",
  phone: "",
  address: "",
  emergencyContact: "",
  jobTitle: "",
  department: "Engineering",
  joiningDate: new Date().toISOString().slice(0, 10),
  reportingManager: "",
  role: "Employee",
  status: "Active",
  lastWorkingDay: "",
  bankAccountNumber: "",
  ifscCode: "",
  panNumber: "",
  uanNumber: "",
  documents: ["Offer Letter"],
};

export default function EmployeesPage() {
  const { employees, setEmployees, currentRole, activeUser } = useOutletContext();
  const currentUserId = activeUser.id;
  const [searchQuery, setSearchQuery] = useState("");
  const [modalMode, setModalMode] = useState(null); // "create" | "edit" | null
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [banner, setBanner] = useState(null); // { type: "ok" | "warn", text: string }

  const canCreate = CAN_CREATE_EMPLOYEE(currentRole);
  const canEditAny = CAN_EDIT_ANY_EMPLOYEE(currentRole);

  // Filter employees visible in directory
  const filteredEmployees = employees.filter((emp) => {
    const q = searchQuery.toLowerCase();
    return (
      emp.fullName.toLowerCase().includes(q) ||
      emp.id.toLowerCase().includes(q) ||
      emp.department.toLowerCase().includes(q) ||
      emp.jobTitle.toLowerCase().includes(q)
    );
  });

  // Open Create Modal — strictly guarded for HR and Admin only
  function openCreateModal() {
    if (!canCreate) {
      setBanner({
        type: "warn",
        text: `Access denied: ${currentRole} role cannot create or add employees. Only HR and Admin can create records.`,
      });
      return;
    }
    setEditingEmployee(null);
    setForm(EMPTY_FORM);
    setModalMode("create");
  }

  // Open Edit Modal — HR/Admin can edit anyone; Employee can edit own profile
  function openEditModal(emp) {
    const isSelf = emp.id === currentUserId;
    if (!canEditAny && !isSelf) {
      setBanner({
        type: "warn",
        text: `Access denied: ${currentRole} can only update their own profile.`,
      });
      return;
    }
    setEditingEmployee(emp);
    setForm({
      fullName: emp.fullName,
      email: emp.email,
      phone: emp.phone,
      address: emp.address,
      emergencyContact: emp.emergencyContact,
      jobTitle: emp.jobTitle,
      department: emp.department,
      joiningDate: emp.joiningDate,
      reportingManager: emp.reportingManager,
      role: emp.role,
      status: emp.status,
      lastWorkingDay: emp.lastWorkingDay || "",
      bankAccountNumber: emp.bankAccountNumber,
      ifscCode: emp.ifscCode,
      panNumber: emp.panNumber,
      uanNumber: emp.uanNumber,
      documents: emp.documents || [],
    });
    setModalMode("edit");
  }

  function handleChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function toggleDocument(docName) {
    setForm((prev) => {
      const exists = prev.documents.includes(docName);
      return {
        ...prev,
        documents: exists
          ? prev.documents.filter((d) => d !== docName)
          : [...prev.documents, docName],
      };
    });
  }

  function handleSubmit(e) {
    e.preventDefault();

    // 1. CREATE FLOW (Strict HR/Admin enforcement)
    if (modalMode === "create") {
      if (!canCreate) {
        setBanner({
          type: "warn",
          text: "Unauthorized action: Only HR or Admin can create employees.",
        });
        setModalMode(null);
        return;
      }

      const newId = generateNextEmployeeId(employees);
      const loginId = generateLoginId(form.fullName, employees);

      const newRecord = {
        ...form,
        id: newId,
        loginId,
        status: "Active",
        lastWorkingDay: "",
        pendingApproval: null,
      };

      setEmployees((prev) => [newRecord, ...prev]);
      setBanner({
        type: "ok",
        text: `Created ${newRecord.fullName} (${newId}) · Login: ${loginId} · Role: ${newRecord.role}`,
      });
      setModalMode(null);
      return;
    }

    // 2. UPDATE FLOW
    if (modalMode === "edit" && editingEmployee) {
      if (canEditAny) {
        // HR / Admin updates apply immediately
        setEmployees((prev) =>
          prev.map((emp) =>
            emp.id === editingEmployee.id
              ? {
                  ...emp,
                  ...form,
                  lastWorkingDay:
                    form.status === "Inactive" ? form.lastWorkingDay : "",
                }
              : emp
          )
        );
        setBanner({
          type: "ok",
          text: `Updated employee record for ${form.fullName} (${editingEmployee.id}).`,
        });
      } else {
        // Employee self-service update: split non-sensitive vs sensitive changes
        const immediateUpdates = {};
        const sensitiveChanges = {};

        Object.keys(form).forEach((key) => {
          if (form[key] !== editingEmployee[key]) {
            if (SENSITIVE_FIELDS.has(key)) {
              sensitiveChanges[key] = form[key];
            } else {
              immediateUpdates[key] = form[key];
            }
          }
        });

        const hasSensitive = Object.keys(sensitiveChanges).length > 0;

        setEmployees((prev) =>
          prev.map((emp) =>
            emp.id === editingEmployee.id
              ? {
                  ...emp,
                  ...immediateUpdates,
                  pendingApproval: hasSensitive
                    ? {
                        requestedAt: new Date().toLocaleDateString("en-IN"),
                        changes: sensitiveChanges,
                      }
                    : emp.pendingApproval,
                }
              : emp
          )
        );

        setBanner({
          type: hasSensitive ? "warn" : "ok",
          text: hasSensitive
            ? "Contact details saved. Sensitive field changes have been sent to HR for approval."
            : "Your profile details have been updated.",
        });
      }

      setModalMode(null);
    }
  }

  // HR/Admin approves or rejects pending sensitive profile changes
  function handleApprovalDecision(empId, approve) {
    if (!canEditAny) return;
    setEmployees((prev) =>
      prev.map((emp) => {
        if (emp.id !== empId || !emp.pendingApproval) return emp;
        return approve
          ? {
              ...emp,
              ...emp.pendingApproval.changes,
              pendingApproval: null,
            }
          : {
              ...emp,
              pendingApproval: null,
            };
      })
    );
    setBanner({
      type: "ok",
      text: approve
        ? `Approved sensitive profile changes for ${empId}.`
        : `Rejected sensitive profile changes for ${empId}.`,
    });
  }

  return (
    <div className="emp-wrap">
      {/* Top Header & Actions */}
      <div className="card emp-header">
        <div>
          <h2>Employee Directory</h2>
          <p>
            Manage employee master records, role assignments, and profile
            updates.
          </p>
        </div>

        <div className="emp-actions">
          <div className="emp-search">
            <Search size={15} />
            <input
              type="text"
              placeholder="Search name, ID, department..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {canCreate ? (
            <button
              type="button"
              className="emp-btn-primary"
              onClick={openCreateModal}
            >
              <UserPlus size={16} /> Add Employee
            </button>
          ) : (
            <span className="emp-badge role" title="HR or Admin role required">
              <Lock size={12} /> Add Employee (HR / Admin only)
            </span>
          )}
        </div>
      </div>

      {/* Role Permission Status Bar */}
      <div className="emp-role-banner">
        <span>
          Active Role: <strong>{currentRole}</strong> —{" "}
          {canCreate
            ? "You can create new employees, update any record, and approve sensitive changes."
            : "Employee creation is restricted to HR & Admin. You can update your own profile."}
        </span>
        <span>Total Employees: {employees.length}</span>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div className={`emp-alert ${banner.type === "warn" ? "warn" : ""}`}>
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            style={{ background: "transparent", border: 0, color: "inherit" }}
            aria-label="Dismiss"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Employee Master Table */}
      <div className="card emp-table-wrap">
        <table className="emp-table">
          <thead>
            <tr>
              <th>Employee ID</th>
              <th>Name & Login</th>
              <th>Job Title & Dept</th>
              <th>Reporting Manager</th>
              <th>Role</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredEmployees.map((emp) => {
              const canEditRow = canEditAny || emp.id === currentUserId;
              return (
                <tr key={emp.id}>
                  <td>
                    <b>{emp.id}</b>
                  </td>
                  <td>
                    <div>
                      <b>{emp.fullName}</b>
                    </div>
                    <small style={{ color: "var(--mu)" }}>
                      {emp.email} · @{emp.loginId}
                    </small>
                  </td>
                  <td>
                    <div>{emp.jobTitle}</div>
                    <small style={{ color: "var(--mu)" }}>{emp.department}</small>
                  </td>
                  <td>{emp.reportingManager || "—"}</td>
                  <td>
                    <span className="emp-badge role">
                      <ShieldCheck size={12} /> {emp.role}
                    </span>
                  </td>
                  <td>
                    <span
                      className={`emp-badge ${
                        emp.status === "Active" ? "active" : "inactive"
                      }`}
                    >
                      {emp.status}
                    </span>
                    {emp.pendingApproval && (
                      <div style={{ marginTop: 4 }}>
                        <span className="emp-badge pending">
                          HR Approval Pending
                        </span>
                      </div>
                    )}
                  </td>
                  <td>
                    {canEditRow ? (
                      <button
                        type="button"
                        className="emp-btn-secondary"
                        onClick={() => openEditModal(emp)}
                      >
                        <Pencil size={13} />{" "}
                        {canEditAny ? "Edit" : "Update Profile"}
                      </button>
                    ) : (
                      <span style={{ color: "var(--mu)", fontSize: 12 }}>
                        View only
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Create / Update Employee Modal */}
      {modalMode && (
        <div className="emp-modal-backdrop" role="dialog" aria-modal="true">
          <div className="emp-modal">
            <div className="emp-modal-top">
              <h3>
                {modalMode === "create"
                  ? "Create New Employee (HR / Admin)"
                  : `Update Employee · ${editingEmployee.id}`}
              </h3>
              <button
                type="button"
                className="emp-btn-secondary"
                onClick={() => setModalMode(null)}
              >
                <X size={15} />
              </button>
            </div>

            {/* HR/Admin Pending Approval Review Box */}
            {modalMode === "edit" &&
              canEditAny &&
              editingEmployee?.pendingApproval && (
                <div className="emp-pending-box">
                  <strong>
                    Pending Sensitive Profile Changes (Requested{" "}
                    {editingEmployee.pendingApproval.requestedAt}):
                  </strong>
                  <ul>
                    {Object.entries(
                      editingEmployee.pendingApproval.changes
                    ).map(([k, v]) => (
                      <li key={k}>
                        <b>{k}:</b> {String(editingEmployee[k] || "—")} →{" "}
                        <b>{String(v)}</b>
                      </li>
                    ))}
                  </ul>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      type="button"
                      className="emp-btn-primary"
                      onClick={() =>
                        handleApprovalDecision(editingEmployee.id, true)
                      }
                    >
                      <Check size={14} /> Approve Changes
                    </button>
                    <button
                      type="button"
                      className="emp-btn-secondary"
                      onClick={() =>
                        handleApprovalDecision(editingEmployee.id, false)
                      }
                    >
                      Reject
                    </button>
                  </div>
                </div>
              )}

            <form onSubmit={handleSubmit}>
              <div className="emp-section-title">Personal Information</div>
              <div className="emp-form-grid">
                <div className="emp-field">
                  <label>Full Name *</label>
                  <input
                    required
                    value={form.fullName}
                    onChange={(e) => handleChange("fullName", e.target.value)}
                  />
                </div>
                <div className="emp-field">
                  <label>Work Email *</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => handleChange("email", e.target.value)}
                  />
                </div>
                <div className="emp-field">
                  <label>Phone Number *</label>
                  <input
                    required
                    value={form.phone}
                    onChange={(e) => handleChange("phone", e.target.value)}
                  />
                </div>
                <div className="emp-field">
                  <label>Emergency Contact</label>
                  <input
                    value={form.emergencyContact}
                    onChange={(e) =>
                      handleChange("emergencyContact", e.target.value)
                    }
                  />
                </div>
                <div className="emp-field full">
                  <label>Current Address</label>
                  <input
                    value={form.address}
                    onChange={(e) => handleChange("address", e.target.value)}
                  />
                </div>
              </div>

              <div className="emp-section-title">
                Role, Department & Reporting
              </div>
              <div className="emp-form-grid">
                <div className="emp-field">
                  <label>Job Title *</label>
                  <input
                    required
                    value={form.jobTitle}
                    onChange={(e) => handleChange("jobTitle", e.target.value)}
                  />
                </div>
                <div className="emp-field">
                  <label>Department *</label>
                  <input
                    required
                    value={form.department}
                    onChange={(e) => handleChange("department", e.target.value)}
                  />
                </div>
                <div className="emp-field">
                  <label>Joining Date *</label>
                  <input
                    type="date"
                    required
                    value={form.joiningDate}
                    onChange={(e) =>
                      handleChange("joiningDate", e.target.value)
                    }
                  />
                </div>
                <div className="emp-field">
                  <label>Reporting Manager</label>
                  <input
                    value={form.reportingManager}
                    onChange={(e) =>
                      handleChange("reportingManager", e.target.value)
                    }
                  />
                </div>
                <div className="emp-field">
                  <label>System Role *</label>
                  <select
                    value={form.role}
                    disabled={!canEditAny}
                    onChange={(e) => handleChange("role", e.target.value)}
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                {modalMode === "edit" && (
                  <>
                    <div className="emp-field">
                      <label>Employment Status</label>
                      <select
                        value={form.status}
                        disabled={!canEditAny}
                        onChange={(e) => handleChange("status", e.target.value)}
                      >
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive (Exit)</option>
                      </select>
                    </div>
                    {form.status === "Inactive" && (
                      <div className="emp-field">
                        <label>Last Working Day *</label>
                        <input
                          type="date"
                          required
                          disabled={!canEditAny}
                          value={form.lastWorkingDay}
                          onChange={(e) =>
                            handleChange("lastWorkingDay", e.target.value)
                          }
                        />
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="emp-section-title">
                Bank & Statutory Details
              </div>
              <div className="emp-form-grid">
                <div className="emp-field">
                  <label>Bank Account Number</label>
                  <input
                    value={form.bankAccountNumber}
                    onChange={(e) =>
                      handleChange("bankAccountNumber", e.target.value)
                    }
                  />
                </div>
                <div className="emp-field">
                  <label>IFSC Code</label>
                  <input
                    value={form.ifscCode}
                    onChange={(e) => handleChange("ifscCode", e.target.value)}
                  />
                </div>
                <div className="emp-field">
                  <label>PAN Number</label>
                  <input
                    value={form.panNumber}
                    onChange={(e) => handleChange("panNumber", e.target.value)}
                  />
                </div>
                <div className="emp-field">
                  <label>UAN (PF) Number</label>
                  <input
                    value={form.uanNumber}
                    onChange={(e) => handleChange("uanNumber", e.target.value)}
                  />
                </div>
              </div>

              <div className="emp-section-title">Submitted Documents</div>
              <div className="emp-docs-row">
                {AVAILABLE_DOCS.map((doc) => {
                  const checked = form.documents.includes(doc);
                  return (
                    <button
                      type="button"
                      key={doc}
                      className={`emp-doc-chip ${checked ? "checked" : ""}`}
                      onClick={() => toggleDocument(doc)}
                    >
                      {checked ? "✓" : "+"} {doc}
                    </button>
                  );
                })}
              </div>

              <div className="emp-modal-footer">
                <button
                  type="button"
                  className="emp-btn-secondary"
                  onClick={() => setModalMode(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="emp-btn-primary">
                  {modalMode === "create"
                    ? "Create Employee & Generate ID"
                    : canEditAny
                    ? "Save Employee Changes"
                    : "Submit Profile Update"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}