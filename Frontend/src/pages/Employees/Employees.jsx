
import { useEffect, useMemo, useState } from "react";
import { useInView } from "../../hooks/useInView";
import { useNavigate, useOutletContext } from "react-router-dom";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  Camera,
  Check,
  ChevronDown,
  Eye,
  LayoutGrid,
  List,
  Lock,
  Pencil,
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
} from "../../data/employeesData";

import {
  Modal,
  PageHead,
  Person,
  Pill,
  TableScroll,
} from "../../components/UI/UI";

import { ICON } from "../../utils/icons";
import { employeeApi } from "../../api/modules/employee.api";
import { designationApi } from "../../api/modules/designation.api";

import "./Employees.css";

const COMPANY_ID = 1;

const EMPTY_FORM = {
  firstName: "",
  lastName: "",
  fullName: "",
  email: "",
  phone: "",
  dateOfBirth: "",
  gender: "",
  address: "",
  city: "",
  state: "",
  postalCode: "",
  companyId: String(COMPANY_ID),
  designationId: "",
  joiningDate: new Date().toISOString().slice(0, 10),
  employmentType: "Full-time",
  status: "Active",
  reportingManagerId: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
  // Legacy UI-only fields retained for the existing profile preview.
  emergencyContact: "",
  jobTitle: "",
  department: "Engineering",
  reportingManager: "",
  workMode: "WFO",
  role: "Employee",
  lastWorkingDay: "",
  bankAccountNumber: "",
  ifscCode: "",
  panNumber: "",
  uanNumber: "",
  documents: ["Offer Letter"],
};


function normalizeList(response, alternateKey) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.items)) return response.items;
  if (Array.isArray(response?.[alternateKey])) {
    return response[alternateKey];
  }

  return [];
}

function toRow(emp, designations = []) {
  const designation = designations.find(
    (d) => Number(d.id) === Number(emp.designation_id)
  );

  const normalizedRole = emp.role || emp.user_role || "";

  return {
    id: emp.employee_code || `EMP-${emp.id}`,
    apiId: emp.id,

    fullName: `${emp.first_name || ""} ${emp.last_name || ""}`.trim(),
    email: emp.email || "",
    phone: emp.phone || "",
    address: emp.address || "",

    emergencyContact: emp.emergency_contact_name
      ? `${emp.emergency_contact_name} (${emp.emergency_contact_phone || "—"})`
      : "",

    designationId: emp.designation_id
      ? String(emp.designation_id)
      : "",

    jobTitle:
      designation?.title ||
      emp.designation_title ||
      "",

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
    ifscCode: emp.ifsc_code || "",
    panNumber: emp.pan_number || "",
    uanNumber: emp.uan_number || "",

    documents: [],
    pendingApproval: null,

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

    backendData: emp,
  };
}

function getPhotoUrl(response) {
  return typeof response === "string"
    ? response
    : response?.photo_url ||
        response?.signed_url ||
        response?.url ||
        response?.data?.photo_url ||
        response?.data?.signed_url ||
        response?.data?.url ||
        "";
}

// Loads and caches each employee's signed photo URL independently.
function EmployeeDirectoryPerson({ employee, detail }) {
  const [photoRef, isNearViewport] = useInView();
  const photoQuery = useQuery({
    queryKey: ["employees", "photo", employee.apiId],
    queryFn: () => employeeApi.getEmployeePhoto(employee.apiId),
    enabled: isNearViewport && employee.apiId != null && Boolean(employee.profilePhotoPath),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  return (
    <Person
      containerRef={photoRef}
      name={employee.fullName}
      detail={detail}
      seed={employee.id}
      photo={getPhotoUrl(photoQuery.data)}
    />
  );
}

function EmployeeMobilePhoto({ employee }) {
  const [photoRef, isNearViewport] = useInView();
  const photoQuery = useQuery({
    queryKey: ["employees", "photo", employee.apiId],
    queryFn: () => employeeApi.getEmployeePhoto(employee.apiId),
    enabled: isNearViewport && employee.apiId != null && Boolean(employee.profilePhotoPath),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  const photo = getPhotoUrl(photoQuery.data);
  const initials = (employee.fullName || "Employee")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return photo ? (
    <img ref={photoRef} loading="lazy" decoding="async" className="mobile-employee-avatar" src={photo} alt={`${employee.fullName} profile`} />
  ) : (
    <span ref={photoRef} className="mobile-employee-avatar mobile-employee-avatar-fallback" aria-hidden="true">
      {initials || "E"}
    </span>
  );
}

export default function EmployeesPage() {
  const { currentRole, activeUser } = useOutletContext();

  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const onHome = () => navigate("/");

  const currentUserId = activeUser?.id;

  const canCreate = CAN_CREATE_EMPLOYEE(currentRole);
  const canEditAny = CAN_EDIT_ANY_EMPLOYEE(currentRole);

  // --------------------------------------------------
  // React Query: employee directory
  // --------------------------------------------------

  const employeesQuery = useQuery({
    queryKey: ["employees", "directory", COMPANY_ID],

    queryFn: async () => {
      const response = await employeeApi.getEmployees(COMPANY_ID);
      return normalizeList(response, "employees");
    },

    enabled: canEditAny,
    staleTime: 2 * 60 * 1000,
  });

  // --------------------------------------------------
  // React Query: designations
  // --------------------------------------------------

  const designationsQuery = useQuery({
    queryKey: ["designations", COMPANY_ID],

    queryFn: async () => {
      const response = await designationApi.getDesignations(COMPANY_ID);
      return normalizeList(response, "designations");
    },

    staleTime: 15 * 60 * 1000,
  });

  const designations = designationsQuery.data ?? [];

  // --------------------------------------------------
  // Local UI state
  // --------------------------------------------------

  const [employeeOverrides, setEmployeeOverrides] = useState({});

  const [viewMode, setViewMode] = useState(() =>
    window.matchMedia("(max-width: 767px)").matches
      ? "cards"
      : "table"
  );

  // Keep the employee directory layout comfortable on smaller screens.
  // Mobile uses cards; tablet and desktop use the table by default.
  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 767px)");

    const handleScreenChange = (event) => {
      setViewMode(event.matches ? "cards" : "table");
    };

    mediaQuery.addEventListener("change", handleScreenChange);

    return () => {
      mediaQuery.removeEventListener("change", handleScreenChange);
    };
  }, []);
  const [expandedEmployeeId, setExpandedEmployeeId] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");

  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [modeFilter, setModeFilter] = useState("all");

  const [modalMode, setModalMode] = useState(null);
  const [editingEmployee, setEditingEmployee] = useState(null);

  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");

  const [banner, setBanner] = useState(null);

  const [viewingEmployee, setViewingEmployee] = useState(null);

  // Reuse the same cached photo request used by the directory and Org Chart.
  const viewingPhotoQuery = useQuery({
    queryKey: ["employees", "photo", viewingEmployee?.apiId],
    queryFn: () => employeeApi.getEmployeePhoto(viewingEmployee.apiId),
    enabled: Boolean(
      viewingEmployee?.apiId && viewingEmployee?.profilePhotoPath
    ),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  useEffect(() => {
    setEmployeePhoto(getPhotoUrl(viewingPhotoQuery.data));
  }, [viewingPhotoQuery.data]);

  const photoLoading = viewingPhotoQuery.isLoading;
  const [employeePhoto, setEmployeePhoto] = useState("");

  // --------------------------------------------------
  // Derived employee rows
  // --------------------------------------------------

  const employees = useMemo(() => {
    const rows = employeesQuery.data ?? [];

    return rows.map((row) => {
      const employee = toRow(row, designations);

      return {
        ...employee,
        ...(employeeOverrides[employee.apiId] || {}),
      };
    });
  }, [
    employeesQuery.data,
    designations,
    employeeOverrides,
  ]);

  // --------------------------------------------------
  // React Query mutations
  // --------------------------------------------------

  const createEmployeeMutation = useMutation({
    mutationFn: (payload) =>
      employeeApi.createEmployee(payload),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["employees", "directory", COMPANY_ID],
      });
    },
  });

  const updateEmployeeMutation = useMutation({
    mutationFn: ({ id, payload }) =>
      employeeApi.updateEmployee(id, payload),

    onSuccess: async (updated) => {
      const updatedId = updated?.id;

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["employees", "directory", COMPANY_ID],
        }),

        ...(updatedId != null
          ? [
              queryClient.invalidateQueries({
                queryKey: ["employees", "detail", updatedId],
              }),
            ]
          : []),
      ]);
    },
  });

  // --------------------------------------------------
  // Filters
  // --------------------------------------------------

  const departments = useMemo(() => {
    const values = new Set(
      employees
        .map((employee) => employee.department)
        .filter(Boolean)
    );

    return ["all", ...Array.from(values).sort()];
  }, [employees]);

  const filteredEmployees = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return employees.filter((emp) => {
      const matchesQuery =
        !query ||
        (emp.fullName || "").toLowerCase().includes(query) ||
        (emp.id || "").toLowerCase().includes(query) ||
        (emp.department || "").toLowerCase().includes(query) ||
        (emp.jobTitle || "").toLowerCase().includes(query) ||
        (emp.email || "").toLowerCase().includes(query);

      const matchesDepartment =
        departmentFilter === "all" ||
        emp.department === departmentFilter;

      const matchesStatus =
        statusFilter === "all" ||
        (emp.status || "").toLowerCase() ===
          statusFilter.toLowerCase();

      const matchesMode =
        modeFilter === "all" ||
        (emp.workMode || "").toLowerCase() ===
          modeFilter.toLowerCase();

      return (
        matchesQuery &&
        matchesDepartment &&
        matchesStatus &&
        matchesMode
      );
    });
  }, [
    employees,
    searchQuery,
    departmentFilter,
    statusFilter,
    modeFilter,
  ]);

  // --------------------------------------------------
  // Modal actions
  // --------------------------------------------------

  function openCreateModal() {
    if (!canCreate) {
      setBanner({
        type: "warn",
        text: `Access denied: ${currentRole} role cannot create employees. Only HR and Admin can create records.`,
      });

      return;
    }

    setEditingEmployee(null);
    setForm({ ...EMPTY_FORM });

    removeNewPhoto();

    setModalMode("create");
  }

  function openEditModal(emp) {
    const isSelf =
      String(emp.id) === String(currentUserId) ||
      String(emp.apiId) === String(currentUserId);

    if (!canEditAny && !isSelf) {
      setBanner({
        type: "warn",
        text: `Access denied: ${currentRole} can only update their own profile.`,
      });

      return;
    }

    setEditingEmployee(emp);

    setForm({
      ...EMPTY_FORM,
      firstName: emp.firstName || "",
      lastName: emp.lastName || "",
      fullName: emp.fullName || "",
      email: emp.email || "",
      phone: emp.phone || "",
      dateOfBirth: emp.dateOfBirth || "",
      gender: emp.gender || "",
      address: emp.address || "",
      city: emp.city || "",
      state: emp.state || "",
      postalCode: emp.postalCode || "",
      companyId: String(emp.companyId ?? COMPANY_ID),
      designationId: emp.designationId || "",
      joiningDate: emp.joiningDate || "",
      employmentType: emp.employmentType || "Full-time",
      status: emp.status || "Active",
      reportingManagerId: emp.reportingManagerId ? String(emp.reportingManagerId) : "",
      emergencyContactName: emp.emergencyContactName || "",
      emergencyContactPhone: emp.emergencyContactPhone || "",
      emergencyContact: emp.emergencyContact || "",
      jobTitle: emp.jobTitle || "",
      department: emp.department || "",
      reportingManager: emp.reportingManager || "",
      workMode: emp.workMode || "WFO",
      role: emp.role || "Employee",
      lastWorkingDay: emp.lastWorkingDay || "",
      bankAccountNumber: emp.bankAccountNumber || "",
      ifscCode: emp.ifscCode || "",
      panNumber: emp.panNumber || "",
      uanNumber: emp.uanNumber || "",
      documents: emp.documents || [],
    });

    setModalMode("edit");
  }

  function openViewModal(emp) {
    setViewingEmployee(emp);
    setEmployeePhoto("");
  }

  function handleChange(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

    function handleNewPhotoChange(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setBanner({
        type: "warn",
        text: "Please select a valid image file.",
      });
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setBanner({
        type: "warn",
        text: "Image size must not exceed 5 MB.",
      });
      event.target.value = "";
      return;
    }

    if (photoPreview) {
      URL.revokeObjectURL(photoPreview);
    }

    setSelectedPhoto(file);
    setPhotoPreview(URL.createObjectURL(file));
  }

  function removeNewPhoto() {
    if (photoPreview) {
      URL.revokeObjectURL(photoPreview);
    }

    setSelectedPhoto(null);
    setPhotoPreview("");
  }


  // --------------------------------------------------
  // Create and update employee
  // --------------------------------------------------

  async function handleSubmit(event) {
    event.preventDefault();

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

        const payload = {
          first_name: form.firstName.trim(),
          last_name: form.lastName.trim(),
          email: form.email.trim() || null,
          phone: form.phone.trim() || null,
          date_of_birth: form.dateOfBirth || null,
          gender: form.gender || null,
          address: form.address.trim() || null,
          city: form.city.trim() || null,
          state: form.state.trim() || null,
          postal_code: form.postalCode.trim() || null,
          company_id: Number(form.companyId),
          designation_id: form.designationId ? Number(form.designationId) : null,
          joining_date: form.joiningDate,
          employment_type: form.employmentType || "Full-time",
          employment_status: form.status || "Active",
          reporting_manager_id: form.reportingManagerId ? Number(form.reportingManagerId) : null,
          emergency_contact_name: form.emergencyContactName.trim() || null,
          emergency_contact_phone: form.emergencyContactPhone.trim() || null,
        };

        const created =
          await createEmployeeMutation.mutateAsync(payload);

        const row = toRow(created, designations);

        let successMessage = `Created ${row.fullName} (${row.id}).`;

        if (selectedPhoto && created?.id) {
          try {
            await employeeApi.uploadEmployeePhoto(
              created.id,
              selectedPhoto
            );

            await queryClient.invalidateQueries({
              queryKey: ["employees", "photo", created.id],
            });

            successMessage += " Profile photo uploaded successfully.";
          } catch (photoError) {
            successMessage +=
              ` However, the employee was created but photo upload failed: ${
                photoError?.message || "Please try uploading it again."
              }`;
          }
        }

        removeNewPhoto();

        setBanner({
          type: selectedPhoto ? "ok" : "ok",
          text: successMessage,
        });

        setModalMode(null);
        return;
      }

      if (modalMode === "edit" && editingEmployee) {
        if (canEditAny && editingEmployee.apiId != null) {
          const payload = {
            first_name: form.firstName.trim(),
            last_name: form.lastName.trim(),
            email: form.email.trim() || null,
            phone: form.phone.trim() || null,
            date_of_birth: form.dateOfBirth || null,
            gender: form.gender || null,
            address: form.address.trim() || null,
            city: form.city.trim() || null,
            state: form.state.trim() || null,
            postal_code: form.postalCode.trim() || null,
            company_id: Number(form.companyId),
            designation_id: form.designationId ? Number(form.designationId) : null,
            joining_date: form.joiningDate || null,
            employment_type: form.employmentType || "Full-time",
            employment_status: form.status || "Active",
            reporting_manager_id: form.reportingManagerId ? Number(form.reportingManagerId) : null,
            emergency_contact_name: form.emergencyContactName.trim() || null,
            emergency_contact_phone: form.emergencyContactPhone.trim() || null,
          };

          const updated =
            await updateEmployeeMutation.mutateAsync({
              id: editingEmployee.apiId,
              payload,
            });

          const updatedRow = toRow(updated, designations);

          setBanner({
            type: "ok",
            text: `Updated employee record for ${updatedRow.fullName} (${updatedRow.id}).`,
          });
        } else {
          // Employee self-update remains a frontend-only preview.
          // No backend approval endpoint is currently connected.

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

          const hasSensitive =
            Object.keys(sensitiveChanges).length > 0;

          setEmployeeOverrides((previous) => ({
            ...previous,

            [editingEmployee.apiId]: {
              ...previous[editingEmployee.apiId],
              ...immediateUpdates,

              ...(hasSensitive
                ? {
                    pendingApproval: {
                      requestedAt:
                        new Date().toLocaleDateString("en-IN"),
                      changes: sensitiveChanges,
                    },
                  }
                : {}),
            },
          }));

          setBanner({
            type: hasSensitive ? "warn" : "ok",

            text: hasSensitive
              ? "Contact details saved. Sensitive field changes have been sent to HR for approval."
              : "Your profile details have been updated.",
          });
        }

        setModalMode(null);
      }
    } catch (error) {
      setBanner({
        type: "warn",
        text: error?.message || "Failed to save employee record.",
      });
    } finally {
      setSaving(false);
    }
  }

  // --------------------------------------------------
  // Sensitive field approval (frontend-only)
  // --------------------------------------------------

  function handleApprovalDecision(empId, approve) {
    if (!canEditAny) return;

    const target = employees.find(
      (emp) => emp.id === empId
    );

    if (!target?.pendingApproval) return;

    setEmployeeOverrides((previous) => ({
      ...previous,

      [target.apiId]: {
        ...previous[target.apiId],

        ...(approve
          ? target.pendingApproval.changes
          : {}),

        pendingApproval: null,
      },
    }));

    setBanner({
      type: "ok",

      text: approve
        ? `Approved sensitive profile changes for ${empId}.`
        : `Rejected sensitive profile changes for ${empId}.`,
    });
  }

  // --------------------------------------------------
  // Summary counts
  // --------------------------------------------------

  const activeCount = employees.filter(
    (emp) => emp.status === "Active"
  ).length;

  const inactiveCount = employees.length - activeCount;

  const pendingCount = employees.filter(
    (emp) => emp.pendingApproval
  ).length;

  // --------------------------------------------------
  // Render
  // --------------------------------------------------

  return (
    <>
      <PageHead
        title="Manage employees"
        crumb="Employees / Manage employees"
        onHome={onHome}
        actions={
          canCreate ? (
            <button
              type="button"
              className="btn-primary"
              onClick={openCreateModal}
            >
              <UserPlus {...ICON} size={17} />
              Add employee
            </button>
          ) : (
            <span
              className="pill off locked"
              title="HR or Admin role required"
            >
              <Lock {...ICON} size={13} />
              Add employee (HR / Admin only)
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

          {pendingCount > 0 && (
            <span className="pill">
              {pendingCount} Pending approval
            </span>
          )}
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
        <div
          className={`alert ${banner.type === "warn" ? "warn" : ""}`}
          role="status"
        >
          <span>{banner.text}</span>

          <button
            type="button"
            className="icon-btn"
            onClick={() => setBanner(null)}
            aria-label="Dismiss"
          >
            <X {...ICON} size={16} />
          </button>
        </div>
      )}

      {employeesQuery.isLoading && (
        <div className="card">
          <p className="empty">Loading employees...</p>
        </div>
      )}

      {employeesQuery.isError && (
        <div className="alert warn" role="alert">
          <span>
            {employeesQuery.error?.message ||
              "Unable to load employees."}
          </span>

          <button
            type="button"
            className="btn row-btn"
            onClick={() => employeesQuery.refetch()}
          >
            Retry
          </button>
        </div>
      )}

      {designationsQuery.isError && (
        <div className="alert warn" role="alert">
          Unable to load designations. Some designation names may be unavailable.
        </div>
      )}

      {!employeesQuery.isLoading && !employeesQuery.isError && (
        <>
          <div className="card toolbar">
            <div className="search-field">
              <Search {...ICON} size={16} />

              <input
                type="text"
                aria-label="Search employees"
                placeholder="Search name, ID or role"
                value={searchQuery}
                onChange={(event) =>
                  setSearchQuery(event.target.value)
                }
              />
            </div>

            <select
              aria-label="Filter by department"
              value={departmentFilter}
              onChange={(event) =>
                setDepartmentFilter(event.target.value)
              }
            >
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept === "all"
                    ? "All departments"
                    : dept}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value)
              }
            >
              <option value="all">Status: All</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>

            <select
              aria-label="Filter by work mode"
              value={modeFilter}
              onChange={(event) =>
                setModeFilter(event.target.value)
              }
            >
              <option value="all">Mode: All</option>
              <option value="WFO">WFO</option>
              <option value="WFH">WFH</option>
              <option value="Hybrid">Hybrid</option>
            </select>

            <div
              className="view-toggle"
              role="group"
              aria-label="View mode"
            >
              <button
                type="button"
                className={`icon-btn outlined${
                  viewMode === "table" ? " active" : ""
                }`}
                aria-pressed={viewMode === "table"}
                aria-label="Table view"
                onClick={() => setViewMode("table")}
              >
                <List {...ICON} size={16} />
              </button>

              <button
                type="button"
                className={`icon-btn outlined${
                  viewMode === "cards" ? " active" : ""
                }`}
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
          ) : (
            <div className="mobile-employee-list" aria-label="Employee directory">
              {filteredEmployees.map((emp) => {
                const mobileEmployeeKey = String(emp.apiId ?? emp.id);
                const isExpanded = expandedEmployeeId === mobileEmployeeKey;
                const canEditRow =
                  canEditAny ||
                  String(emp.id) === String(currentUserId) ||
                  String(emp.apiId) === String(currentUserId);

                return (
                  <article className={`mobile-employee-item${isExpanded ? " is-expanded" : ""}`} key={`mobile-${emp.id}`}>
                    <button
                      type="button"
                      className="mobile-employee-summary"
                      aria-expanded={isExpanded}
                      aria-controls={`employee-extra-${mobileEmployeeKey}`}
                      onClick={() => setExpandedEmployeeId(isExpanded ? null : mobileEmployeeKey)}
                    >
                      <EmployeeMobilePhoto employee={emp} />
                      <span className="mobile-employee-identity">
                        <small className="mobile-employee-id">{emp.id}</small>
                        <strong>{emp.fullName || "Unnamed employee"}</strong>
                      </span>
                      <ChevronDown {...ICON} className="mobile-employee-chevron" size={19} aria-hidden="true" />
                    </button>

                    {isExpanded && (
                      <div className="mobile-employee-expanded" id={`employee-extra-${mobileEmployeeKey}`}>
                        <div className="mobile-employee-status-row">
                          <Pill>{emp.status || "Active"}</Pill>
                          {emp.pendingApproval && <Pill tone="warn">HR approval pending</Pill>}
                        </div>
                        <dl className="mobile-employee-details">
                          <div><dt>Designation</dt><dd>{emp.jobTitle || "—"}</dd></div>
                          <div><dt>Department</dt><dd>{emp.department || "—"}</dd></div>
                          <div><dt>Email</dt><dd>{emp.email || "—"}</dd></div>
                          <div><dt>Phone</dt><dd>{emp.phone || "—"}</dd></div>
                          <div><dt>Work mode</dt><dd>{emp.workMode || "—"}</dd></div>
                          <div><dt>Reporting manager</dt><dd>{emp.reportingManager || "—"}</dd></div>
                          <div><dt>Joining date</dt><dd>{emp.joiningDate || "—"}</dd></div>
                          <div><dt>Employment type</dt><dd>{emp.employmentType || "—"}</dd></div>
                        </dl>
                        <div className="mobile-employee-actions">
                          <button type="button" className="btn row-btn" onClick={() => openViewModal(emp)}>
                            <Eye {...ICON} size={15} /> View full profile
                          </button>
                          {canEditRow && (
                            <button type="button" className="btn-primary row-btn" onClick={() => openEditModal(emp)}>
                              <Pencil {...ICON} size={15} /> {canEditAny ? "Edit employee" : "Update profile"}
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          <div className="desktop-employee-directory">
          {filteredEmployees.length === 0 ? (
            <div className="card">
              <p className="empty">No matching employees.</p>
            </div>
          ) : viewMode === "cards" ? (
            <div className="emp-grid">
              {filteredEmployees.map((emp) => {
                const canEditRow =
                  canEditAny ||
                  String(emp.id) === String(currentUserId) ||
                  String(emp.apiId) === String(currentUserId);

                return (
                  <article className="card emp-card" key={emp.id}>
                    <div className="emp-card-top">
                      <EmployeeDirectoryPerson
                        employee={emp}
                        detail={emp.jobTitle || emp.email}
                      />

                      <span className="emp-code">{emp.id}</span>
                    </div>

                    <div className="emp-card-badges">
                      <Pill>{emp.status || "Active"}</Pill>

                      {emp.pendingApproval && (
                        <Pill tone="warn">
                          HR approval pending
                        </Pill>
                      )}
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
                        <ShieldCheck {...ICON} size={13} />
                        {emp.role || "Employee"}
                      </span>

                      <div className="row">
                        <button
                          type="button"
                          className="btn row-btn"
                          onClick={() => openViewModal(emp)}
                        >
                          <Eye {...ICON} size={14} />
                          View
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
                      const canEditRow =
                        canEditAny ||
                        String(emp.id) === String(currentUserId) ||
                        String(emp.apiId) === String(currentUserId);

                      return (
                        <tr key={emp.id}>
                          <td>
                            <b>{emp.id}</b>
                          </td>

                          <td>
                            <EmployeeDirectoryPerson
                              employee={emp}
                              detail={emp.email}
                            />
                          </td>

                          <td>
                            <div>{emp.jobTitle || "—"}</div>
                            <small>{emp.department || "—"}</small>
                          </td>

                          <td>
                            <span className="mode-tag">
                              {emp.workMode || "—"}
                            </span>
                          </td>

                          <td>{emp.reportingManager || "—"}</td>

                          <td>
                            <span className="mode-tag">
                              <ShieldCheck {...ICON} size={13} />
                              {emp.role || "—"}
                            </span>
                          </td>

                          <td>
                            <div className="status-cell">
                              <Pill>{emp.status || "—"}</Pill>

                              {emp.pendingApproval && (
                                <Pill tone="warn">
                                  HR approval pending
                                </Pill>
                              )}
                            </div>
                          </td>

                          <td>
                            <div className="row">
                              <button
                                type="button"
                                className="btn row-btn"
                                onClick={() => openViewModal(emp)}
                              >
                                <Eye {...ICON} size={14} />
                                View
                              </button>

                              {canEditRow && (
                                <button
                                  type="button"
                                  className="btn row-btn"
                                  onClick={() => openEditModal(emp)}
                                >
                                  <Pencil {...ICON} size={14} />
                                  {canEditAny
                                    ? "Edit"
                                    : "Update profile"}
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
          </div>
        </>
      )}

      {/* Create / Edit employee modal */}
      {modalMode && (
        <Modal
          wide
          title={
            modalMode === "create"
              ? "Create new employee"
              : `Update employee · ${editingEmployee.id}`
          }
          onClose={() => setModalMode(null)}
        >
          {modalMode === "edit" &&
            canEditAny &&
            editingEmployee?.pendingApproval && (
              <div className="pending-box">
                <strong>
                  Pending sensitive profile changes (requested{" "}
                  {editingEmployee.pendingApproval.requestedAt})
                </strong>

                <ul>
                  {Object.entries(
                    editingEmployee.pendingApproval.changes
                  ).map(([key, value]) => (
                    <li key={key}>
                      <b>{key}:</b>{" "}
                      {String(editingEmployee[key] || "—")} →{" "}
                      <b>{String(value)}</b>
                    </li>
                  ))}
                </ul>

                <div className="row">
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() =>
                      handleApprovalDecision(editingEmployee.id, true)
                    }
                  >
                    <Check {...ICON} size={16} />
                    Approve changes
                  </button>

                  <button
                    type="button"
                    className="btn"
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
            <div className="form-section">Personal information</div>
            {modalMode === "create" && (
              <div className="employee-photo-upload">
                <div className="employee-photo-preview">
                  {photoPreview ? (
                    <img
                      src={photoPreview}
                      alt="New employee preview"
                    />
                  ) : (
                    <div className="employee-photo-placeholder">
                      <Camera size={26} />
                      <span>No photo selected</span>
                    </div>
                  )}
                </div>

                <div className="employee-photo-upload-actions">
                  <strong>Profile photo</strong>

                  <p>
                    Select a photo for this employee. Maximum size: 5 MB.
                  </p>

                  <label className="btn employee-photo-select">
                    <Camera size={15} />
                    Choose photo

                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={handleNewPhotoChange}
                    />
                  </label>

                  {photoPreview && (
                    <button
                      type="button"
                      className="btn employee-photo-remove"
                      onClick={removeNewPhoto}
                    >
                      <X size={15} />
                      Remove
                    </button>
                  )}
                </div>
              </div>
            )}
            <div className="form-grid">
              <label>
                First name *
                <input required minLength={2} maxLength={100} autoComplete="given-name" value={form.firstName} onChange={(event) => handleChange("firstName", event.target.value)} />
              </label>
              <label>
                Last name *
                <input required minLength={1} maxLength={100} autoComplete="family-name" value={form.lastName} onChange={(event) => handleChange("lastName", event.target.value)} />
              </label>
              <label>
                Date of birth
                <input type="date" value={form.dateOfBirth} onChange={(event) => handleChange("dateOfBirth", event.target.value)} />
              </label>
              <label>
                Gender
                <select value={form.gender} onChange={(event) => handleChange("gender", event.target.value)}>
                  <option value="">Select gender</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Non-binary">Non-binary</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                  <option value="Other">Other</option>
                </select>
              </label>
            </div>

            <div className="form-section">Contact information</div>
            <div className="form-grid">
              <label>
                Work email
                <input type="email" maxLength={255} autoComplete="email" value={form.email} onChange={(event) => handleChange("email", event.target.value)} />
              </label>
              <label>
                Phone number
                <input type="tel" maxLength={20} autoComplete="tel" value={form.phone} onChange={(event) => handleChange("phone", event.target.value)} />
              </label>
              <label className="full">
                Address
                <input maxLength={500} autoComplete="street-address" value={form.address} onChange={(event) => handleChange("address", event.target.value)} />
              </label>
              <label>
                City
                <input maxLength={100} autoComplete="address-level2" value={form.city} onChange={(event) => handleChange("city", event.target.value)} />
              </label>
              <label>
                State
                <input maxLength={100} autoComplete="address-level1" value={form.state} onChange={(event) => handleChange("state", event.target.value)} />
              </label>
              <label>
                Postal code
                <input maxLength={20} autoComplete="postal-code" value={form.postalCode} onChange={(event) => handleChange("postalCode", event.target.value)} />
              </label>
            </div>

            <div className="form-section">Employment information</div>
            <div className="form-grid">
              <label>
                Company ID *
                <input type="number" min="1" step="1" required value={form.companyId} onChange={(event) => handleChange("companyId", event.target.value)} />
              </label>
              <label>
                Designation
                <select value={form.designationId} onChange={(event) => handleChange("designationId", event.target.value)}>
                  <option value="">Select designation</option>
                  {designations.map((designation) => <option key={designation.id} value={String(designation.id)}>{designation.title || designation.name || `Designation ${designation.id}`}</option>)}
                </select>
              </label>
              <label>
                Joining date *
                <input type="date" required value={form.joiningDate} onChange={(event) => handleChange("joiningDate", event.target.value)} />
              </label>
              <label>
                Employment type *
                <select required value={form.employmentType} onChange={(event) => handleChange("employmentType", event.target.value)}>
                  <option value="Full-time">Full-time</option>
                  <option value="Part-time">Part-time</option>
                  <option value="Intern">Intern</option>
                  <option value="Contract">Contract</option>
                  <option value="Temporary">Temporary</option>
                </select>
              </label>
              <label>
                Employment status *
                <select required disabled={modalMode === "edit" && !canEditAny} value={form.status} onChange={(event) => handleChange("status", event.target.value)}>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                  <option value="On Leave">On Leave</option>
                  <option value="Probation">Probation</option>
                </select>
              </label>
              <label>
                Reporting manager
                <select value={form.reportingManagerId} onChange={(event) => handleChange("reportingManagerId", event.target.value)}>
                  <option value="">No reporting manager</option>
                  {employees.filter((employee) => employee.apiId != null && String(employee.apiId) !== String(editingEmployee?.apiId)).map((employee) => <option key={employee.apiId} value={String(employee.apiId)}>{employee.fullName} · {employee.id}</option>)}
                </select>
              </label>
            </div>

            <div className="form-section">Emergency contact</div>
            <div className="form-grid">
              <label>
                Contact name
                <input maxLength={150} value={form.emergencyContactName} onChange={(event) => handleChange("emergencyContactName", event.target.value)} />
              </label>
              <label>
                Contact phone
                <input type="tel" maxLength={20} value={form.emergencyContactPhone} onChange={(event) => handleChange("emergencyContactPhone", event.target.value)} />
              </label>
            </div>

            <div className="modal-foot">
              <button type="button" className="btn" onClick={() => setModalMode(null)}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={saving || createEmployeeMutation.isPending || updateEmployeeMutation.isPending}>
                {saving ? "Saving..." : modalMode === "create" ? "Create employee" : canEditAny ? "Save employee changes" : "Submit profile update"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Employee details modal */}
      {viewingEmployee && (
        <Modal
          wide
          title={`Employee Profile · ${viewingEmployee.fullName}`}
          onClose={() => setViewingEmployee(null)}
        >
          {(() => {
            const emp = viewingEmployee.backendData || {};

            const designation = designations.find(
              (d) => Number(d.id) === Number(emp.designation_id)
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
                  ? {
                      hour: "2-digit",
                      minute: "2-digit",
                    }
                  : {}),
              });
            };

            const Detail = ({ label, value }) => (
              <div className="employee-detail-item">
                <dt>{label}</dt>
                <dd>
                  {value !== null &&
                  value !== undefined &&
                  value !== ""
                    ? String(value)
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
                    <Detail
                      label="Employee Code"
                      value={emp.employee_code}
                    />
                    <Detail
                      label="First Name"
                      value={emp.first_name}
                    />
                    <Detail
                      label="Last Name"
                      value={emp.last_name}
                    />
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
                    <Detail
                      label="Postal Code"
                      value={emp.postal_code}
                    />
                    <Detail
                      label="Emergency Contact"
                      value={emp.emergency_contact_name}
                    />
                    <Detail
                      label="Emergency Contact Phone"
                      value={emp.emergency_contact_phone}
                    />
                  </dl>
                </section>

                <section className="employee-details-section">
                  <h3>Employment Information</h3>

                  <dl className="employee-details-grid">
                    <Detail
                      label="Company ID"
                      value={emp.company_id}
                    />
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
                    <Detail
                      label="Reporting Manager"
                      value={emp.reporting_manager_name}
                    />
                  </dl>
                </section>

                <section className="employee-details-section">
                  <h3>Additional Information</h3>

                  <dl className="employee-details-grid">
                    <Detail
                      label="Bank Account Number"
                      value={emp.account_number}
                    />
                    <Detail
                      label="IFSC Code"
                      value={emp.ifsc_code}
                    />
                    <Detail
                      label="PAN Number"
                      value={emp.pan_number}
                    />
                    <Detail
                      label="UAN Number"
                      value={emp.uan_number}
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
                        loading="lazy"
                        decoding="async"
                        alt={`${viewingEmployee.fullName} profile`}
                        className="employee-profile-photo"
                        onError={() => setEmployeePhoto("")}
                      />
                    ) : (
                      <Person
                        name={viewingEmployee.fullName}
                        detail="No profile photo available"
                        seed={viewingEmployee.id}
                      />
                    )}
                  </div>
                </section>

                <div className="employee-details-footer">
                  <span>
                    Created: {formatDate(emp.created_at)}
                  </span>

                  <span>
                    Last Updated: {formatDate(emp.updated_at)}
                  </span>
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

