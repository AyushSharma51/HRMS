import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays,
  Clock3,
  RefreshCw,
  Send,
  Wallet,
} from "lucide-react";

import { useAuth } from "../../components/auth/AuthContext";
import { attendanceApi } from "../../api/modules/attendance.api";
import "./MyLeave.css";

const LEAVE_TYPES = [
  { value: "casual", label: "Casual Leave" },
  { value: "sick", label: "Sick Leave" },
  { value: "bereavement", label: "Bereavement Leave" },
];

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

function formatLeaveType(value) {
  return (
    LEAVE_TYPES.find((type) => type.value === value)?.label ||
    value ||
    "—"
  );
}

function formatStatus(value) {
  if (!value) return "—";

  return value.charAt(0).toUpperCase() + value.slice(1);
}

function calculateDays(fromDate, toDate) {
  if (!fromDate || !toDate) return 0;

  const start = new Date(`${fromDate}T00:00:00`);
  const end = new Date(`${toDate}T00:00:00`);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return 0;
  }

  return Math.floor((end - start) / 86400000) + 1;
}

function getCurrentYear() {
  return new Date().getFullYear();
}

export default function MyLeave() {
  const { user } = useAuth();
  const employeeId = user?.employee_id;
  const queryClient = useQueryClient();

  const [leaveType, setLeaveType] = useState("casual");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [reason, setReason] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const year = getCurrentYear();

  const balanceQuery = useQuery({
    queryKey: ["leaves", "balance", employeeId, year],
    queryFn: () => attendanceApi.getLeaveBalance(year),
    enabled: Boolean(employeeId),
    staleTime: 60 * 1000,
  });

  const historyQuery = useQuery({
    queryKey: ["leaves", "my-history", employeeId, year],
    queryFn: () => attendanceApi.getMyLeaves({ year }),
    enabled: Boolean(employeeId),
    staleTime: 60 * 1000,
  });

  const balance = Array.isArray(balanceQuery.data)
    ? balanceQuery.data
    : [];

  const history = Array.isArray(historyQuery.data)
    ? historyQuery.data
    : [];

  const totalDays = calculateDays(fromDate, toDate);

  const applyMutation = useMutation({
    mutationFn: (data) => attendanceApi.applyForLeave(data),

    onSuccess: async () => {
      setSuccess("Your leave application has been submitted successfully.");
      setError("");

      setLeaveType("casual");
      setFromDate("");
      setToDate("");
      setReason("");

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["leaves", "balance", employeeId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["leaves", "my-history", employeeId],
        }),
      ]);
    },

    onError: (err) => {
      setError(err.message || "Unable to submit your leave application.");
      setSuccess("");
    },
  });

  const handleSubmit = (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!fromDate || !toDate) {
      setError("Please select both leave dates.");
      return;
    }

    if (toDate < fromDate) {
      setError("End date cannot be earlier than start date.");
      return;
    }

    if (fromDate.slice(0, 4) !== toDate.slice(0, 4)) {
      setError("A leave application cannot span two calendar years.");
      return;
    }

    if (totalDays > 3) {
      setError("A leave application can cover a maximum of 3 days.");
      return;
    }

    if (reason.trim().length < 5) {
      setError("Please enter a reason with at least 5 characters.");
      return;
    }

    applyMutation.mutate({
      leave_type: leaveType,
      from_date: fromDate,
      to_date: toDate,
      reason: reason.trim(),
    });
  };

  const handleRefresh = async () => {
    setError("");

    try {
      await Promise.all([
        balanceQuery.refetch(),
        historyQuery.refetch(),
      ]);
    } catch (err) {
      setError(err.message || "Unable to refresh leave information.");
    }
  };

  if (!employeeId) {
    return (
      <div className="my-leave-page">
        <p>Your account is not linked to an employee record.</p>
      </div>
    );
  }

  return (
    <div className="my-leave-page">
      <div className="ml-page-header">
        <div>
          <h1>My Leave</h1>
          <p>Manage your leave applications and track your leave balance.</p>
        </div>

        <button
          type="button"
          className="ml-refresh-btn"
          onClick={handleRefresh}
          disabled={balanceQuery.isFetching || historyQuery.isFetching}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="ml-alert ml-alert-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="ml-alert ml-alert-success" role="status">
          {success}
        </div>
      )}

      <section className="ml-balance-section">
        <div className="ml-section-header">
          <div>
            <h2>Leave Balance</h2>
            <p>Your leave allowance for {year}.</p>
          </div>
        </div>

        {balanceQuery.isLoading ? (
          <div className="ml-loading">Loading leave balance...</div>
        ) : balanceQuery.isError ? (
          <div className="ml-empty">
            Unable to load leave balance.
          </div>
        ) : (
          <div className="ml-balance-grid">
            {balance.map((item) => (
              <div className="ml-balance-card" key={item.leave_type}>
                <div className="ml-balance-icon">
                  <Wallet size={20} />
                </div>

                <span className="ml-balance-type">
                  {formatLeaveType(item.leave_type)}
                </span>

                <strong>{item.remaining}</strong>
                <small>Days remaining</small>

                <div className="ml-balance-details">
                  <span>
                    Allowance: <b>{item.allowance}</b>
                  </span>
                  <span>
                    Used: <b>{item.used}</b>
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="ml-apply-section">
        <div className="ml-section-header">
          <div>
            <h2>Apply for Leave</h2>
            <p>Submit a new leave application for HR review.</p>
          </div>
        </div>

        <form className="ml-apply-form" onSubmit={handleSubmit}>
          <div className="ml-form-grid">
            <div className="ml-form-field">
              <label htmlFor="ml-leave-type">Leave Type</label>

              <select
                id="ml-leave-type"
                value={leaveType}
                onChange={(event) => setLeaveType(event.target.value)}
                required
              >
                {LEAVE_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="ml-form-field">
              <label htmlFor="ml-from-date">From Date</label>

              <input
                id="ml-from-date"
                type="date"
                value={fromDate}
                onChange={(event) => setFromDate(event.target.value)}
                required
              />
            </div>

            <div className="ml-form-field">
              <label htmlFor="ml-to-date">To Date</label>

              <input
                id="ml-to-date"
                type="date"
                value={toDate}
                onChange={(event) => setToDate(event.target.value)}
                min={fromDate || undefined}
                required
              />
            </div>
          </div>

          {totalDays > 0 && (
            <div className="ml-days-info">
              <CalendarDays size={16} />
              Requested duration: <strong>{totalDays} day(s)</strong>
            </div>
          )}

          <div className="ml-form-field">
            <label htmlFor="ml-reason">Reason for Leave</label>

            <textarea
              id="ml-reason"
              rows="4"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Explain why you need leave..."
              minLength={5}
              maxLength={500}
              required
            />

            <small>{reason.length}/500 characters</small>
          </div>

          <button
            type="submit"
            className="ml-primary-btn"
            disabled={applyMutation.isPending}
          >
            <Send size={16} />
            {applyMutation.isPending
              ? "Submitting..."
              : "Submit Leave Application"}
          </button>
        </form>
      </section>

      <section className="ml-history-section">
        <div className="ml-section-header">
          <div>
            <h2>Leave History</h2>
            <p>Track the status of your leave applications.</p>
          </div>
        </div>

        <div className="ml-table-wrapper">
          <table className="ml-table">
            <thead>
              <tr>
                <th>Leave Type</th>
                <th>From Date</th>
                <th>To Date</th>
                <th>Days</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Review Note</th>
              </tr>
            </thead>

            <tbody>
              {historyQuery.isLoading ? (
                <tr>
                  <td colSpan="7" className="ml-empty">
                    Loading leave history...
                  </td>
                </tr>
              ) : historyQuery.isError ? (
                <tr>
                  <td colSpan="7" className="ml-empty">
                    Unable to load leave history.
                  </td>
                </tr>
              ) : history.length === 0 ? (
                <tr>
                  <td colSpan="7" className="ml-empty">
                    You have not submitted any leave applications this year.
                  </td>
                </tr>
              ) : (
                history.map((item) => (
                  <tr key={item.id}>
                    <td>{formatLeaveType(item.leave_type)}</td>
                    <td>{formatDate(item.from_date)}</td>
                    <td>{formatDate(item.to_date)}</td>
                    <td>{item.total_days}</td>
                    <td className="ml-reason-cell">{item.reason}</td>
                    <td>
                      <span
                        className={`ml-status ml-status-${item.status}`}
                      >
                        {formatStatus(item.status)}
                      </span>
                    </td>
                    <td>{item.review_note || "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}