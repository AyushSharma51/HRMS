
import { useMemo, useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  Edit3,
  Plus,
  RefreshCw,
  Trash2,
  Wallet,
  X,
} from "lucide-react";

import { useAuth } from "../../components/auth/AuthContext";
import { useOutletContext } from "react-router-dom";

import { employeeApi } from "../../api/modules/employee.api";
import { salaryProfileApi } from "../../api/modules/salary-profile.api";
import { formatINR } from "../../utils/format";
import "../../styles/module-pages.css";
import "./SalaryProfiles.css";

const MONEY_FIELDS = [
  { name: "basic", label: "Basic Salary", group: "earnings" },
  {
    name: "house_rent_allowance",
    label: "House Rent Allowance",
    group: "earnings",
  },
  {
    name: "special_allowance",
    label: "Special Allowance",
    group: "earnings",
  },
  { name: "income_tax", label: "Income Tax", group: "deductions" },
  {
    name: "provident_fund",
    label: "Provident Fund",
    group: "deductions",
  },
  { name: "employee_esi", label: "Employee ESI", group: "deductions" },
  {
    name: "professional_tax",
    label: "Professional Tax",
    group: "deductions",
  },
  {
    name: "other_deductions",
    label: "Other Deductions",
    group: "deductions",
  },
  { name: "employer_pf", label: "Employer PF", group: "employer" },
  { name: "employer_esi", label: "Employer ESI", group: "employer" },
];

const EMPTY_FORM = {
  employee_id: "",
  effective_from: "",
  effective_to: "",
  basic: "0",
  house_rent_allowance: "0",
  special_allowance: "0",
  income_tax: "0",
  provident_fund: "0",
  employee_esi: "0",
  professional_tax: "0",
  other_deductions: "0",
  employer_pf: "0",
  employer_esi: "0",
};

function toList(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
}

function getEmployeeName(employee) {
  if (!employee) return "Unknown employee";

  return [employee.first_name, employee.last_name]
    .filter(Boolean)
    .join(" ") || "Unknown employee";
}

function getErrorMessage(error) {
  return (
    error?.cause?.response?.data?.detail ||
    error?.response?.data?.detail ||
    error?.message ||
    "Something went wrong. Please try again."
  );
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(`${value}`.slice(0, 10) + "T00:00:00");

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
}

function calculateSalary(profile) {
  const basic = Number(profile.basic || 0);
  const hra = Number(profile.house_rent_allowance || 0);
  const special = Number(profile.special_allowance || 0);

  const gross = basic + hra + special;

  const deductions = [
    "income_tax",
    "provident_fund",
    "employee_esi",
    "professional_tax",
    "other_deductions",
  ].reduce((total, field) => total + Number(profile[field] || 0), 0);

  const employerContributions =
    Number(profile.employer_pf || 0) +
    Number(profile.employer_esi || 0);

  return {
    gross,
    deductions,
    net: gross - deductions,
    employerContributions,
  };
}

function isFutureProfile(profile) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const effectiveFrom = new Date(
    `${profile.effective_from}`.slice(0, 10) + "T00:00:00"
  );

  return effectiveFrom > today;
}

export default function SalaryProfiles({ currentRole: roleProp }) {
  const { user } = useAuth();
  const outlet = useOutletContext() || {};
  const queryClient = useQueryClient();

  const currentRole = String(
    roleProp || outlet.currentRole || user?.role || "employee"
  ).toLowerCase();

  const isEmployee = currentRole === "employee";
  const canManage = ["admin", "hr"].includes(currentRole);

  const employeeId = user?.employee_id;

  const [selectedEmployee, setSelectedEmployee] = useState(
    employeeId ? String(employeeId) : ""
  );
  const [showForm, setShowForm] = useState(false);
  const [editingProfile, setEditingProfile] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null);

  const activeEmployeeId = isEmployee
    ? employeeId
    : selectedEmployee;


  const employeesQuery = useQuery({
    queryKey: ["salary-profiles", "employees"],
    queryFn: async () => {
      const response = await employeeApi.getEmployees(null, {
        page: 1,
        page_size: 100,
      });
      return toList(response);
    },
    enabled: canManage,
    staleTime: 60_000,
  });

  const employees = employeesQuery.data || [];

  const historyQuery = useQuery({
    queryKey: ["salary-profiles", "history", activeEmployeeId],
    queryFn: () =>
      salaryProfileApi.getEmployeeHistory(activeEmployeeId),
    enabled: Boolean(activeEmployeeId),
    staleTime: 30_000,
  });

  const profiles = useMemo(
    () => toList(historyQuery.data).sort(
      (a, b) =>
        String(b.effective_from).localeCompare(
          String(a.effective_from)
        ) || b.id - a.id
    ),
    [historyQuery.data]
  );
  // Find the salary profile effective on today's local date.
const today = [
  new Date().getFullYear(),
  String(new Date().getMonth() + 1).padStart(2, "0"),
  String(new Date().getDate()).padStart(2, "0"),
].join("-");

const activeProfile = profiles.find((profile) => {
  const from = String(profile.effective_from).slice(0, 10);
  const to = profile.effective_to
    ? String(profile.effective_to).slice(0, 10)
    : null;

  return from <= today && (!to || to >= today);
});

const activeSalary = activeProfile
  ? calculateSalary(activeProfile)
  : null;

  const createMutation = useMutation({
    mutationFn: (data) => salaryProfileApi.createProfile(data),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["salary-profiles", "history", activeEmployeeId],
      });
      setShowForm(false);
      setEditingProfile(null);
      setForm(EMPTY_FORM);
      setActionError("");
      setActionSuccess("Salary profile created successfully.");
    },
    onError: (error) => {
      setActionError(getErrorMessage(error));
      setActionSuccess("");
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ profileId, data }) =>
      salaryProfileApi.updateProfile(profileId, data),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["salary-profiles", "history", activeEmployeeId],
      });
      setShowForm(false);
      setEditingProfile(null);
      setForm(EMPTY_FORM);
      setActionError("");
      setActionSuccess("Salary profile updated successfully.");
    },
    onError: (error) => {
      setActionError(getErrorMessage(error));
      setActionSuccess("");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (profileId) =>
      salaryProfileApi.deleteProfile(profileId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["salary-profiles", "history", activeEmployeeId],
      });
      setConfirmDelete(null);
      setActionError("");
      setActionSuccess("Salary profile deleted successfully.");
    },
    onError: (error) => {
      setActionError(getErrorMessage(error));
      setActionSuccess("");
    },
  });

  const isSaving =
    createMutation.isPending || updateMutation.isPending;

  const isDeleting = deleteMutation.isPending;

  function openCreateForm() {
    setEditingProfile(null);
    setForm({
      ...EMPTY_FORM,
      employee_id: activeEmployeeId
        ? String(activeEmployeeId)
        : "",
    });
    setActionError("");
    setActionSuccess("");
    setShowForm(true);
  }

  function openEditForm(profile) {
    if (!isFutureProfile(profile)) return;

    setEditingProfile(profile);
    setForm({
      ...EMPTY_FORM,
      ...Object.fromEntries(
        MONEY_FIELDS.map(({ name }) => [
          name,
          String(profile[name] ?? 0),
        ])
      ),
      effective_to: profile.effective_to || "",
    });
    setActionError("");
    setActionSuccess("");
    setShowForm(true);
  }

  function closeForm() {
    if (isSaving) return;

    setShowForm(false);
    setEditingProfile(null);
    setForm(EMPTY_FORM);
    setActionError("");
  }

  function updateFormField(name, value) {
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function submitForm(event) {
    event.preventDefault();
    setActionError("");
    setActionSuccess("");

    const salaryData = Object.fromEntries(
      MONEY_FIELDS.map(({ name }) => [
        name,
        Number(form[name] || 0),
      ])
    );

    if (
      Object.values(salaryData).some(
        (value) => !Number.isFinite(value) || value < 0
      )
    ) {
      setActionError("Enter valid non-negative salary amounts.");
      return;
    }

    const effectiveTo = form.effective_to || null;

    if (editingProfile) {
      updateMutation.mutate({
        profileId: editingProfile.id,
        data: {
          ...salaryData,
          effective_to: effectiveTo,
        },
      });
      return;
    }

    if (!form.employee_id || !form.effective_from) {
      setActionError("Select an employee and effective start date.");
      return;
    }

    createMutation.mutate({
      ...salaryData,
      employee_id: Number(form.employee_id),
      effective_from: form.effective_from,
      effective_to: effectiveTo,
    });
  }

  function deleteProfile(profile) {
    setActionError("");
    setActionSuccess("");
    deleteMutation.mutate(profile.id);
  }

  const selectedEmployeeData = employees.find(
    (employee) => String(employee.id) === String(activeEmployeeId)
  );

  const pageTitle = isEmployee
    ? "My Salary Profile"
    : "Salary Profiles";

  return (
    <main className="salary-profiles-page">
      <header className="sp-page-header">
        <div>
          <h1>{pageTitle}</h1>
          <p>
            {isEmployee
              ? "View your salary structure and salary revision history."
              : "Create and manage employee salary structures and revisions."}
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={openCreateForm}
            disabled={!activeEmployeeId}
          >
            <Plus size={16} />
            Create Salary Profile
          </button>
        )}
      </header>

      {actionError && (
        <div className="sp-alert sp-alert-error" role="alert">
          {actionError}
        </div>
      )}

      {actionSuccess && (
        <div className="sp-alert sp-alert-success" role="status">
          {actionSuccess}
        </div>
      )}

      {canManage && (
        <section className="card sp-employee-selector">
          <div>
            <h2>Select Employee</h2>
            <p>Choose an employee to view their salary profile history.</p>
          </div>

          <select
            value={selectedEmployee}
            onChange={(event) => {
              setSelectedEmployee(event.target.value);
              setActionError("");
              setActionSuccess("");
            }}
            disabled={employeesQuery.isLoading}
          >
            <option value="">Select an employee</option>
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {getEmployeeName(employee)}
                {employee.employee_code
                  ? ` (${employee.employee_code})`
                  : ""}
              </option>
            ))}
          </select>
        </section>
      )}

      {canManage && employeesQuery.isError && (
        <div className="sp-alert sp-alert-error" role="alert">
          {getErrorMessage(employeesQuery.error)}
        </div>
      )}

      {activeEmployeeId && (
        <section className="sp-employee-summary">
          <div className="sp-employee-avatar">
            <Wallet size={22} />
          </div>
          <div>
            <h2>
              {isEmployee
                ? "Your Salary Details"
                : getEmployeeName(selectedEmployeeData)}
            </h2>
            <p>
              {isEmployee
                ? "Personal salary information"
                : selectedEmployeeData?.employee_code || "Employee salary history"}
            </p>
          </div>
        </section>
      )}

      {activeEmployeeId &&
        !historyQuery.isLoading &&
        !historyQuery.isError &&
        activeProfile && (
          <section className="card sp-salary-details">
            <div className="card-head">
              <div>
                <h2>Current Salary Breakdown</h2>
                <p>
                  Effective from {formatDate(activeProfile.effective_from)}
                </p>
              </div>
              <span className="pill ok">Active</span>
            </div>

            <div className="sp-salary-grid">
              <div className="sp-salary-group">
                <h3>Earnings</h3>

                <div className="sp-salary-line">
                  <span>Basic Salary</span>
                  <strong>{formatINR(activeProfile.basic)}</strong>
                </div>

                <div className="sp-salary-line">
                  <span>House Rent Allowance</span>
                  <strong>
                    {formatINR(activeProfile.house_rent_allowance)}
                  </strong>
                </div>

                <div className="sp-salary-line">
                  <span>Special Allowance</span>
                  <strong>
                    {formatINR(activeProfile.special_allowance)}
                  </strong>
                </div>

                <div className="sp-salary-total">
                  <span>Gross Salary</span>
                  <strong>{formatINR(activeSalary.gross)}</strong>
                </div>
              </div>

              <div className="sp-salary-group">
                <h3>Deductions</h3>

                <div className="sp-salary-line">
                  <span>Income Tax</span>
                  <strong>{formatINR(activeProfile.income_tax)}</strong>
                </div>

                <div className="sp-salary-line">
                  <span>Provident Fund</span>
                  <strong>{formatINR(activeProfile.provident_fund)}</strong>
                </div>

                <div className="sp-salary-line">
                  <span>Employee ESI</span>
                  <strong>{formatINR(activeProfile.employee_esi)}</strong>
                </div>

                <div className="sp-salary-line">
                  <span>Professional Tax</span>
                  <strong>{formatINR(activeProfile.professional_tax)}</strong>
                </div>

                <div className="sp-salary-line">
                  <span>Other Deductions</span>
                  <strong>{formatINR(activeProfile.other_deductions)}</strong>
                </div>

                <div className="sp-salary-total">
                  <span>Total Deductions</span>
                  <strong>{formatINR(activeSalary.deductions)}</strong>
                </div>
              </div>

              <div className="sp-salary-group">
                <h3>Employer Contributions</h3>

                <div className="sp-salary-line">
                  <span>Employer PF</span>
                  <strong>{formatINR(activeProfile.employer_pf)}</strong>
                </div>

                <div className="sp-salary-line">
                  <span>Employer ESI</span>
                  <strong>{formatINR(activeProfile.employer_esi)}</strong>
                </div>

                <div className="sp-salary-total">
                  <span>Total Employer Contribution</span>
                  <strong>
                    {formatINR(activeSalary.employerContributions)}
                  </strong>
                </div>
              </div>
            </div>

            <div className="sp-net-salary-card">
              <div>
                <span>Net Salary</span>
                <p>Gross salary minus employee deductions</p>
              </div>
              <strong>{formatINR(activeSalary.net)}</strong>
            </div>
          </section>
        )}


      {!activeEmployeeId && canManage && (
        <section className="card sp-empty-state">
          <Wallet size={32} />
          <h2>Select an employee</h2>
          <p>Select an employee above to view or manage salary profiles.</p>
        </section>
      )}

      {activeEmployeeId && (
        <section className="card sp-history-card">
          <div className="card-head">
            <div>
              <h2>Salary Profile History</h2>
              <p>
                All salary structures, including previous and scheduled revisions.
              </p>
            </div>

            <button
              type="button"
              className="btn"
              onClick={() => historyQuery.refetch()}
              disabled={historyQuery.isFetching}
            >
              <RefreshCw
                size={15}
                className={historyQuery.isFetching ? "sp-spinning" : ""}
              />
              Refresh
            </button>
          </div>

          {historyQuery.isLoading ? (
            <div className="sp-empty-state">
              Loading salary profiles...
            </div>
          ) : historyQuery.isError ? (
            <div className="sp-alert sp-alert-error" role="alert">
              {getErrorMessage(historyQuery.error)}
            </div>
          ) : profiles.length === 0 ? (
            <div className="sp-empty-state">
              <Wallet size={32} />
              <h3>No salary profiles found</h3>
              <p>
                {isEmployee
                  ? "Your salary profile has not been created yet."
                  : "Create a salary profile to get started."}
              </p>
            </div>
          ) : (
            <div className="table-scroll">
              <table className="sp-history-table">
                <thead>
                  <tr>
                    <th>Effective From</th>
                    <th>Effective To</th>
                    <th>Basic</th>
                    <th>Gross</th>
                    <th>Deductions</th>
                    <th>Net Salary</th>
                    <th>Employer Contribution</th>
                    <th>Status</th>
                    {canManage && <th>Actions</th>}
                  </tr>
                </thead>

                <tbody>
                  {profiles.map((profile) => {
                    const salary = calculateSalary(profile);
                    const today = new Date().toISOString().slice(0, 10);
                    const from = String(profile.effective_from).slice(0, 10);
                    const to = profile.effective_to
                      ? String(profile.effective_to).slice(0, 10)
                      : null;

                    const status =
                      from > today
                        ? "Scheduled"
                        : to && to < today
                          ? "Expired"
                          : "Active";

                    return (
                      <tr key={profile.id}>
                        <td>{formatDate(profile.effective_from)}</td>
                        <td>{formatDate(profile.effective_to)}</td>
                        <td>{formatINR(profile.basic)}</td>
                        <td>{formatINR(salary.gross)}</td>
                        <td>{formatINR(salary.deductions)}</td>
                        <td className="sp-net-salary">
                          {formatINR(salary.net)}
                        </td>
                        <td>
                          {formatINR(salary.employerContributions)}
                        </td>
                        <td>
                          <span
                            className={`pill ${
                              status === "Active"
                                ? "ok"
                                : status === "Scheduled"
                                  ? "info"
                                  : "off"
                            }`}
                          >
                            {status}
                          </span>
                        </td>

                        {canManage && (
                          <td>
                            <div className="sp-row-actions">
                              {isFutureProfile(profile) && (
                                <button
                                  type="button"
                                  className="btn btn-link"
                                  title="Edit future salary profile"
                                  onClick={() => openEditForm(profile)}
                                >
                                  <Edit3 size={15} />
                                  Edit
                                </button>
                              )}

                              <button
                                type="button"
                                className="btn btn-link sp-delete-btn"
                                title="Delete salary profile"
                                onClick={() => setConfirmDelete(profile)}
                              >
                                <Trash2 size={15} />
                                Delete
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
      
    
      {confirmDelete && (
        <div className="modal-backdrop">
          <section
            className="modal sp-delete-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sp-delete-title"
          >
            <div className="modal-head">
              <div>
                <h2 id="sp-delete-title">Delete Salary Profile?</h2>
                <p>
                  This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="sp-delete-content">
              <p>
                Are you sure you want to delete the salary profile
                effective from{" "}
                <strong>
                  {formatDate(confirmDelete.effective_from)}
                </strong>?
              </p>

              <p className="sp-delete-warning">
                Profiles linked to payroll records cannot be deleted.
              </p>
            </div>

            {actionError && (
              <div
                className="sp-alert sp-alert-error"
                role="alert"
              >
                {actionError}
              </div>
            )}

            <div className="modal-foot">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  if (!isDeleting) {
                    setConfirmDelete(null);
                    setActionError("");
                  }
                }}
                disabled={isDeleting}
              >
                Cancel
              </button>

              <button
                type="button"
                className="btn btn-danger"
                onClick={() => deleteProfile(confirmDelete)}
                disabled={isDeleting}
              >
                <Trash2 size={15} />
                {isDeleting ? "Deleting..." : "Delete Profile"}
              </button>
            </div>
          </section>
        </div>
      )}

      {showForm && (
        <div className="modal-backdrop">
          <section
            className="modal wide sp-form-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sp-form-title"
          >
            <div className="modal-head">
              <div>
                <h2 id="sp-form-title">
                  {editingProfile
                    ? "Edit Future Salary Profile"
                    : "Create Salary Profile"}
                </h2>
                <p>
                  Enter the salary components and effective dates.
                </p>
              </div>

              <button
                type="button"
                className="btn"
                onClick={closeForm}
                disabled={isSaving}
              >
                <X size={17} />
              </button>
            </div>

            <form onSubmit={submitForm}>
              <div className="form-grid">
                {!editingProfile && (
                  <>
                    <label className="form-section full">
                      Employee
                    </label>

                    <label className="full">
                      Select Employee
                      <select
                        value={form.employee_id}
                        onChange={(event) =>
                          updateFormField(
                            "employee_id",
                            event.target.value
                          )
                        }
                        required
                      >
                        <option value="">Select employee</option>
                        {employees.map((employee) => (
                          <option
                            key={employee.id}
                            value={employee.id}
                          >
                            {getEmployeeName(employee)}
                            {employee.employee_code
                              ? ` (${employee.employee_code})`
                              : ""}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      Effective From
                      <input
                        type="date"
                        value={form.effective_from}
                        onChange={(event) =>
                          updateFormField(
                            "effective_from",
                            event.target.value
                          )
                        }
                        required
                      />
                    </label>
                  </>
                )}

                <label>
                  Effective To
                  <input
                    type="date"
                    value={form.effective_to}
                    onChange={(event) =>
                      updateFormField(
                        "effective_to",
                        event.target.value
                      )
                    }
                    min={
                      editingProfile
                        ? editingProfile.effective_from
                        : form.effective_from || undefined
                    }
                  />
                </label>

                <div className="form-section full">
                  Earnings
                </div>

                {MONEY_FIELDS.filter(
                  (field) => field.group === "earnings"
                ).map((field) => (
                  <label key={field.name}>
                    {field.label}
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form[field.name]}
                      onChange={(event) =>
                        updateFormField(
                          field.name,
                          event.target.value
                        )
                      }
                      required
                    />
                  </label>
                ))}

                <div className="form-section full">
                  Employee Deductions
                </div>

                {MONEY_FIELDS.filter(
                  (field) => field.group === "deductions"
                ).map((field) => (
                  <label key={field.name}>
                    {field.label}
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form[field.name]}
                      onChange={(event) =>
                        updateFormField(
                          field.name,
                          event.target.value
                        )
                      }
                      required
                    />
                  </label>
                ))}

                <div className="form-section full">
                  Employer Contributions
                </div>

                {MONEY_FIELDS.filter(
                  (field) => field.group === "employer"
                ).map((field) => (
                  <label key={field.name}>
                    {field.label}
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form[field.name]}
                      onChange={(event) =>
                        updateFormField(
                          field.name,
                          event.target.value
                        )
                      }
                      required
                    />
                  </label>
                ))}
              </div>

              {actionError && (
                <div
                  className="sp-alert sp-alert-error"
                  role="alert"
                >
                  {actionError}
                </div>
              )}

              <div className="modal-foot">
                <button
                  type="button"
                  className="btn"
                  onClick={closeForm}
                  disabled={isSaving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={isSaving}
                >
                  {isSaving
                    ? "Saving..."
                    : editingProfile
                      ? "Update Profile"
                      : "Create Profile"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )} 
      </main>
  );
}

