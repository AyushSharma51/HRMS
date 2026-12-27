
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

const PERIODS = ["Week", "Month", "Year"];

function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getPeriodRange(period, currentDate = new Date()) {
  const today = new Date(currentDate);
  const start = new Date(today);
  const end = new Date(today);

  if (period === "Week") {
    const day = (today.getDay() + 6) % 7;
    start.setDate(today.getDate() - day);
    end.setDate(start.getDate() + 6);
  } else if (period === "Month") {
    start.setDate(1);
    end.setMonth(today.getMonth() + 1, 0);
  } else {
    start.setMonth(0, 1);
    end.setMonth(11, 31);
  }

  return {
    from: localDateString(start),
    to: localDateString(end),
  };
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
  const remainingMinutes = minutes % 60;

  return `${hours}h ${remainingMinutes}m`;
}

function formatDate(value) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
  });
}

function statusLabel(status) {
  if (!status) return "Not checked in";

  return status.replaceAll("_", " ").replace(/\b\w/g, (letter) =>
    letter.toUpperCase()
  );
}

function normalizeRecords(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.items)) return response.items;
  return [];
}

export default function MyAttendance() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const employeeId = user?.employee_id;

  const [period, setPeriod] = useState("Week");
  const [workMode, setWorkMode] = useState("office");
  const [now, setNow] = useState(Date.now());

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showCorrection, setShowCorrection] = useState(false);
  const [correctionDate, setCorrectionDate] = useState("");
  const [correctionCheckIn, setCorrectionCheckIn] = useState("");
  const [correctionCheckOut, setCorrectionCheckOut] = useState("");
  const [correctionReason, setCorrectionReason] = useState("");

  const today = localDateString(new Date());
  const currentDate = new Date();

  const currentMonth = currentDate.getMonth() + 1;
  const currentYear = currentDate.getFullYear();

  const range = useMemo(
    () => getPeriodRange(period, new Date(`${today}T00:00:00`)),
    [period, today]
  );

  // Shared attendance history cache for the selected date range.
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

  // Monthly summary is cached independently from attendance history.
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

  // Every available period includes today's date.
  const todayRecord = history.find(
    (record) => record.work_date === today
  ) ?? null;

  const summary = summaryQuery.data ?? null;

  const loading = historyQuery.isLoading;

  // Refresh the live working-hours display.
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  const activeMinutes = useMemo(() => {
    if (!todayRecord?.check_in_at || todayRecord?.check_out_at) {
      return null;
    }

    return Math.max(
      0,
      Math.floor(
        (now - new Date(todayRecord.check_in_at).getTime()) / 60000
      )
    );
  }, [todayRecord, now]);

  // Refresh all attendance data for this employee after attendance changes.
  const invalidateAttendance = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["attendance", "history", employeeId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["attendance", "summary", employeeId],
      }),
    ]);
  };

  const checkInMutation = useMutation({
    mutationFn: () => attendanceApi.checkIn(workMode),
    onSuccess: invalidateAttendance,
  });

  const checkOutMutation = useMutation({
    mutationFn: () => attendanceApi.checkOut(),
    onSuccess: invalidateAttendance,
  });

  const correctionMutation = useMutation({
    mutationFn: (correctionData) =>
      attendanceApi.requestCorrection(correctionData),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["attendance", "corrections", employeeId],
      });
    },
  });

  const checkInMutationPending = checkInMutation.isPending;
  const checkOutMutationPending = checkOutMutation.isPending;
  const correctionMutationPending = correctionMutation.isPending;
  const actionLoading =
  checkInMutationPending ||
  checkOutMutationPending ||
  correctionMutationPending;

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

  const handleCorrection = async (event) => {
    event.preventDefault();

    if (!correctionCheckIn && !correctionCheckOut) {
      setError("Please enter a check-in or check-out time.");
      return;
    }

    setError("");
    setSuccess("");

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

      setSuccess("Your correction request has been submitted.");
      setShowCorrection(false);
      setCorrectionDate("");
      setCorrectionCheckIn("");
      setCorrectionCheckOut("");
      setCorrectionReason("");
    } catch (err) {
      setError(err.message || "Unable to submit correction request.");
    }
  };

  if (!employeeId) {
    return (
      <div className="my-attendance">
        <div className="ma-message">
          My Attendance is available for accounts linked to an employee
          profile.
        </div>
      </div>
    );
  }

  const isCheckedIn = Boolean(
    todayRecord?.check_in_at && !todayRecord?.check_out_at
  );

  const isCheckedOut = Boolean(todayRecord?.check_out_at);

  return (
    <main className="my-attendance">
      <header className="ma-page-head">
        <div>
          <h1>My Attendance</h1>
          <p>
            <span>Home</span> / Attendance / My Attendance
          </p>
        </div>

        <div className="ma-current-date">
          <CalendarDays size={17} />
          {new Date().toLocaleDateString("en-IN", {
            weekday: "long",
            day: "2-digit",
            month: "short",
            year: "numeric",
          })}
        </div>
      </header>

      {error && <div className="ma-alert error">{error}</div>}
      {success && <div className="ma-alert success">{success}</div>}

      {historyQuery.isError && (
        <div className="ma-alert error">
          {historyQuery.error?.message ||
            "Unable to load attendance records."}
        </div>
      )}

      <section className="ma-card ma-today">
        <div className="ma-card-heading">
          <h2>Today</h2>
          <span
            className={`ma-status ${
              isCheckedOut
                ? "completed"
                : isCheckedIn
                  ? "active"
                  : "neutral"
            }`}
          >
            {loading ? "Loading" : statusLabel(todayRecord?.status)}
          </span>
        </div>

        <div className="ma-time-row">
          <span>Check-in</span>
          <strong>{formatTime(todayRecord?.check_in_at)}</strong>
        </div>

        <div className="ma-time-row">
          <span>Check-out</span>
          <strong>
            {todayRecord?.check_out_at
              ? formatTime(todayRecord.check_out_at)
              : isCheckedIn
                ? "In progress"
                : "—"}
          </strong>
        </div>

        <div className="ma-time-row">
          <span>Working hours</span>
          <strong>
            {isCheckedIn
              ? formatHours(activeMinutes)
              : todayRecord?.total_minutes != null
                ? formatHours(todayRecord.total_minutes)
                : "—"}
          </strong>
        </div>

        {!todayRecord && !loading && (
          <div className="ma-checkin-controls">
            <label htmlFor="ma-work-mode">Work mode</label>
            <select
              id="ma-work-mode"
              value={workMode}
              onChange={(event) => setWorkMode(event.target.value)}
              disabled={actionLoading}
            >
              <option value="office">Office</option>
              <option value="remote">Remote</option>
            </select>
          </div>
        )}

        <div className="ma-action-row">
          {!todayRecord && (
            <button
              type="button"
              className="ma-primary-button"
              onClick={handleCheckIn}
              disabled={loading || actionLoading}
            >
              <LogIn size={17} />
              {actionLoading ? "Please wait..." : "Check in"}
            </button>
          )}

          {isCheckedIn && (
            <button
              type="button"
              className="ma-primary-button"
              onClick={handleCheckOut}
              disabled={actionLoading}
            >
              <LogOut size={17} />
              {actionLoading ? "Please wait..." : "Check out"}
            </button>
          )}

          {isCheckedOut && (
            <span className="ma-completed-message">
              <Clock3 size={17} />
              Today's attendance is complete.
            </span>
          )}

          <button
            type="button"
            className="ma-refresh-button"
            onClick={handleRefresh}
            disabled={historyQuery.isFetching || actionLoading}
            title="Refresh attendance"
          >
            <RefreshCw size={17} />
          </button>
        </div>
      </section>

      <section className="ma-card ma-history">
        <div className="ma-history-heading">
          <h2>{`This ${period.toLowerCase()}`}</h2>

          <div className="ma-period-switch">
            {PERIODS.map((item) => (
              <button
                type="button"
                key={item}
                className={period === item ? "selected" : ""}
                aria-pressed={period === item}
                onClick={() => setPeriod(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="ma-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Day</th>
                <th>Check-in</th>
                <th>Check-out</th>
                <th>Hours</th>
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
                history.map((record) => (
                  <tr key={record.id}>
                    <td>{formatDate(record.work_date)}</td>
                    <td>{formatTime(record.check_in_at)}</td>
                    <td>
                      {record.check_out_at
                        ? formatTime(record.check_out_at)
                        : record.check_in_at
                          ? "In progress"
                          : "—"}
                    </td>
                    <td>
                      {!record.check_out_at && record.work_date === today
                        ? formatHours(activeMinutes)
                        : formatHours(record.total_minutes)}
                    </td>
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

      {summary && (
        <section className="ma-summary">
          <div className="ma-summary-item">
            <span>Present days</span>
            <strong>{summary.present_days}</strong>
          </div>
          <div className="ma-summary-item">
            <span>Late days</span>
            <strong>{summary.late_days}</strong>
          </div>
          <div className="ma-summary-item">
            <span>Attendance rate</span>
            <strong>{summary.attendance_percent}%</strong>
          </div>
          <div className="ma-summary-item">
            <span>Total hours this month</span>
            <strong>{formatHours(summary.total_minutes)}</strong>
          </div>
        </section>
      )}

      {summaryQuery.isError && (
        <div className="ma-alert error">
          Unable to load the monthly attendance summary.
        </div>
      )}

      <button
        type="button"
        className="ma-correction-button"
        onClick={() => setShowCorrection((value) => !value)}
      >
        <Pencil size={17} />
        {showCorrection ? "Close correction form" : "Request correction"}
      </button>

      {showCorrection && (
        <section className="ma-card ma-correction">
          <h2>Request attendance correction</h2>

          <form onSubmit={handleCorrection}>
            <label>
              Attendance date
              <input
                type="date"
                value={correctionDate}
                onChange={(event) => setCorrectionDate(event.target.value)}
                required
                max={today}
              />
            </label>

            <label>
              Requested check-in
              <input
                type="datetime-local"
                value={correctionCheckIn}
                onChange={(event) =>
                  setCorrectionCheckIn(event.target.value)
                }
              />
            </label>

            <label>
              Requested check-out
              <input
                type="datetime-local"
                value={correctionCheckOut}
                onChange={(event) =>
                  setCorrectionCheckOut(event.target.value)
                }
              />
            </label>

            <label>
              Reason
              <textarea
                value={correctionReason}
                onChange={(event) => setCorrectionReason(event.target.value)}
                maxLength={500}
                required
                placeholder="Explain why this correction is needed..."
              />
            </label>

            <button
              type="submit"
              className="ma-primary-button"
              disabled={actionLoading}
            >
              {actionLoading ? "Submitting..." : "Submit request"}
            </button>
          </form>
        </section>
      )}
    </main>
  );
}
