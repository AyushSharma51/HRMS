
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays,
  Clock3,
  LogIn,
  LogOut,
  Pencil,
  RefreshCw,
} from "lucide-react";

import { useAuth } from "../../components/auth/AuthContext";
import { attendanceApi } from "../../api/modules/attendance.api";
import "./MyAttendance.css";

function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getPeriodRange(period, currentDate) {
  const date = new Date(currentDate);
  let from;
  let to;

  if (period === "Week") {
    const day = date.getDay();
    const diff = day === 0 ? -6 : 1 - day;

    from = new Date(date);
    from.setDate(date.getDate() + diff);

    to = new Date(from);
    to.setDate(from.getDate() + 6);
  } else if (period === "Month") {
    from = new Date(date.getFullYear(), date.getMonth(), 1);
    to = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  } else {
    from = new Date(date.getFullYear(), 0, 1);
    to = new Date(date.getFullYear(), 11, 31);
  }

  return {
    from: localDateString(from),
    to: localDateString(to),
  };
}

function formatTime(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatHours(minutes) {
  if (minutes == null || Number.isNaN(Number(minutes))) return "—";

  const hours = Math.floor(Number(minutes) / 60);
  const remainingMinutes = Math.round(Number(minutes) % 60);

  return `${hours}h ${remainingMinutes}m`;
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString([], {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function statusLabel(status) {
  if (!status) return "—";

  return String(status)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function normalizeRecords(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.items)) return response.items;
  return [];
}

export default function MyAttendance() {
  const { user } = useAuth();
  const employeeId = user?.employee_id;

  const queryClient = useQueryClient();

  const [period, setPeriod] = useState("Week");
  const [workMode, setWorkMode] = useState("office");
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showCheckoutConfirmation, setShowCheckoutConfirmation] =
    useState(false);

  const [correctionDate, setCorrectionDate] = useState("");
  const [correctionCheckIn, setCorrectionCheckIn] = useState("");
  const [correctionCheckOut, setCorrectionCheckOut] = useState("");
  const [correctionReason, setCorrectionReason] = useState("");

  const today = localDateString(new Date());

  const range = useMemo(
    () => getPeriodRange(period, new Date(`${today}T00:00:00`)),
    [period, today]
  );

  const currentDate = new Date();
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth() + 1;

  const historyQuery = useQuery({
    queryKey: [
      "attendance",
      "history",
      employeeId,
      range.from,
      range.to,
    ],
    queryFn: async () => {
      const response = await attendanceApi.getMyRecords(
        range.from,
        range.to
      );

      return normalizeRecords(response);
    },
    enabled: Boolean(employeeId),
    staleTime: 60 * 1000,
  });

  const summaryQuery = useQuery({
    queryKey: [
      "attendance",
      "summary",
      employeeId,
      currentYear,
      currentMonth,
    ],
    queryFn: () =>
      attendanceApi.getMySummary(currentMonth, currentYear),
    enabled: Boolean(employeeId),
    staleTime: 2 * 60 * 1000,
  });

  const history = historyQuery.data ?? [];

  const todayRecord =
    history.find((record) => record.work_date === today) ?? null;

  const summary = summaryQuery.data ?? null;
  const loading = historyQuery.isLoading;

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const activeMinutes = useMemo(() => {
    if (!todayRecord?.check_in_at || todayRecord?.check_out_at) {
      return null;
    }

    const checkIn = new Date(todayRecord.check_in_at).getTime();

    if (Number.isNaN(checkIn)) return null;

    return Math.max(0, Math.floor((now - checkIn) / 60000));
  }, [todayRecord, now]);

  // Refresh data without making a successful attendance action fail.
  
const invalidateAttendance = () => {
  // Refresh attendance history.
  void queryClient.invalidateQueries({
    queryKey: ["attendance", "history", employeeId],
  });

  // Refresh monthly attendance summary.
  void queryClient.invalidateQueries({
    queryKey: ["attendance", "summary", employeeId],
  });

  // Refresh today's attendance on the Home dashboard.
  void queryClient.invalidateQueries({
    queryKey: ["attendance", "dashboard-today", employeeId],
  });
};


  // Update the currently displayed history immediately.
  const updateAttendanceCache = (type, response) => {
    const nowIso = new Date().toISOString();

    const returnedRecord =
      response?.record ??
      response?.item ??
      response?.data ??
      response ??
      {};

    queryClient.setQueriesData(
      {
        queryKey: ["attendance", "history", employeeId],
      },
      (oldRecords) => {
        if (!Array.isArray(oldRecords)) return oldRecords;

        const existing = oldRecords.find(
          (record) => record.work_date === today
        );

        if (type === "check-in") {
          const updatedRecord = {
            ...(existing || {}),
            ...(typeof returnedRecord === "object"
              ? returnedRecord
              : {}),
            work_date: today,
            check_in_at:
              returnedRecord?.check_in_at ||
              existing?.check_in_at ||
              nowIso,
            check_out_at: null,
            status:
              returnedRecord?.status ||
              existing?.status ||
              "present",
          };

          if (existing) {
            return oldRecords.map((record) =>
              record.work_date === today ? updatedRecord : record
            );
          }

          return [...oldRecords, updatedRecord];
        }

        const checkInTime =
          existing?.check_in_at || returnedRecord?.check_in_at;

        const calculatedMinutes = checkInTime
          ? Math.max(
              0,
              Math.floor(
                (new Date(nowIso).getTime() -
                  new Date(checkInTime).getTime()) /
                  60000
              )
            )
          : existing?.total_minutes;

        const updatedRecord = {
          ...(existing || {}),
          ...(typeof returnedRecord === "object"
            ? returnedRecord
            : {}),
          work_date: today,
          check_in_at: checkInTime,
          check_out_at:
            returnedRecord?.check_out_at || nowIso,
          total_minutes:
            returnedRecord?.total_minutes ?? calculatedMinutes,
          status:
            returnedRecord?.status ||
            existing?.status ||
            "present",
        };

        if (existing) {
          return oldRecords.map((record) =>
            record.work_date === today ? updatedRecord : record
          );
        }

        return [...oldRecords, updatedRecord];
      }
    );

    invalidateAttendance();
  };

  const checkInMutation = useMutation({
    mutationFn: () => attendanceApi.checkIn(workMode),
    onSuccess: (response) => {
      updateAttendanceCache("check-in", response);
    },
  });

  const checkOutMutation = useMutation({
    mutationFn: () => attendanceApi.checkOut(),
    onSuccess: (response) => {
      updateAttendanceCache("check-out", response);
    },
  });

  const correctionMutation = useMutation({
    mutationFn: (data) => attendanceApi.requestCorrection(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["attendance", "corrections", employeeId],
      });
    },
  });

  const actionLoading =
    checkInMutation.isPending ||
    checkOutMutation.isPending ||
    correctionMutation.isPending;

  const isCheckedIn = Boolean(
    todayRecord?.check_in_at && !todayRecord?.check_out_at
  );

  const isCheckedOut = Boolean(todayRecord?.check_out_at);

  const handleCheckIn = async () => {
    setError("");
    setSuccess("");

    try {
      await checkInMutation.mutateAsync();
      setSuccess("You have successfully checked in.");
    } catch (err) {
      setError(err.message || "Unable to check in.");
    }
  };

  const handleCheckOut = async () => {
    setError("");
    setSuccess("");

    try {
      await checkOutMutation.mutateAsync();
      setSuccess("You have successfully checked out.");
      setShowCheckoutConfirmation(false);
    } catch (err) {
      setError(err.message || "Unable to check out.");
    }
  };

  const handleRefresh = async () => {
    setError("");

    try {
      await Promise.all([
        historyQuery.refetch(),
        summaryQuery.refetch(),
      ]);
    } catch (err) {
      setError(err.message || "Unable to refresh attendance.");
    }
  };

  const handleCorrectionSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!correctionDate || !correctionReason.trim()) {
      setError("Please provide a date and reason for your request.");
      return;
    }

    try {
      await correctionMutation.mutateAsync({
        work_date: correctionDate,
        requested_check_in_at: correctionCheckIn
          ? new Date(correctionCheckIn).toISOString()
          : null,
        requested_check_out_at: correctionCheckOut
          ? new Date(correctionCheckOut).toISOString()
          : null,
        reason: correctionReason.trim(),
      });

      setSuccess("Your attendance correction request has been submitted.");
      setCorrectionDate("");
      setCorrectionCheckIn("");
      setCorrectionCheckOut("");
      setCorrectionReason("");
    } catch (err) {
      setError(
        err.message || "Unable to submit correction request."
      );
    }
  };

  if (!employeeId) {
    return (
      <div className="my-attendance-page">
        <p>Your account is not linked to an employee record.</p>
      </div>
    );
  }

  return (
    <div className="my-attendance-page">
      <div className="ma-page-header">
        <div>
          <h1>My Attendance</h1>
          <p>Track your daily attendance and working hours.</p>
        </div>

        <button
          type="button"
          className="ma-refresh-btn"
          onClick={handleRefresh}
          disabled={historyQuery.isFetching || summaryQuery.isFetching}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="ma-alert ma-alert-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="ma-alert ma-alert-success" role="status">
          {success}
        </div>
      )}

      <section className="ma-today-card">
        <div className="ma-today-header">
          <div>
            <span className="ma-section-label">Today's attendance</span>
            <h2>{formatDate(today)}</h2>
          </div>

          <span
            className={`ma-status ${
              isCheckedOut
                ? "ma-status-complete"
                : isCheckedIn
                  ? "ma-status-active"
                  : "ma-status-pending"
            }`}
          >
            {isCheckedOut
              ? "Completed"
              : isCheckedIn
                ? "Checked In"
                : "Not Checked In"}
          </span>
        </div>

        <div className="ma-today-details">
          <div className="ma-detail-item">
            <LogIn size={18} />
            <div>
              <span>Check In</span>
              <strong>{formatTime(todayRecord?.check_in_at)}</strong>
            </div>
          </div>

          <div className="ma-detail-item">
            <LogOut size={18} />
            <div>
              <span>Check Out</span>
              <strong>{formatTime(todayRecord?.check_out_at)}</strong>
            </div>
          </div>

          <div className="ma-detail-item">
            <Clock3 size={18} />
            <div>
              <span>Working Hours</span>
              <strong>
                {isCheckedIn
                  ? formatHours(activeMinutes)
                  : formatHours(todayRecord?.total_minutes)}
              </strong>
            </div>
          </div>
        </div>

        {!todayRecord && !loading && (
          <div className="ma-work-mode">
            <label htmlFor="ma-work-mode">Work Mode</label>
            <select
              id="ma-work-mode"
              value={workMode}
              onChange={(event) => setWorkMode(event.target.value)}
            >
              <option value="office">Office</option>
              <option value="remote">Remote</option>
              <option value="hybrid">Hybrid</option>
            </select>
          </div>
        )}

        <div className="ma-action-row">
          {!todayRecord && (
            <button
              type="button"
              className="ma-primary-btn"
              onClick={handleCheckIn}
              disabled={actionLoading || loading}
            >
              <LogIn size={17} />
              {checkInMutation.isPending
                ? "Checking In..."
                : "Check In"}
            </button>
          )}

          {isCheckedIn && (
            <button
              type="button"
              className="ma-primary-btn ma-checkout-btn"
              onClick={() => setShowCheckoutConfirmation(true)}
              disabled={actionLoading}
            >
              <LogOut size={17} />
              Check Out
            </button>
          )}

          {isCheckedOut && (
            <span className="ma-completed-message">
              <Clock3 size={17} />
              Your attendance for today is complete.
            </span>
          )}

          {loading && (
            <span className="ma-loading-text">
              Loading today's attendance...
            </span>
          )}
        </div>
      </section>

      <section className="ma-history-section">
        <div className="ma-section-header">
          <div>
            <h2>Attendance History</h2>
            <p>Review your recorded attendance.</p>
          </div>

          <div className="ma-period-filter">
            {["Week", "Month", "Year"].map((item) => (
              <button
                type="button"
                key={item}
                className={period === item ? "active" : ""}
                onClick={() => setPeriod(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="ma-table-wrapper">
          <table className="ma-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Check In</th>
                <th>Check Out</th>
                <th>Working Hours</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5" className="ma-empty">
                    Loading attendance...
                  </td>
                </tr>
              ) : history.length === 0 ? (
                <tr>
                  <td colSpan="5" className="ma-empty">
                    No attendance records found for this period.
                  </td>
                </tr>
              ) : (
                history.map((record, index) => (
                  <tr key={record.id ?? record.work_date ?? index}>
                    <td>{formatDate(record.work_date)}</td>
                    <td>{formatTime(record.check_in_at)}</td>
                    <td>{formatTime(record.check_out_at)}</td>
                    <td>{formatHours(record.total_minutes)}</td>
                    <td>
                      <span className="ma-table-status">
                        {statusLabel(record.status)}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="ma-summary-section">
        <div className="ma-section-header">
          <div>
            <h2>Monthly Summary</h2>
            <p>Your attendance overview for this month.</p>
          </div>
        </div>

        <div className="ma-summary-grid">
          <div className="ma-summary-card">
            <CalendarDays size={20} />
            <span>Present Days</span>
            <strong>
              {summary?.present_days ?? summary?.present ?? "—"}
            </strong>
          </div>

          <div className="ma-summary-card">
            <Clock3 size={20} />
            <span>Total Working Hours</span>
            <strong>
              {summary?.total_working_hours ??
                (summary?.total_minutes != null
                  ? formatHours(summary.total_minutes)
                  : "—")}
            </strong>
          </div>

          <div className="ma-summary-card">
            <CalendarDays size={20} />
            <span>Absent Days</span>
            <strong>
              {summary?.absent_days ?? summary?.absent ?? "—"}
            </strong>
          </div>

          <div className="ma-summary-card">
            <Clock3 size={20} />
            <span>Late Days</span>
            <strong>{summary?.late_days ?? summary?.late ?? "—"}</strong>
          </div>
        </div>
      </section>

      <section className="ma-correction-section">
        <div className="ma-section-header">
          <div>
            <h2>Attendance Correction</h2>
            <p>Request a correction if your attendance record is incorrect.</p>
          </div>
        </div>

        <form
          className="ma-correction-form"
          onSubmit={handleCorrectionSubmit}
        >
          <div className="ma-form-grid">
            <div className="ma-form-field">
              <label htmlFor="ma-correction-date">Attendance Date</label>
              <input
                id="ma-correction-date"
                type="date"
                value={correctionDate}
                onChange={(event) =>
                  setCorrectionDate(event.target.value)
                }
                required
              />
            </div>

            <div className="ma-form-field">
              <label htmlFor="ma-correction-in">Requested Check In</label>
              <input
                id="ma-correction-in"
                type="datetime-local"
                value={correctionCheckIn}
                onChange={(event) =>
                  setCorrectionCheckIn(event.target.value)
                }
              />
            </div>

            <div className="ma-form-field">
              <label htmlFor="ma-correction-out">Requested Check Out</label>
              <input
                id="ma-correction-out"
                type="datetime-local"
                value={correctionCheckOut}
                onChange={(event) =>
                  setCorrectionCheckOut(event.target.value)
                }
              />
            </div>
          </div>

          <div className="ma-form-field">
            <label htmlFor="ma-correction-reason">Reason</label>
            <textarea
              id="ma-correction-reason"
              rows="3"
              value={correctionReason}
              onChange={(event) =>
                setCorrectionReason(event.target.value)
              }
              placeholder="Explain why this correction is needed..."
              required
            />
          </div>

          <button
            type="submit"
            className="ma-primary-btn"
            disabled={actionLoading}
          >
            <Pencil size={16} />
            {correctionMutation.isPending
              ? "Submitting..."
              : "Submit Correction"}
          </button>
        </form>
      </section>

      {showCheckoutConfirmation && (
        <div
          className="ma-confirm-backdrop"
          onClick={() => {
            if (!checkOutMutation.isPending) {
              setShowCheckoutConfirmation(false);
            }
          }}
        >
          <div
            className="ma-confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ma-confirm-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="ma-confirm-title">Confirm Check Out</h2>

            <p>Do you want to check out?</p>

            <div className="ma-confirm-actions">
              <button
                type="button"
                className="ma-cancel-btn"
                onClick={() => setShowCheckoutConfirmation(false)}
                disabled={checkOutMutation.isPending}
              >
                Cancel
              </button>

              <button
                type="button"
                className="ma-primary-btn ma-checkout-btn"
                onClick={handleCheckOut}
                disabled={checkOutMutation.isPending}
              >
                {checkOutMutation.isPending
                  ? "Checking Out..."
                  : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

