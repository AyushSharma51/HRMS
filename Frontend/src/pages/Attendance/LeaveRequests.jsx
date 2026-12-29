
import { useCallback, useEffect, useRef, useState } from "react";
import { leaveApi } from "../../api/modules/leave.api";
import "./LeaveRequests.css";

const PAGE_SIZE = 10;

const formatDate = (value) => {
  if (!value) return "—";

  return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatDateTime = (value) => {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const getEmployeeName = (employee, employeeId) => {
  if (!employee) return `Employee #${employeeId}`;

  return (
    `${employee.first_name || ""} ${employee.last_name || ""}`.trim() ||
    `Employee #${employeeId}`
  );
};

export default function LeaveRequests() {
  const fetchRequestId = useRef(0);

  const [leaves, setLeaves] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [statusFilter, setStatusFilter] = useState("pending");
  const [leaveTypeFilter, setLeaveTypeFilter] = useState("");
  const [yearFilter, setYearFilter] = useState(
    String(new Date().getFullYear()),
  );
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedLeave, setSelectedLeave] = useState(null);
  const [decision, setDecision] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState("");

  // Fetch leave requests with protection against outdated responses.
  const fetchLeaves = useCallback(async () => {
    const requestId = ++fetchRequestId.current;

    setLoading(true);
    setError("");

    try {
      const response = await leaveApi.getAllLeaves({
        status: statusFilter || undefined,
        leaveType: leaveTypeFilter || undefined,
        year: yearFilter ? Number(yearFilter) : undefined,
        page,
        pageSize: PAGE_SIZE,
        sortBy: "created_at",
        sortOrder: "desc",
      });

      // Ignore the response if a newer request has started.
      if (requestId !== fetchRequestId.current) return;

      // Supports both a direct response and an Axios-style response.
      const data = response?.data ?? response;

      setLeaves(data?.items ?? []);
      setTotal(data?.total ?? 0);
      setTotalPages(data?.total_pages ?? 0);
    } catch (err) {
      // Ignore errors from outdated requests.
      if (requestId !== fetchRequestId.current) return;

      setError(
        err?.response?.data?.detail ||
          err?.message ||
          "Unable to load leave requests.",
      );

      setLeaves([]);
      setTotal(0);
      setTotalPages(0);
    } finally {
      if (requestId === fetchRequestId.current) {
        setLoading(false);
      }
    }
  }, [statusFilter, leaveTypeFilter, yearFilter, page]);

  // Fetch whenever filters or page number change.
  useEffect(() => {
    fetchLeaves();

    return () => {
      // Invalidate an in-flight request when filters change
      // or the component unmounts.
      fetchRequestId.current += 1;
    };
  }, [fetchLeaves]);

  const handleFilterChange = (setter) => (event) => {
    setter(event.target.value);
    setPage(1);
  };

  const openReview = (leave, action) => {
    setSelectedLeave(leave);
    setDecision(action);
    setReviewNote("");
    setReviewError("");
  };

  const closeReview = () => {
    if (reviewLoading) return;

    setSelectedLeave(null);
    setDecision("");
    setReviewNote("");
    setReviewError("");
  };

  const submitReview = async (event) => {
    event.preventDefault();

    if (!selectedLeave || !decision) return;

    setReviewLoading(true);
    setReviewError("");

    try {
      await leaveApi.reviewLeave(selectedLeave.id, {
        status: decision,
        review_note: reviewNote.trim() || null,
      });

      setSelectedLeave(null);
      setDecision("");
      setReviewNote("");
      setReviewError("");

      await fetchLeaves();
    } catch (err) {
      setReviewError(
        err?.response?.data?.detail ||
          err?.message ||
          "Unable to review this leave request.",
      );
    } finally {
      setReviewLoading(false);
    }
  };

  return (
    <main className="page leave-requests-page">
      <div className="leave-page-header">
        <div>
          <p className="leave-eyebrow">LEAVE MANAGEMENT</p>
          <h1>Leave Requests</h1>
          <p className="leave-subtitle">
            Review and manage employee leave applications.
          </p>
        </div>

        <button
          type="button"
          className="leave-refresh-button"
          onClick={fetchLeaves}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      <section className="leave-summary-grid">
        <article className="leave-summary-card">
          <span className="leave-summary-label">Requests found</span>
          <strong>{total}</strong>
          <span className="leave-summary-caption">
            Matching current filters
          </span>
        </article>

        <article className="leave-summary-card">
          <span className="leave-summary-label">Current view</span>
          <strong className="leave-summary-text">
            {statusFilter
              ? statusFilter.charAt(0).toUpperCase() + statusFilter.slice(1)
              : "All statuses"}
          </strong>
          <span className="leave-summary-caption">
            Selected request status
          </span>
        </article>

        <article className="leave-summary-card">
          <span className="leave-summary-label">Page</span>
          <strong>
            {page} / {Math.max(totalPages, 1)}
          </strong>
          <span className="leave-summary-caption">
            {PAGE_SIZE} requests per page
          </span>
        </article>
      </section>

      <section className="leave-list-panel">
        <div className="leave-list-heading">
          <div>
            <h2>Employee Applications</h2>
            <p>Filter applications and take review actions.</p>
          </div>
        </div>

        <div className="leave-filters">
          <label>
            <span>Status</span>
            <select
              value={statusFilter}
              onChange={handleFilterChange(setStatusFilter)}
            >
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </label>

          <label>
            <span>Leave type</span>
            <select
              value={leaveTypeFilter}
              onChange={handleFilterChange(setLeaveTypeFilter)}
            >
              <option value="">All leave types</option>
              <option value="casual">Casual</option>
              <option value="sick">Sick</option>
              <option value="bereavement">Bereavement</option>
            </select>
          </label>

          <label>
            <span>Year</span>
            <select
              value={yearFilter}
              onChange={handleFilterChange(setYearFilter)}
            >
              <option value="">All years</option>
              {Array.from({ length: 5 }, (_, index) => {
                const year = new Date().getFullYear() - index;

                return (
                  <option key={year} value={year}>
                    {year}
                  </option>
                );
              })}
            </select>
          </label>
        </div>

        {error && (
          <div className="leave-error-message" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <div className="leave-empty-state">
            Loading leave requests...
          </div>
        ) : leaves.length === 0 ? (
          <div className="leave-empty-state">
            <strong>No leave requests found</strong>
            <p>Try changing the filters or check again later.</p>
          </div>
        ) : (
          <>
            <div className="leave-table-wrapper">
              <table className="leave-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Leave type</th>
                    <th>Leave dates</th>
                    <th>Days</th>
                    <th>Applied on</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {leaves.map((leave) => (
                    <tr key={leave.id}>
                      <td>
                        <div className="leave-employee-cell">
                          <strong>
                            {getEmployeeName(
                              leave.employee,
                              leave.employee_id,
                            )}
                          </strong>
                          <span>
                            {leave.employee?.employee_code ||
                              `ID: ${leave.employee_id}`}
                          </span>
                        </div>
                      </td>

                      <td>
                        <span className="leave-type-label">
                          {(leave.leave_type || "—").replaceAll("_", " ")}
                        </span>
                      </td>

                      <td>
                        <div className="leave-date-cell">
                          <strong>{formatDate(leave.from_date)}</strong>
                          <span>to {formatDate(leave.to_date)}</span>
                        </div>
                      </td>

                      <td>{leave.total_days}</td>
                      <td>{formatDateTime(leave.created_at)}</td>

                      <td>
                        <span
                          className={`leave-status leave-status-${leave.status}`}
                        >
                          {leave.status}
                        </span>
                      </td>

                      <td>
                        {leave.status === "pending" ? (
                          <div className="leave-action-buttons">
                            <button
                              type="button"
                              className="leave-approve-button"
                              onClick={() => openReview(leave, "approved")}
                            >
                              Approve
                            </button>

                            <button
                              type="button"
                              className="leave-reject-button"
                              onClick={() => openReview(leave, "rejected")}
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="leave-view-button"
                            onClick={() => {
                              setSelectedLeave(leave);
                              setDecision("");
                              setReviewNote("");
                              setReviewError("");
                            }}
                          >
                            View
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="leave-pagination">
              <span>
                Showing {leaves.length} of {total} requests
              </span>

              <div>
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => current - 1)}
                >
                  Previous
                </button>

                <strong>
                  {page} / {Math.max(totalPages, 1)}
                </strong>

                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {selectedLeave && (
        <div
          className="leave-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeReview();
          }}
        >
          <section
            className="leave-review-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="leave-review-title"
          >
            <div className="leave-modal-header">
              <div>
                <p className="leave-eyebrow">APPLICATION DETAILS</p>
                <h2 id="leave-review-title">
                  {decision
                    ? decision === "approved"
                      ? "Approve leave"
                      : "Reject leave"
                    : "Leave request"}
                </h2>
              </div>

              <button
                type="button"
                className="leave-modal-close"
                onClick={closeReview}
                disabled={reviewLoading}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <div className="leave-detail-grid">
              <div>
                <span>Employee</span>
                <strong>
                  {getEmployeeName(
                    selectedLeave.employee,
                    selectedLeave.employee_id,
                  )}
                </strong>
              </div>

              <div>
                <span>Employee code</span>
                <strong>
                  {selectedLeave.employee?.employee_code || "—"}
                </strong>
              </div>

              <div>
                <span>Leave type</span>
                <strong>{selectedLeave.leave_type}</strong>
              </div>

              <div>
                <span>Total days</span>
                <strong>{selectedLeave.total_days}</strong>
              </div>

              <div>
                <span>From</span>
                <strong>{formatDate(selectedLeave.from_date)}</strong>
              </div>

              <div>
                <span>To</span>
                <strong>{formatDate(selectedLeave.to_date)}</strong>
              </div>
            </div>

            <div className="leave-reason-box">
              <span>Employee reason</span>
              <p>{selectedLeave.reason}</p>
            </div>

            {!decision && (
              <>
                <div className="leave-reason-box">
                  <span>Review status</span>
                  <p>{selectedLeave.status}</p>

                  {selectedLeave.review_note && (
                    <>
                      <span>Review note</span>
                      <p>{selectedLeave.review_note}</p>
                    </>
                  )}

                  {selectedLeave.reviewed_at && (
                    <p>
                      Reviewed on{" "}
                      {formatDateTime(selectedLeave.reviewed_at)}
                    </p>
                  )}
                </div>

                <div className="leave-modal-footer">
                  <button
                    type="button"
                    className="leave-secondary-button"
                    onClick={closeReview}
                  >
                    Close
                  </button>
                </div>
              </>
            )}

            {decision && (
              <form onSubmit={submitReview}>
                <label className="leave-review-note">
                  <span>Review note (optional)</span>
                  <textarea
                    value={reviewNote}
                    onChange={(event) => setReviewNote(event.target.value)}
                    maxLength={500}
                    rows={3}
                    placeholder="Add a note for the employee..."
                  />
                </label>

                {reviewError && (
                  <div className="leave-error-message" role="alert">
                    {reviewError}
                  </div>
                )}

                <div className="leave-modal-footer">
                  <button
                    type="button"
                    className="leave-secondary-button"
                    onClick={closeReview}
                    disabled={reviewLoading}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className={
                      decision === "approved"
                        ? "leave-approve-button"
                        : "leave-reject-button"
                    }
                    disabled={reviewLoading}
                  >
                    {reviewLoading
                      ? "Submitting..."
                      : decision === "approved"
                        ? "Confirm approval"
                        : "Confirm rejection"}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
