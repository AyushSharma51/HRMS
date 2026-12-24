import { useEffect, useMemo, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import {
  Check,
  Eye,
  LayoutGrid,
  List,
  Lock,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  CAN_CREATE_EMPLOYEE,
  CAN_EDIT_ANY_EMPLOYEE,
  SENSITIVE_FIELDS,
  ROLES,
} from "../../data/employeesData";
import { Modal, PageHead, Person, Pill, TableScroll } from "../../components/UI/UI";
import { ICON } from "../../utils/icons";
import {
  COMPANY_ID,
  createEmployee,
  getDesignations,
  getEmployees,
  updateEmployee,
} from "../../api/records";
import "./Employees.css";
import { employeeApi } from "../../api/modules/employee.api";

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
  designationId: "",
  jobTitle: "",
  department: "Engineering",
  joiningDate: new Date().toISOString().slice(0, 10),
  reportingManager: "",
  employmentType: "Full-time",
  workMode: "WFO",
  role: "Employee",
  status: "Active",
  lastWorkingDay: "",
  bankAccountNumber: "",
  ifscCode: "",
  panNumber: "",
  uanNumber: "",
  documents: ["Offer Letter"],
};

function splitFullName(fullName) {
  const parts = String(fullName || "").trim().split(/\s+/);
  return {
    first_name: parts[0] || "",
    last_name: parts.slice(1).join(" ") || "-",
  };
}

// Map a backend EmployeeResponse to the shape this page renders.
function toRow(emp, designations = []) {
  const designation = designations.find(
    (d) => d.id === emp.designation_id
  );

  const normalizedRole = emp.role || emp.user_role || "";

  return {
    // Existing frontend fields
    id: emp.employee_code || `EMP-${emp.id}`,
    apiId: emp.id,
    fullName: `${emp.first_name || ""} ${emp.last_name || ""}`.trim(),
    email: emp.email || "",
    phone: emp.phone || "",
    address: emp.address || "",
    emergencyContact: emp.emergency_contact_name
      ? `${emp.emergency_contact_name} (${emp.emergency_contact_phone || "—"})`
      : "",
    designationId: emp.designation_id ? String(emp.designation_id) : "",
    jobTitle: designation?.title || emp.designation_title || "",
    department:
      emp.department ||
      emp.department_name ||
      designation?.department ||
      "",
    joiningDate: emp.joining_date || "",
    reportingManager: emp.reporting_manager_name || "",
    employmentType: emp.employment_type || "Full-time",
    workMode: emp.work_mode || "WFO",
    role: normalizedRole,
    loginId: "",
    status: emp.employment_status || "Active",
    lastWorkingDay: "",
    bankAccountNumber: emp.account_number || "",
    ifscCode: "",
    panNumber: emp.pan_number || "",
    uanNumber: "",
    documents: [],
    pendingApproval: null,

    // Additional backend fields
    firstName: emp.first_name || "",
    lastName: emp.last_name || "",
    dateOfBirth: emp.date_of_birth || "",
    gender: emp.gender || "",
    city: emp.city || "",
    state: emp.state || "",
    postalCode: emp.postal_code || "",
    companyId: emp.company_id ?? null,
    reportingManagerId: emp.reporting_manager_id ?? null,
    emergencyContactName: emp.emergency_contact_name || "",
    emergencyContactPhone: emp.emergency_contact_phone || "",
    profilePhotoPath: emp.profile_photo_path || "",
    createdAt: emp.created_at || "",
    updatedAt: emp.updated_at || "",

    // Keep the complete original API response
    backendData: emp,
  };
}


export default function EmployeesPage() {
  const { currentRole, activeUser, setEmployees: setSharedEmployees } = useOutletContext();
  const [employees, setEmployees] = useState([]);
  const [designations, setDesignations] = useState([]);
  const currentUserId = activeUser?.id;
  const navigate = useNavigate();
  const onHome = () => navigate("/");

  const [viewMode, setViewMode] = useState("table");
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [modeFilter, setModeFilter] = useState("all");

  const [modalMode, setModalMode] = useState(null);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState(null);
  const [viewingEmployee, setViewingEmployee] = useState(null);
  const [employeePhoto, setEmployeePhoto] = useState("");
  const [photoLoading, setPhotoLoading] = useState(false);

  useEffect(() => {
    Promise.all([getEmployees(), getDesignations()])
      .then(([rows, titles]) => {
        const list = Array.isArray(rows) ? rows : Array.isArray(rows?.items) ? rows.items : [];
        const desigs = Array.isArray(titles) ? titles : Array.isArray(titles?.items) ? titles.items : [];
        setDesignations(desigs);
        setEmployees(list.map((row) => toRow(row, desigs)));
        setSharedEmployees?.(list);
      })
      .catch((error) => setBanner({ type: "warn", text: error.message }));
  }, [setSharedEmployees]);

  const canCreate = CAN_CREATE_EMPLOYEE(currentRole);
  const canEditAny = CAN_EDIT_ANY_EMPLOYEE(currentRole);

  const departments = useMemo(() => {
    const set = new Set(employees.map((e) => e.department).filter(Boolean));
    return ["all", ...Array.from(set).sort()];
  }, [employees]);

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return employees.filter((emp) => {
      const matchesQuery =
        !q ||
        emp.fullName.toLowerCase().includes(q) ||
        emp.id.toLowerCase().includes(q) ||
        emp.department.toLowerCase().includes(q) ||
        emp.jobTitle.toLowerCase().includes(q);
      const matchesDept = departmentFilter === "all" || emp.department === departmentFilter;
      const matchesStatus =
        statusFilter === "all" || emp.status.toLowerCase() === statusFilter.toLowerCase();
      const matchesMode =
        modeFilter === "all" || (emp.workMode || "").toLowerCase() === modeFilter.toLowerCase();
      return matchesQuery && matchesDept && matchesStatus && matchesMode;
    });
  }, [employees, searchQuery, departmentFilter, statusFilter, modeFilter]);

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

  function openEditModal(emp) {
    const isSelf = emp.id === currentUserId || emp.apiId === currentUserId;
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
      designationId: emp.designationId || "",
      jobTitle: emp.jobTitle,
      department: emp.department,
      joiningDate: emp.joiningDate,
      reportingManager: emp.reportingManager,
      employmentType: emp.employmentType || "Full-time",
      workMode: emp.workMode || "WFO",
      role: emp.role || "Employee",
      status: emp.status || "Active",
      lastWorkingDay: emp.lastWorkingDay || "",
      bankAccountNumber: emp.bankAccountNumber,
      ifscCode: emp.ifscCode,
      panNumber: emp.panNumber,
      uanNumber: emp.uanNumber,
      documents: emp.documents || [],
    });
    setModalMode("edit");
  }

  async function openViewModal(emp) {
    setViewingEmployee(emp);
    setEmployeePhoto("");

    if (!emp.profilePhotoPath || !emp.apiId) {
      console.warn("Employee has no profile photo path or API ID:", emp);
      return;
    }

    setPhotoLoading(true);

    try {
      const response = await employeeApi.getEmployeePhoto(emp.apiId);

      // Diagnostic: inspect the exact backend response.
      console.log("Employee photo API response:", response);

      const photoUrl =
        typeof response === "string"
          ? response
          : response?.photo_url ||
            response?.signed_url ||
            response?.url ||
            response?.data?.photo_url ||
            response?.data?.signed_url ||
            response?.data?.url ||
            "";

      console.log("Resolved employee photo URL:", photoUrl);

      setEmployeePhoto(photoUrl);
    } catch (error) {
      console.error("Failed to load employee photo:", error);
      setEmployeePhoto("");
    } finally {
      setPhotoLoading(false);
    }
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

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setBanner(null);

    try {
      if (modalMode === "create") {
        if (!canCreate) {
          setBanner({
            type: "warn",
            text: "Unauthorized action: Only HR or Admin can create employees.",
          });
          setModalMode(null);
          return;
        }

        const { first_name, last_name } = splitFullName(form.fullName);
        const payload = {
          first_name,
          last_name,
          email: form.email.trim() || null,
          phone: form.phone.trim() || null,
          address: form.address.trim() || null,
          company_id: COMPANY_ID,
          designation_id: form.designationId ? Number(form.designationId) : null,
          joining_date: form.joiningDate,
          employment_type: form.employmentType || "Full-time",
          employment_status: "Active",
          emergency_contact_name: form.emergencyContact.trim() || null,
        };

        const created = await createEmployee(payload);
        const row = toRow(created, designations);
        setEmployees((prev) => [row, ...prev]);
        setSharedEmployees?.((prev) => [created, ...(Array.isArray(prev) ? prev : [])]);
        setBanner({
          type: "ok",
          text: `Created ${row.fullName} (${row.id}).`,
        });
        setModalMode(null);
        return;
      }

      if (modalMode === "edit" && editingEmployee) {
        if (canEditAny && editingEmployee.apiId != null) {
          const { first_name, last_name } = splitFullName(form.fullName);
          const payload = {
            first_name,
            last_name,
            email: form.email.trim() || null,
            phone: form.phone.trim() || null,
            address: form.address.trim() || null,
            designation_id: form.designationId ? Number(form.designationId) : null,
            joining_date: form.joiningDate,
            employment_type: form.employmentType || "Full-time",
            employment_status: form.status === "Inactive" ? "Inactive" : "Active",
            emergency_contact_name: form.emergencyContact.trim() || null,
          };

          const updated = await updateEmployee(editingEmployee.apiId, payload);
          const updatedRow = toRow(updated, designations);
          setEmployees((prev) =>
            prev.map((emp) => (emp.id === editingEmployee.id ? { ...emp, ...updatedRow } : emp))
          );
          setBanner({
            type: "ok",
            text: `Updated employee record for ${updatedRow.fullName} (${updatedRow.id}).`,
          });
        } else {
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
    } catch (err) {
      setBanner({
        type: "warn",
        text: err?.message || "Failed to save employee record.",
      });
    } finally {
      setSaving(false);
    }
  }

  function handleApprovalDecision(empId, approve) {
    if (!canEditAny) return;
    setEmployees((prev) =>
      prev.map((emp) => {
        if (emp.id !== empId || !emp.pendingApproval) return emp;
        return approve
          ? { ...emp, ...emp.pendingApproval.changes, pendingApproval: null }
          : { ...emp, pendingApproval: null };
      })
    );
    setBanner({
      type: "ok",
      text: approve
        ? `Approved sensitive profile changes for ${empId}.`
        : `Rejected sensitive profile changes for ${empId}.`,
    });
  }

  const activeCount = employees.filter((emp) => emp.status === "Active").length;
  const inactiveCount = employees.length - activeCount;
  const pendingCount = employees.filter((emp) => emp.pendingApproval).length;

  return (
    <>
      <PageHead
        title="Manage employees"
        crumb="Employees / Manage employees"
        onHome={onHome}
        actions={
          canCreate ? (
            <button type="button" className="btn-primary" onClick={openCreateModal}>
              <UserPlus {...ICON} size={17} /> Add employee
            </button>
          ) : (
            <span className="pill off locked" title="HR or Admin role required">
              <Lock {...ICON} size={13} /> Add employee (HR / Admin only)
            </span>
          )
        }
      />

      <div className="ribbon">
        <div className="row">
          <span className="ribbon-icon">
            <Users {...ICON} />
          </span>
          <b>{employees.length} employees</b>
        </div>
        <div className="row wrap">
          <span className="pill">{activeCount} Active</span>
          <span className="pill">{inactiveCount} Inactive</span>
          {pendingCount > 0 && <span className="pill">{pendingCount} Pending approval</span>}
        </div>
      </div>

      <div className="role-banner">
        <ShieldCheck {...ICON} size={18} />
        <span>
          Active role: <strong>{currentRole}</strong> —{" "}
          {canCreate
            ? "You can create new employees, update any record, and approve sensitive changes."
            : "Employee creation is restricted to HR & Admin. You can update your own profile."}
        </span>
      </div>

      {banner && (
        <div className={`alert ${banner.type === "warn" ? "warn" : ""}`} role="status">
          <span>{banner.text}</span>
          <button type="button" className="icon-btn" onClick={() => setBanner(null)} aria-label="Dismiss">
            <X {...ICON} size={16} />
          </button>
        </div>
      )}

      <div className="card toolbar">
        <div className="search-field">
          <Search {...ICON} size={16} />
          <input
            type="text"
            aria-label="Search employees"
            placeholder="Search name, ID or role"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <select
          aria-label="Filter by department"
          value={departmentFilter}
          onChange={(e) => setDepartmentFilter(e.target.value)}
        >
          {departments.map((dept) => (
            <option key={dept} value={dept}>
              {dept === "all" ? "All departments" : dept}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">Status: All</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </select>

        <select
          aria-label="Filter by work mode"
          value={modeFilter}
          onChange={(e) => setModeFilter(e.target.value)}
        >
          <option value="all">Mode: All</option>
          <option value="WFO">WFO</option>
          <option value="WFH">WFH</option>
          <option value="Hybrid">Hybrid</option>
        </select>

        <div className="view-toggle" role="group" aria-label="View mode">
          <button
            type="button"
            className={`icon-btn outlined${viewMode === "table" ? " active" : ""}`}
            aria-pressed={viewMode === "table"}
            aria-label="Table view"
            onClick={() => setViewMode("table")}
          >
            <List {...ICON} size={16} />
          </button>
          <button
            type="button"
            className={`icon-btn outlined${viewMode === "cards" ? " active" : ""}`}
            aria-pressed={viewMode === "cards"}
            aria-label="Card view"
            onClick={() => setViewMode("cards")}
          >
            <LayoutGrid {...ICON} size={16} />
          </button>
        </div>

        <small className="toolbar-count">
          Showing {filteredEmployees.length} of {employees.length}
        </small>
      </div>

      {filteredEmployees.length === 0 ? (
        <div className="card">
          <p className="empty">No matching employees.</p>
        </div>
      ) : viewMode === "cards" ? (
        <div className="emp-grid">
          {filteredEmployees.map((emp) => {
            const canEditRow = canEditAny || emp.id === currentUserId || emp.apiId === currentUserId;
            return (
              <article className="card emp-card" key={emp.id}>
                <div className="emp-card-top">
                  <Person name={emp.fullName} detail={emp.jobTitle || emp.email} seed={emp.id} />
                  <span className="emp-code">{emp.id}</span>
                </div>

                <div className="emp-card-badges">
                  <Pill>{emp.status || "Active"}</Pill>
                  {emp.pendingApproval && <Pill tone="warn">HR approval pending</Pill>}
                </div>

                <dl className="emp-meta">
                  <div>
                    <dt>Department</dt>
                    <dd>{emp.department || "—"}</dd>
                  </div>
                  <div>
                    <dt>Work mode</dt>
                    <dd>{emp.workMode || "—"}</dd>
                  </div>
                  <div>
                    <dt>Reporting manager</dt>
                    <dd>{emp.reportingManager || "—"}</dd>
                  </div>
                  <div>
                    <dt>Joined</dt>
                    <dd>{emp.joiningDate || "—"}</dd>
                  </div>
                </dl>

                <div className="emp-card-foot">
                  <span className="mode-tag">
                    <ShieldCheck {...ICON} size={13} /> {emp.role || "Employee"}
                  </span>

                  <div className="row">
                    <button
                      type="button"
                      className="btn row-btn"
                      onClick={() => openViewModal(emp)}
                    >
                      <Eye {...ICON} size={14} /> View
                    </button>

                    {canEditRow && (
                      <button
                        type="button"
                        className="btn row-btn"
                        onClick={() => openEditModal(emp)}
                      >
                        <Pencil {...ICON} size={14} />
                        {canEditAny ? "Edit" : "Update profile"}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="card data-box">
          <TableScroll label="Employees table">
            <table className="emp-table">
              <thead>
                <tr>
                  <th>Employee ID</th>
                  <th>Employee</th>
                  <th>Job title &amp; department</th>
                  <th>Work mode</th>
                  <th>Reporting manager</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredEmployees.map((emp) => {
                  const canEditRow = canEditAny || emp.id === currentUserId || emp.apiId === currentUserId;
                  return (
                    <tr key={emp.id}>
                      <td>
                        <b>{emp.id}</b>
                      </td>
                      <td>
                        <Person name={emp.fullName} detail={emp.email} seed={emp.id} />
                      </td>
                      <td>
                        <div>{emp.jobTitle}</div>
                        <small>{emp.department}</small>
                      </td>
                      <td>
                        <span className="mode-tag">{emp.workMode || "—"}</span>
                      </td>
                      <td>{emp.reportingManager || "—"}</td>
                      <td>
                        <span className="mode-tag">
                          <ShieldCheck {...ICON} size={13} /> {emp.role || "—"}
                        </span>
                      </td>
                      <td>
                        <div className="status-cell">
                          <Pill>{emp.status}</Pill>
                          {emp.pendingApproval && <Pill tone="warn">HR approval pending</Pill>}
                        </div>
                      </td>
                      <td>
                        <div className="row">
                          <button
                            type="button"
                            className="btn row-btn"
                            onClick={() => openViewModal(emp)}
                          >
                            <Eye {...ICON} size={14} /> View
                          </button>

                          {canEditRow && (
                            <button
                              type="button"
                              className="btn row-btn"
                              onClick={() => openEditModal(emp)}
                            >
                              <Pencil {...ICON} size={14} />
                              {canEditAny ? "Edit" : "Update profile"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableScroll>
        </div>
      )}

      {modalMode && (
        <Modal
          wide
          title={modalMode === "create" ? "Create new employee" : `Update employee · ${editingEmployee.id}`}
          onClose={() => setModalMode(null)}
        >
          {modalMode === "edit" && canEditAny && editingEmployee?.pendingApproval && (
            <div className="pending-box">
              <strong>
                Pending sensitive profile changes (requested {editingEmployee.pendingApproval.requestedAt})
              </strong>
              <ul>
                {Object.entries(editingEmployee.pendingApproval.changes).map(([k, v]) => (
                  <li key={k}>
                    <b>{k}:</b> {String(editingEmployee[k] || "—")} → <b>{String(v)}</b>
                  </li>
                ))}
              </ul>
              <div className="row">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => handleApprovalDecision(editingEmployee.id, true)}
                >
                  <Check {...ICON} size={16} /> Approve changes
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => handleApprovalDecision(editingEmployee.id, false)}
                >
                  Reject
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-section">Personal information</div>
            <div className="form-grid">
              <label>
                Full name *
                <input required value={form.fullName} onChange={(e) => handleChange("fullName", e.target.value)} />
              </label>
              <label>
                Work email *
                <input type="email" required value={form.email} onChange={(e) => handleChange("email", e.target.value)} />
              </label>
              <label>
                Phone number *
                <input required value={form.phone} onChange={(e) => handleChange("phone", e.target.value)} />
              </label>
              <label>
                Emergency contact
                <input value={form.emergencyContact} onChange={(e) => handleChange("emergencyContact", e.target.value)} />
              </label>
              <label className="full">
                Current address
                <input value={form.address} onChange={(e) => handleChange("address", e.target.value)} />
              </label>
            </div>

            <div className="form-section">Role, designation &amp; joining</div>
            <div className="form-grid">
              <label>
                Designation
                <select value={form.designationId} onChange={(e) => handleChange("designationId", e.target.value)}>
                  <option value="">Select designation</option>
                  {designations.map((d) => (
                    <option key={d.id} value={String(d.id)}>
                      {d.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Employment type
                <select value={form.employmentType} onChange={(e) => handleChange("employmentType", e.target.value)}>
                  <option value="Full-time">Full-time</option>
                  <option value="Part-time">Part-time</option>
                  <option value="Intern">Intern</option>
                  <option value="Contract">Contract</option>
                </select>
              </label>
              <label>
                Joining date *
                <input type="date" required value={form.joiningDate} onChange={(e) => handleChange("joiningDate", e.target.value)} />
              </label>
              <label>
                System role
                <select value={form.role} disabled={!canEditAny} onChange={(e) => handleChange("role", e.target.value)}>
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>

              {modalMode === "edit" && (
                <>
                  <label>
                    Employment status
                    <select value={form.status} disabled={!canEditAny} onChange={(e) => handleChange("status", e.target.value)}>
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive (Exit)</option>
                    </select>
                  </label>
                  {form.status === "Inactive" && (
                    <label>
                      Last working day
                      <input
                        type="date"
                        disabled={!canEditAny}
                        value={form.lastWorkingDay}
                        onChange={(e) => handleChange("lastWorkingDay", e.target.value)}
                      />
                    </label>
                  )}
                </>
              )}
            </div>

            <div className="form-section">Submitted documents</div>
            <div className="doc-chips">
              {AVAILABLE_DOCS.map((doc) => {
                const checked = form.documents.includes(doc);
                return (
                  <button
                    type="button"
                    key={doc}
                    className={`doc-chip${checked ? " checked" : ""}`}
                    aria-pressed={checked}
                    onClick={() => toggleDocument(doc)}
                  >
                    {checked ? <Check {...ICON} size={14} /> : <Plus {...ICON} size={14} />} {doc}
                  </button>
                );
              })}
            </div>

            <div className="modal-foot">
              <button type="button" className="btn" onClick={() => setModalMode(null)}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving
                  ? "Saving..."
                  : modalMode === "create"
                    ? "Create employee"
                    : canEditAny
                      ? "Save employee changes"
                      : "Submit profile update"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {viewingEmployee && (
        <Modal
          wide
          title={`Employee Profile · ${viewingEmployee.fullName}`}
          onClose={() => setViewingEmployee(null)}
        >
          {(() => {
            const emp = viewingEmployee.backendData || {};
            const designation = designations.find(
              (d) => d.id === emp.designation_id
            );

            const formatDate = (value) => {
              if (!value) return "—";

              const date = new Date(value);

              if (Number.isNaN(date.getTime())) return value;

              return date.toLocaleString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
                ...(String(value).includes("T")
                  ? { hour: "2-digit", minute: "2-digit" }
                  : {}),
              });
            };

            const Detail = ({ label, value }) => (
              <div className="employee-detail-item">
                <dt>{label}</dt>
                <dd>
                  {value !== null && value !== undefined && value !== ""
                    ? value
                    : "—"}
                </dd>
              </div>
            );

            return (
              <div className="employee-details">
                <section className="employee-details-section">
                  <h3>Personal Information</h3>
                  <dl className="employee-details-grid">
                    <Detail label="Employee ID" value={emp.id} />
                    <Detail label="Employee Code" value={emp.employee_code} />
                    <Detail label="First Name" value={emp.first_name} />
                    <Detail label="Last Name" value={emp.last_name} />
                    <Detail
                      label="Date of Birth"
                      value={formatDate(emp.date_of_birth)}
                    />
                    <Detail label="Gender" value={emp.gender} />
                  </dl>
                </section>

                <section className="employee-details-section">
                  <h3>Contact Information</h3>
                  <dl className="employee-details-grid">
                    <Detail label="Email" value={emp.email} />
                    <Detail label="Phone" value={emp.phone} />
                    <Detail label="Address" value={emp.address} />
                    <Detail label="City" value={emp.city} />
                    <Detail label="State" value={emp.state} />
                    <Detail label="Postal Code" value={emp.postal_code} />
                  </dl>
                </section>

                <section className="employee-details-section">
                  <h3>Employment Information</h3>
                  <dl className="employee-details-grid">
                    <Detail label="Company ID" value={emp.company_id} />
                    <Detail
                      label="Designation"
                      value={
                        designation?.title ||
                        (emp.designation_id
                          ? `Designation ID: ${emp.designation_id}`
                          : "—")
                      }
                    />
                    <Detail
                      label="Designation ID"
                      value={emp.designation_id}
                    />
                    <Detail
                      label="Joining Date"
                      value={formatDate(emp.joining_date)}
                    />
                    <Detail
                      label="Employment Type"
                      value={emp.employment_type}
                    />
                    <Detail
                      label="Employment Status"
                      value={emp.employment_status}
                    />
                    <Detail
                      label="Reporting Manager ID"
                      value={emp.reporting_manager_id}
                    />
                  </dl>
                </section>

                <section className="employee-details-section">
                  <h3>Profile Photo</h3>

                  <div className="employee-photo-container">
                    {photoLoading ? (
                      <p>Loading employee photo...</p>
                    ) : employeePhoto ? (
                      <img
                        src={employeePhoto}
                        alt={`${viewingEmployee.fullName} profile`}
                        className="employee-profile-photo"
                        onError={(event) => {
                          console.error("Employee image failed to load:", event.currentTarget.src);
                          setEmployeePhoto("");
                        }}
                      />
                    ) : (
                      <Person
                        name={viewingEmployee.fullName}
                        detail="No profile photo available"
                        seed={viewingEmployee.id}
                      />
                    )}
                  </div>

                  <dl className="employee-details-grid">
                    <Detail
                      label="Stored Photo Path"
                      value={emp.profile_photo_path}
                    />
                  </dl>
                </section>

                <div className="employee-details-footer">
                  <span>Created: {formatDate(emp.created_at)}</span>
                  <span>Last Updated: {formatDate(emp.updated_at)}</span>
                </div>

                <div className="modal-foot">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setViewingEmployee(null)}
                  >
                    Close
                  </button>
                </div>
              </div>
            );
          })()}
        </Modal>
      )}

    </>
  );
}