
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays,
  RefreshCw,
  Send,
  Wallet,
} from "lucide-react";

import { useAuth } from "../../components/auth/AuthContext";
import { leaveApi } from "../../api/modules/leave.api";
import "./MyLeave.css";

const LEAVE_TYPES = [
  { value: "casual", label: "Casual Leave" },
  { value: "sick", label: "Sick Leave" },
  { value: "bereavement", label: "Bereavement Leave" },
];

function normalizeList(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.items)) return response.items;
  if (Array.isArray(response?.balances)) return response.balances;
  return [];
}

function calculateDays(fromDate, toDate) {
  if (!fromDate || !toDate) return 0;

  const start = new Date(`${fromDate}T00:00:00`);
  const end = new Date(`${toDate}T00:00:00`);

  return Math.floor((end - start) / 86400000) + 1;
}

function formatDate(value) {
  if (!value) return "—";

  return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatLeaveType(value) {
  return String(value || "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatStatus(value) {
  if (!value) return "Pending";

  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) =>
    letter.toUpperCase()
  );
}

function getStatusClass(status) {
  const value = String(status || "").toLowerCase();

  if (value === "approved") return "approved";
  if (value === "rejected") return "rejected";

  return "pending";
}

export default function MyLeave() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const employeeId = user?.employee_id;
  const currentYear = new Date().getFullYear();

  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [leaveType, setLeaveType] = useState("casual");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [reason, setReason] = useState("");

  const totalDays = useMemo(
    () => calculateDays(fromDate, toDate),
    [fromDate, toDate]
  );

  const balanceQuery = useQuery({
    queryKey: ["leaves", "balance", employeeId, selectedYear],
    queryFn: async () => {
      const response = await leaveApi.getMyBalance(selectedYear);
      return normalizeList(response);
    },
    enabled: Boolean(employeeId),
    staleTime: 60 * 1000,
  });

  const historyQuery = useQuery({
    queryKey: ["leaves", "my-history", employeeId, selectedYear],
    queryFn: async () => {
      const response = await leaveApi.getMyLeaves({
        year: selectedYear,
        sortBy: "from_date",
        sortOrder: "desc",
      });

      return normalizeList(response);
    },
    enabled: Boolean(employeeId),
    staleTime: 60 * 1000,
  });

  const balances = balanceQuery.data ?? [];
  const history = historyQuery.data ?? [];

  const invalidateLeaveData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["leaves", "balance", employeeId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["leaves", "my-history", employeeId],
      }),
    ]);
  };

  const applyMutation = useMutation({
    mutationFn: (payload) => leaveApi.applyLeave(payload),
    onSuccess: invalidateLeaveData,
  });

  const loading = balanceQuery.isLoading || historyQuery.isLoading;

  const handleApplyLeave = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!fromDate || !toDate) {
      setError("Please select both leave dates.");
      return;
    }

    if (toDate < fromDate) {
      setError("The end date cannot be before the start date.");
      return;
    }

    if (
      new Date(`${fromDate}T00:00:00`).getFullYear() !==
      new Date(`${toDate}T00:00:00`).getFullYear()
    ) {
      setError("A leave request must be within the same calendar year.");
      return;
    }

    if (totalDays > 3) {
      setError("You can apply for a maximum of 3 calendar days per request.");
      return;
    }

    if (reason.trim().length < 5) {
      setError("Please enter a reason of at least 5 characters.");
      return;
    }

    try {
      await applyMutation.mutateAsync({
        leave_type: leaveType,
        from_date: fromDate,
        to_date: toDate,
        reason: reason.trim(),
      });

      setSuccess("Your leave request has been submitted successfully.");
      setFromDate("");
      setToDate("");
      setReason("");
      setLeaveType("casual");
    } catch (err) {
      setError(err.message || "Unable to submit your leave request.");
    }
  };

  const handleRefresh = async () => {
    setError("");
    setSuccess("");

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
      <main className="my-leave">
        <div className="ml-message">
          My Leave is available for accounts linked to an employee profile.
        </div>
      </main>
    );
  }

  return (
    <main className="my-leave">
      <header className="ml-page-head">
        <div>
          <h1>My Leave</h1>
          <p>
            <span>Home</span> / Attendance / My Leave
          </p>
        </div>

        <div className="ml-current-date">
          <CalendarDays size={17} />
          {new Date().toLocaleDateString("en-IN", {
            weekday: "long",
            day: "2-digit",
            month: "short",
            year: "numeric",
          })}
        </div>
      </header>

      {error && <div className="ml-alert error">{error}</div>}
      {success && <div className="ml-alert success">{success}</div>}

      {balanceQuery.isError && (
        <div className="ml-alert error">
          {balanceQuery.error?.message || "Unable to load leave balances."}
        </div>
      )}

      {historyQuery.isError && (
        <div className="ml-alert error">
          {historyQuery.error?.message || "Unable to load leave history."}
        </div>
      )}

      <section className="ml-section">
        <div className="ml-section-heading">
          <div>
            <h2>Leave Balance</h2>
            <p>Your available leave allocation for {selectedYear}.</p>
          </div>

          <button
            type="button"
            className="ml-refresh-button"
            onClick={handleRefresh}
            disabled={balanceQuery.isFetching || historyQuery.isFetching}
            title="Refresh leave information"
          >
            <RefreshCw size={17} />
          </button>
        </div>

        <div className="ml-balance-grid">
          {LEAVE_TYPES.map((type) => {
            const balance = balances.find(
              (item) => item.leave_type === type.value
            );

            return (
              <article className="ml-balance-card" key={type.value}>
                <div className="ml-balance-icon">
                  <Wallet size={20} />
                </div>

                <span>{type.label}</span>

                {loading ? (
                  <strong>...</strong>
                ) : (
                  <strong>{balance?.remaining ?? 0}</strong>
                )}

                <small>
                  {loading
                    ? "Loading balance"
                    : `${balance?.used ?? 0} used out of ${
                        balance?.allowance ?? 0
                      } days`}
                </small>
              </article>
            );
          })}
        </div>
      </section>

      <section className="ml-card ml-apply-card">
        <div className="ml-section-heading">
          <div>
            <h2>Apply for Leave</h2>
            <p>Submit a new leave request for approval.</p>
          </div>
        </div>

        <form className="ml-form" onSubmit={handleApplyLeave}>
          <label>
            Leave Type
            <select
              value={leaveType}
              onChange={(event) => setLeaveType(event.target.value)}
              disabled={applyMutation.isPending}
              required
            >
              {LEAVE_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </label>

          <div className="ml-date-grid">
            <label>
              From Date
              <input
                type="date"
                value={fromDate}
                onChange={(event) => setFromDate(event.target.value)}
                disabled={applyMutation.isPending}
                required
              />
            </label>

            <label>
              To Date
              <input
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(event) => setToDate(event.target.value)}
                disabled={applyMutation.isPending}
                required
              />
            </label>
          </div>

          {totalDays > 0 && (
            <div className={`ml-day-count ${totalDays > 3 ? "invalid" : ""}`}>
              Total leave days: <strong>{totalDays}</strong>
              {totalDays > 3 && " — Maximum 3 days allowed."}
            </div>
          )}

          <label>
            Reason
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={500}
              minLength={5}
              rows={4}
              placeholder="Explain why you need leave..."
              disabled={applyMutation.isPending}
              required
            />
            <small>{reason.length}/500 characters</small>
          </label>

          <button
            type="submit"
            className="ml-primary-button"
            disabled={applyMutation.isPending}
          >
            <Send size={17} />
            {applyMutation.isPending ? "Submitting..." : "Submit Leave Request"}
          </button>
        </form>
      </section>

      <section className="ml-card ml-history-card">
        <div className="ml-history-heading">
          <div>
            <h2>Leave History</h2>
            <p>View the status of your previous leave requests.</p>
          </div>

          <select
            value={selectedYear}
            onChange={(event) => setSelectedYear(Number(event.target.value))}
            aria-label="Filter leave history by year"
          >
            {[currentYear - 1, currentYear, currentYear + 1].map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </div>

        <div className="ml-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Leave Type</th>
                <th>From</th>
                <th>To</th>
                <th>Days</th>
                <th>Reason</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" className="ml-empty">
                    Loading leave history...
                  </td>
                </tr>
              ) : history.length === 0 ? (
                <tr>
                  <td colSpan="6" className="ml-empty">
                    No leave requests found for {selectedYear}.
                  </td>
                </tr>
              ) : (
                history.map((leave) => (
                  <tr key={leave.id}>
                    <td>{formatLeaveType(leave.leave_type)}</td>
                    <td>{formatDate(leave.from_date)}</td>
                    <td>{formatDate(leave.to_date)}</td>
                    <td>{leave.total_days}</td>
                    <td className="ml-reason">{leave.reason}</td>
                    <td>
                      <span
                        className={`ml-status ${getStatusClass(leave.status)}`}
                      >
                        {formatStatus(leave.status)}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
