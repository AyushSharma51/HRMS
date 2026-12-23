import { useEffect, useMemo, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import {
  Check,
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
  generateNextEmployeeId,
  generateLoginId,
} from "../../data/employeesData";
import { Modal, PageHead, Person, Pill, TableScroll } from "../../components/UI/UI";
import { ICON } from "../../utils/icons";
import { getDesignations, getEmployees } from "../../api/records";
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

// Map a backend EmployeeResponse to the shape this page renders.
function toRow(emp, designations = []) {
  const designation = designations.find((d) => d.id === emp.designation_id);
  const normalizedRole = emp.role || emp.user_role || "";
  return {
    id: emp.employee_code, // display id, e.g. EMP-0001
    apiId: emp.id, // numeric id used by PATCH/DELETE later
    fullName: `${emp.first_name} ${emp.last_name || ""}`.trim(),
    email: emp.email || "",
    phone: emp.phone || "",
    address: emp.address || "",
    emergencyContact: emp.emergency_contact_name
      ? `${emp.emergency_contact_name} (${emp.emergency_contact_phone || "—"})`
      : "",
    jobTitle: designation?.title || emp.designation_title || "",
    department: emp.department || emp.department_name || designation?.department || "",
    joiningDate: emp.joining_date || "",
    reportingManager: emp.reporting_manager_name || "",
    workMode: emp.work_mode || "WFO",
    role: normalizedRole,
    loginId: "",
    status: emp.employment_status || "",
    lastWorkingDay: "",
    bankAccountNumber: "",
    ifscCode: "",
    panNumber: "",
    uanNumber: "",
    documents: [],
    pendingApproval: null,
  };
}

export default function EmployeesPage() {
  const { currentRole, activeUser } = useOutletContext();
  const [employees, setEmployees] = useState([]);
  const currentUserId = activeUser?.id;
  const navigate = useNavigate();
  const onHome = () => navigate("/");

  const [viewMode, setViewMode] = useState("table"); // "table" | "cards"
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [modeFilter, setModeFilter] = useState("all");

  const [modalMode, setModalMode] = useState(null); // "create" | "edit" | null
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [banner, setBanner] = useState(null); // { type: "ok" | "warn", text: string }

  useEffect(() => {
    Promise.all([getEmployees(), getDesignations()])
      .then(([rows, titles]) => {
        const list = Array.isArray(rows) ? rows : Array.isArray(rows?.items) ? rows.items : [];
        const desigs = Array.isArray(titles) ? titles : Array.isArray(titles?.items) ? titles.items : [];
        setEmployees(list.map((row) => toRow(row, desigs)));
      })
      .catch((error) => setBanner({ type: "warn", text: error.message }));
  }, []);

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
      jobTitle: emp.jobTitle,
      department: emp.department,
      joiningDate: emp.joiningDate,
      reportingManager: emp.reportingManager,
      workMode: emp.workMode || "WFO",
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

    if (modalMode === "edit" && editingEmployee) {
      if (canEditAny) {
        setEmployees((prev) =>
          prev.map((emp) =>
            emp.id === editingEmployee.id
              ? {
                  ...emp,
                  ...form,
                  lastWorkingDay: form.status === "Inactive" ? form.lastWorkingDay : "",
                }
              : emp
          )
        );
        setBanner({
          type: "ok",
          text: `Updated employee record for ${form.fullName} (${editingEmployee.id}).`,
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
  }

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
                  {canEditRow ? (
                    <button type="button" className="btn row-btn" onClick={() => openEditModal(emp)}>
                      <Pencil {...ICON} size={14} /> {canEditAny ? "Edit" : "Update profile"}
                    </button>
                  ) : (
                    <small>View only</small>
                  )}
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
                        {canEditRow ? (
                          <button type="button" className="btn row-btn" onClick={() => openEditModal(emp)}>
                            <Pencil {...ICON} size={14} /> {canEditAny ? "Edit" : "Update profile"}
                          </button>
                        ) : (
                          <small>View only</small>
                        )}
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

            <div className="form-section">Role, department &amp; reporting</div>
            <div className="form-grid">
              <label>
                Job title *
                <input required value={form.jobTitle} onChange={(e) => handleChange("jobTitle", e.target.value)} />
              </label>
              <label>
                Department *
                <input required value={form.department} onChange={(e) => handleChange("department", e.target.value)} />
              </label>
              <label>
                Joining date *
                <input type="date" required value={form.joiningDate} onChange={(e) => handleChange("joiningDate", e.target.value)} />
              </label>
              <label>
                Reporting manager
                <input value={form.reportingManager} onChange={(e) => handleChange("reportingManager", e.target.value)} />
              </label>
              <label>
                Work mode
                <select value={form.workMode} onChange={(e) => handleChange("workMode", e.target.value)}>
                  <option value="WFO">WFO</option>
                  <option value="WFH">WFH</option>
                  <option value="Hybrid">Hybrid</option>
                </select>
              </label>
              <label>
                System role *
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
                      Last working day *
                      <input
                        type="date"
                        required
                        disabled={!canEditAny}
                        value={form.lastWorkingDay}
                        onChange={(e) => handleChange("lastWorkingDay", e.target.value)}
                      />
                    </label>
                  )}
                </>
              )}
            </div>

            <div className="form-section">Bank &amp; statutory details</div>
            <div className="form-grid">
              <label>
                Bank account number
                <input value={form.bankAccountNumber} onChange={(e) => handleChange("bankAccountNumber", e.target.value)} />
              </label>
              <label>
                IFSC code
                <input value={form.ifscCode} onChange={(e) => handleChange("ifscCode", e.target.value)} />
              </label>
              <label>
                PAN number
                <input value={form.panNumber} onChange={(e) => handleChange("panNumber", e.target.value)} />
              </label>
              <label>
                UAN (PF) number
                <input value={form.uanNumber} onChange={(e) => handleChange("uanNumber", e.target.value)} />
              </label>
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
              <button type="submit" className="btn-primary">
                {modalMode === "create"
                  ? "Create employee & generate ID"
                  : canEditAny
                    ? "Save employee changes"
                    : "Submit profile update"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}