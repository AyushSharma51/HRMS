
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays,
  Clock3,
  Download,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  X,
  Check,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import { attendanceApi } from "../../api/modules/attendance.api";
import { DateLabel, PageHead } from "../../components/UI/UI";
import "./Attendance.css";

const today = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const EMPTY_FORM = {
  employee_id: "",
  work_date: today(),
  check_in_at: "",
  check_out_at: "",
  status: "present",
  work_mode: "office",
  remarks: "",
};

function recordsFrom(response) {
  if (Array.isArray(response)) return response;
  return Array.isArray(response?.items) ? response.items : [];
}

function correctionsFrom(response) {
  if (Array.isArray(response)) return response;
  return Array.isArray(response?.items) ? response.items : [];
}

function formatDate(value) {
  if (!value) return "—";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatTime(value) {
  if (!value) return "—";
  return new Date(value).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function formatHours(minutes) {
  if (minutes == null) return "—";
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours}h ${mins}m`;
}

function titleCase(value) {
  if (!value) return "—";
  return String(value)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function employeeName(record) {
  const employee = record.employee;

  if (!employee) return `Employee #${record.employee_id}`;

  const name = [employee.first_name, employee.last_name]
    .filter(Boolean)
    .join(" ");

  return name || `Employee #${record.employee_id}`;
}

function toIso(value) {
  return value ? new Date(value).toISOString() : null;
}

function toLocalInput(value) {
  if (!value) return "";
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function StatusBadge({ status }) {
  const normalized = String(status || "unknown").toLowerCase();

  return (
    <span className={`attendance-status status-${normalized}`}>
      {titleCase(status)}
    </span>
  );
}

export default function Attendance() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [workMode, setWorkMode] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [activeTab, setActiveTab] = useState("records");

  const [showForm, setShowForm] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [reviewingId, setReviewingId] = useState(null);
  const [reviewNote, setReviewNote] = useState("");
  const [feedback, setFeedback] = useState(null);

  const filters = useMemo(
    () => ({
      search: search.trim() || undefined,
      status: status || undefined,
      work_mode: workMode || undefined,
      from_date: fromDate || undefined,
      to_date: toDate || undefined,
      sort_by: "work_date",
      sort_order: "desc",
      offset: 0,
      limit: 100,
    }),
    [search, status, workMode, fromDate, toDate]
  );

  const dashboardQuery = useQuery({
    queryKey: ["attendance", "admin-dashboard"],
    queryFn: () => attendanceApi.getDashboard(),
    staleTime: 60 * 1000,
  });

  const recordsQuery = useQuery({
    queryKey: ["attendance", "admin-records", filters],
    queryFn: () => attendanceApi.getRecords(filters),
    staleTime: 30 * 1000,
  });

  const correctionsQuery = useQuery({
    queryKey: ["attendance", "admin-corrections"],
    queryFn: () => attendanceApi.getCorrections(),
    staleTime: 30 * 1000,
  });

  const records = recordsFrom(recordsQuery.data);
  const corrections = correctionsFrom(correctionsQuery.data);

  const pendingCorrections = corrections.filter(
    (item) => item.status === "pending"
  );

  const refreshAll = async () => {
    await Promise.all([
      dashboardQuery.refetch(),
      recordsQuery.refetch(),
      correctionsQuery.refetch(),
    ]);
  };

  const invalidateAttendance = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["attendance", "admin-dashboard"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["attendance", "admin-records"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["attendance", "admin-corrections"],
      }),
    ]);
  };

  const saveMutation = useMutation({
    mutationFn: async (payload) => {
      if (editingRecord) {
        return attendanceApi.updateRecord(editingRecord.id, payload);
      }

      return attendanceApi.createRecord(payload);
    },
    onSuccess: async () => {
      await invalidateAttendance();
      setShowForm(false);
      setEditingRecord(null);
      setForm({ ...EMPTY_FORM, work_date: today() });
      setFeedback({
        type: "success",
        message: editingRecord
          ? "Attendance record updated successfully."
          : "Attendance record created successfully.",
      });
    },
    onError: (error) => {
      setFeedback({
        type: "error",
        message: error.message || "Unable to save attendance.",
      });
    },
  });

  const reviewMutation = useMutation({
    mutationFn: ({ id, decision }) =>
      attendanceApi.reviewCorrection(id, decision),
    onSuccess: async () => {
      await invalidateAttendance();
      setReviewingId(null);
      setReviewNote("");
      setFeedback({
        type: "success",
        message: "Correction request reviewed successfully.",
      });
    },
    onError: (error) => {
      setFeedback({
        type: "error",
        message: error.message || "Unable to review correction.",
      });
    },
  });

  const openCreateForm = () => {
    setEditingRecord(null);
    setForm({ ...EMPTY_FORM, work_date: today() });
    setShowForm(true);
    setFeedback(null);
  };

  const openEditForm = (record) => {
    setEditingRecord(record);
    setForm({
      employee_id: String(record.employee_id),
      work_date: record.work_date,
      check_in_at: toLocalInput(record.check_in_at),
      check_out_at: toLocalInput(record.check_out_at),
      status: record.status || "present",
      work_mode: record.work_mode || "office",
      remarks: record.remarks || "",
    });
    setShowForm(true);
    setFeedback(null);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingRecord(null);
    setForm({ ...EMPTY_FORM, work_date: today() });
  };

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setFeedback(null);

    if (!editingRecord && !form.employee_id) {
      setFeedback({
        type: "error",
        message: "Please enter an employee ID.",
      });
      return;
    }

    if (
      form.check_in_at &&
      form.check_out_at &&
      new Date(form.check_out_at) < new Date(form.check_in_at)
    ) {
      setFeedback({
        type: "error",
        message: "Check-out time must be after check-in time.",
      });
      return;
    }

    const payload = {
      ...(editingRecord
        ? {}
        : {
            employee_id: Number(form.employee_id),
            work_date: form.work_date,
          }),
      check_in_at: toIso(form.check_in_at),
      check_out_at: toIso(form.check_out_at),
      status: form.status,
      work_mode: form.work_mode,
      remarks: form.remarks.trim() || null,
    };

    saveMutation.mutate(payload);
  };

  const handleReview = (id, decision) => {
    reviewMutation.mutate({
      id,
      decision: {
        status: decision,
        review_note: reviewNote.trim() || null,
      },
    });
  };

  const exportCsv = () => {
    const columns = [
      "Employee ID",
      "Employee",
      "Date",
      "Check-in",
      "Check-out",
      "Hours",
      "Status",
      "Work mode",
      "Remarks",
    ];

    const rows = records.map((record) => [
      record.employee_id,
      employeeName(record),
      record.work_date,
      record.check_in_at || "",
      record.check_out_at || "",
      record.total_hours ?? 0,
      record.status,
      record.work_mode,
      record.remarks || "",
    ]);

    const escapeCsv = (value) =>
      `"${String(value ?? "").replaceAll('"', '""')}"`;

    const csv = [columns, ...rows]
      .map((row) => row.map(escapeCsv).join(","))
      .join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `attendance-${today()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const dashboard = dashboardQuery.data || {};

  return (
    <main className="attendance-page">
      <PageHead
        title="Attendance Management"
        crumb="Attendance"
        onHome={() => navigate("/")}
        actions={<DateLabel />}
      />

      {feedback && (
        <div
          className={`attendance-feedback ${feedback.type}`}
          role="status"
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <section className="attendance-metrics">
        <article className="attendance-metric">
          <span className="attendance-metric-icon blue">
            <Users size={20} />
          </span>
          <div>
            <small>Total employees</small>
            <strong>
              {dashboard.total_employees ?? "—"}
            </strong>
            <span>Registered employees</span>
          </div>
        </article>

        <article className="attendance-metric">
          <span className="attendance-metric-icon green">
            <UserCheck size={20} />
          </span>
          <div>
            <small>Present today</small>
            <strong>{dashboard.present ?? "—"}</strong>
            <span>Employees marked present</span>
          </div>
        </article>

        <article className="attendance-metric">
          <span className="attendance-metric-icon orange">
            <Clock3 size={20} />
          </span>
          <div>
            <small>Late today</small>
            <strong>{dashboard.late ?? "—"}</strong>
            <span>Late attendance records</span>
          </div>
        </article>

        <article className="attendance-metric">
          <span className="attendance-metric-icon red">
            <CalendarDays size={20} />
          </span>
          <div>
            <small>Absent today</small>
            <strong>{dashboard.absent ?? "—"}</strong>
            <span>Employees marked absent</span>
          </div>
        </article>
      </section>

      <section className="attendance-overview card">
        <div className="attendance-overview-heading">
          <div>
            <h2>Today's overview</h2>
            <p>
              {dashboard.date
                ? formatDate(dashboard.date)
                : "Live attendance summary"}
            </p>
          </div>

          <button
            type="button"
            className="btn"
            onClick={refreshAll}
            disabled={
              dashboardQuery.isFetching ||
              recordsQuery.isFetching ||
              correctionsQuery.isFetching
            }
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>

        <div className="attendance-overview-grid">
          <div>
            <span>On leave</span>
            <strong>{dashboard.on_leave ?? "—"}</strong>
          </div>
          <div>
            <span>Not checked in</span>
            <strong>{dashboard.not_checked_in ?? "—"}</strong>
          </div>
          <div>
            <span>Average working time</span>
            <strong>
              {dashboard.average_minutes != null
                ? formatHours(Math.round(dashboard.average_minutes))
                : "—"}
            </strong>
          </div>
        </div>
      </section>

      <section className="attendance-workspace card">
        <div className="attendance-tabs">
          <button
            type="button"
            className={activeTab === "records" ? "active" : ""}
            onClick={() => setActiveTab("records")}
          >
            Attendance records
          </button>

          <button
            type="button"
            className={activeTab === "corrections" ? "active" : ""}
            onClick={() => setActiveTab("corrections")}
          >
            Correction requests
            {pendingCorrections.length > 0 && (
              <span className="attendance-tab-count">
                {pendingCorrections.length}
              </span>
            )}
          </button>
        </div>

        {activeTab === "records" ? (
          <>
            <div className="attendance-toolbar">
              <div className="attendance-search">
                <Search size={16} />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search employee..."
                  aria-label="Search attendance records"
                />
              </div>

              <input
                type="date"
                value={fromDate}
                onChange={(event) => setFromDate(event.target.value)}
                aria-label="From date"
              />

              <input
                type="date"
                value={toDate}
                onChange={(event) => setToDate(event.target.value)}
                aria-label="To date"
              />

              <select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                aria-label="Filter by status"
              >
                <option value="">All statuses</option>
                <option value="present">Present</option>
                <option value="late">Late</option>
                <option value="absent">Absent</option>
                <option value="half_day">Half day</option>
                <option value="on_leave">On leave</option>
              </select>

              <select
                value={workMode}
                onChange={(event) => setWorkMode(event.target.value)}
                aria-label="Filter by work mode"
              >
                <option value="">All work modes</option>
                <option value="office">Office</option>
                <option value="remote">Remote</option>
              </select>

              <button
                type="button"
                className="btn"
                onClick={exportCsv}
                disabled={records.length === 0}
              >
                <Download size={15} />
                Export
              </button>

              <button
                type="button"
                className="btn-primary"
                onClick={openCreateForm}
              >
                <Plus size={16} />
                Add record
              </button>
            </div>

            {recordsQuery.isError && (
              <div className="attendance-empty error">
                {recordsQuery.error?.message ||
                  "Unable to load attendance records."}
              </div>
            )}

            <div className="attendance-table-wrap">
              <table className="attendance-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Date</th>
                    <th>Check-in</th>
                    <th>Check-out</th>
                    <th>Working hours</th>
                    <th>Work mode</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {recordsQuery.isLoading ? (
                    <tr>
                      <td colSpan="8" className="attendance-empty">
                        Loading attendance records...
                      </td>
                    </tr>
                  ) : records.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="attendance-empty">
                        No attendance records found.
                      </td>
                    </tr>
                  ) : (
                    records.map((record) => (
                      <tr key={record.id}>
                        <td>
                          <strong>{employeeName(record)}</strong>
                          <small>
                            {record.employee?.employee_code ||
                              `ID: ${record.employee_id}`}
                          </small>
                        </td>
                        <td>{formatDate(record.work_date)}</td>
                        <td>{formatTime(record.check_in_at)}</td>
                        <td>{formatTime(record.check_out_at)}</td>
                        <td>
                          {formatHours(record.total_minutes)}
                        </td>
                        <td>{titleCase(record.work_mode)}</td>
                        <td>
                          <StatusBadge status={record.status} />
                        </td>
                        <td>
                          <button
                            type="button"
                            className="attendance-edit-button"
                            onClick={() => openEditForm(record)}
                            title="Edit attendance"
                          >
                            <Pencil size={15} />
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="attendance-table-footer">
              Showing {records.length} record(s)
              {recordsQuery.data?.total != null &&
                ` of ${recordsQuery.data.total}`}
            </div>
          </>
        ) : (
          <div className="attendance-corrections">
            {correctionsQuery.isLoading ? (
              <div className="attendance-empty">
                Loading correction requests...
              </div>
            ) : correctionsQuery.isError ? (
              <div className="attendance-empty error">
                {correctionsQuery.error?.message ||
                  "Unable to load correction requests."}
              </div>
            ) : corrections.length === 0 ? (
              <div className="attendance-empty">
                No correction requests found.
              </div>
            ) : (
              corrections.map((item) => (
                <article
                  className="attendance-correction-card"
                  key={item.id}
                >
                  <div className="attendance-correction-top">
                    <div>
                      <strong>
                        Employee #{item.employee_id}
                      </strong>
                      <span>{formatDate(item.work_date)}</span>
                    </div>
                    <StatusBadge status={item.status} />
                  </div>

                  <p>{item.reason}</p>

                  <div className="attendance-correction-times">
                    <span>
                      Requested check-in:
                      <strong>
                        {formatTime(item.requested_check_in_at)}
                      </strong>
                    </span>
                    <span>
                      Requested check-out:
                      <strong>
                        {formatTime(item.requested_check_out_at)}
                      </strong>
                    </span>
                  </div>

                  {item.review_note && (
                    <p className="attendance-review-note">
                      Review note: {item.review_note}
                    </p>
                  )}

                  {item.status === "pending" && (
                    <div className="attendance-review-actions">
                      {reviewingId === item.id ? (
                        <>
                          <input
                            value={reviewNote}
                            onChange={(event) =>
                              setReviewNote(event.target.value)
                            }
                            maxLength={500}
                            placeholder="Optional review note"
                          />
                          <button
                            type="button"
                            className="btn-primary"
                            onClick={() =>
                              handleReview(item.id, "approved")
                            }
                            disabled={reviewMutation.isPending}
                          >
                            <Check size={15} />
                            Approve
                          </button>
                          <button
                            type="button"
                            className="btn"
                            onClick={() =>
                              handleReview(item.id, "rejected")
                            }
                            disabled={reviewMutation.isPending}
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            className="btn"
                            onClick={() => {
                              setReviewingId(null);
                              setReviewNote("");
                            }}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="btn"
                          onClick={() => {
                            setReviewingId(item.id);
                            setReviewNote("");
                          }}
                        >
                          Review request
                        </button>
                      )}
                    </div>
                  )}
                </article>
              ))
            )}
          </div>
        )}
      </section>

      {showForm && (
        <div className="attendance-modal-backdrop">
          <section
            className="attendance-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="attendance-form-title"
          >
            <div className="attendance-modal-heading">
              <div>
                <h2 id="attendance-form-title">
                  {editingRecord
                    ? "Edit attendance record"
                    : "Add attendance record"}
                </h2>
                <p>
                  {editingRecord
                    ? `Record #${editingRecord.id}`
                    : "Enter the employee's attendance details."}
                </p>
              </div>
              <button
                type="button"
                className="attendance-close-button"
                onClick={closeForm}
                aria-label="Close form"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="attendance-form-grid">
                {!editingRecord && (
                  <label>
                    Employee ID *
                    <input
                      type="number"
                      min="1"
                      required
                      value={form.employee_id}
                      onChange={(event) =>
                        updateField("employee_id", event.target.value)
                      }
                      placeholder="Enter employee ID"
                    />
                  </label>
                )}

                <label>
                  Attendance date *
                  <input
                    type="date"
                    required
                    value={form.work_date}
                    disabled={Boolean(editingRecord)}
                    onChange={(event) =>
                      updateField("work_date", event.target.value)
                    }
                  />
                </label>

                <label>
                  Check-in time
                  <input
                    type="datetime-local"
                    value={form.check_in_at}
                    onChange={(event) =>
                      updateField("check_in_at", event.target.value)
                    }
                  />
                </label>

                <label>
                  Check-out time
                  <input
                    type="datetime-local"
                    value={form.check_out_at}
                    onChange={(event) =>
                      updateField("check_out_at", event.target.value)
                    }
                  />
                </label>

                <label>
                  Status
                  <select
                    value={form.status}
                    onChange={(event) =>
                      updateField("status", event.target.value)
                    }
                  >
                    <option value="present">Present</option>
                    <option value="late">Late</option>
                    <option value="absent">Absent</option>
                    <option value="half_day">Half day</option>
                    <option value="on_leave">On leave</option>
                  </select>
                </label>

                <label>
                  Work mode
                  <select
                    value={form.work_mode}
                    onChange={(event) =>
                      updateField("work_mode", event.target.value)
                    }
                  >
                    <option value="office">Office</option>
                    <option value="remote">Remote</option>
                  </select>
                </label>

                <label className="attendance-form-full">
                  Remarks
                  <textarea
                    rows="3"
                    maxLength={500}
                    value={form.remarks}
                    onChange={(event) =>
                      updateField("remarks", event.target.value)
                    }
                    placeholder="Add an optional note..."
                  />
                </label>
              </div>

              {saveMutation.isError && (
                <div className="attendance-feedback error">
                  {saveMutation.error?.message ||
                    "Unable to save attendance."}
                </div>
              )}

              <div className="attendance-modal-actions">
                <button
                  type="button"
                  className="btn"
                  onClick={closeForm}
                  disabled={saveMutation.isPending}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={saveMutation.isPending}
                >
                  {saveMutation.isPending
                    ? "Saving..."
                    : editingRecord
                      ? "Save changes"
                      : "Create record"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
