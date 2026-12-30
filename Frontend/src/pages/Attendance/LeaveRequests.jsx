import { useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  CheckCircle2,
  XCircle,
  CalendarDays,
  Clock3,
  FileText,
  RefreshCw,
} from "lucide-react";

import { attendanceApi } from "../../api/modules/attendance.api";
import "./LeaveRequests.css";

const formatDate = (value) => {
  if (!value) return "—";

  return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatLeaveType = (type) => {
  if (!type) return "—";

  return type.charAt(0).toUpperCase() + type.slice(1);
};

const formatEmployeeName = (employee) => {
  if (!employee) return "Unknown employee";

  return `${employee.first_name || ""} ${employee.last_name || ""}`.trim();
};

export default function LeaveRequests() {
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState("all");
  const [reviewNotes, setReviewNotes] = useState({});

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["leave-requests"],
    queryFn: () =>
      attendanceApi.getLeaveRequests({
        page: 1,
        page_size: 100,
        sort_by: "created_at",
        sort_order: "desc",
      }),
    staleTime: 60 * 1000,
  });

  const reviewMutation = useMutation({
    mutationFn: ({ leaveId, status, review_note }) =>
      attendanceApi.reviewLeave(leaveId, {
        status,
        review_note: review_note || null,
      }),

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["leave-requests"],
      });
    },
  });

  const requests = data?.items || [];

  const filteredRequests =
    statusFilter === "all"
      ? requests
      : requests.filter((request) => request.status === statusFilter);

  const pendingCount = requests.filter(
    (request) => request.status === "pending"
  ).length;

  const approvedCount = requests.filter(
    (request) => request.status === "approved"
  ).length;

  const rejectedCount = requests.filter(
    (request) => request.status === "rejected"
  ).length;

  const handleReview = (leaveId, status) => {
    const action = status === "approved" ? "approve" : "reject";

    if (!window.confirm(`Are you sure you want to ${action} this leave request?`)) {
      return;
    }

    reviewMutation.mutate({
      leaveId,
      status,
      review_note: reviewNotes[leaveId]?.trim() || null,
    });
  };

  return (
    <div className="leave-requests-page">
      <div className="lr-page-header">
        <div>
          <h1>Leave Requests</h1>
          <p>Review and manage employee leave applications.</p>
        </div>

        <button
          type="button"
          className="lr-refresh-btn"
          onClick={() => refetch()}
          disabled={isFetching}
        >
          <RefreshCw size={16} className={isFetching ? "lr-spinning" : ""} />
          Refresh
        </button>
      </div>

      <div className="lr-summary-grid">
        <div className="lr-summary-card">
          <div className="lr-summary-icon pending">
            <Clock3 size={20} />
          </div>
          <div>
            <span>Pending</span>
            <strong>{pendingCount}</strong>
          </div>
        </div>

        <div className="lr-summary-card">
          <div className="lr-summary-icon approved">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <span>Approved</span>
            <strong>{approvedCount}</strong>
          </div>
        </div>

        <div className="lr-summary-card">
          <div className="lr-summary-icon rejected">
            <XCircle size={20} />
          </div>
          <div>
            <span>Rejected</span>
            <strong>{rejectedCount}</strong>
          </div>
        </div>

        <div className="lr-summary-card">
          <div className="lr-summary-icon total">
            <FileText size={20} />
          </div>
          <div>
            <span>Total Requests</span>
            <strong>{requests.length}</strong>
          </div>
        </div>
      </div>

      <div className="lr-list-header">
        <div>
          <h2>Employee Applications</h2>
          <p>View leave details and submit your decision.</p>
        </div>

        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          className="lr-status-filter"
        >
          <option value="all">All Requests</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {isLoading && (
        <div className="lr-message">
          Loading leave requests...
        </div>
      )}

      {isError && (
        <div className="lr-error">
          <p>
            {error?.response?.data?.detail ||
              error?.message ||
              "Unable to load leave requests."}
          </p>
          <button type="button" onClick={() => refetch()}>
            Try Again
          </button>
        </div>
      )}

      {!isLoading && !isError && filteredRequests.length === 0 && (
        <div className="lr-empty-state">
          <FileText size={36} />
          <h3>No leave requests found</h3>
          <p>
            {statusFilter === "all"
              ? "Employee leave applications will appear here."
              : `There are no ${statusFilter} leave requests.`}
          </p>
        </div>
      )}

      {!isLoading && !isError && filteredRequests.length > 0 && (
        <div className="lr-request-list">
          {filteredRequests.map((request) => {
            const employeeName = formatEmployeeName(request.employee);
            const isPending = request.status === "pending";
            const isReviewing =
              reviewMutation.isPending &&
              reviewMutation.variables?.leaveId === request.id;

            return (
              <article className="lr-request-card" key={request.id}>
                <div className="lr-request-top">
                  <div className="lr-employee-info">
                    <div className="lr-avatar">
                      {employeeName.charAt(0).toUpperCase()}
                    </div>

                    <div>
                      <h3>{employeeName}</h3>
                      <p>
                        Employee ID:{" "}
                        {request.employee?.employee_code || "—"}
                      </p>
                    </div>
                  </div>

                  <span className={`lr-status ${request.status}`}>
                    {request.status}
                  </span>
                </div>

                <div className="lr-request-details">
                  <div className="lr-detail-item">
                    <span>Leave Type</span>
                    <strong>{formatLeaveType(request.leave_type)}</strong>
                  </div>

                  <div className="lr-detail-item">
                    <span>From Date</span>
                    <strong>{formatDate(request.from_date)}</strong>
                  </div>

                  <div className="lr-detail-item">
                    <span>To Date</span>
                    <strong>{formatDate(request.to_date)}</strong>
                  </div>

                  <div className="lr-detail-item">
                    <span>Total Days</span>
                    <strong>
                      {request.total_days}{" "}
                      {request.total_days === 1 ? "day" : "days"}
                    </strong>
                  </div>
                </div>

                <div className="lr-reason">
                  <span>Reason</span>
                  <p>{request.reason}</p>
                </div>

                {isPending && (
                  <div className="lr-review-section">
                    <label htmlFor={`review-note-${request.id}`}>
                      Review note (optional)
                    </label>

                    <textarea
                      id={`review-note-${request.id}`}
                      rows={2}
                      maxLength={500}
                      placeholder="Add a note for this decision..."
                      value={reviewNotes[request.id] || ""}
                      onChange={(event) =>
                        setReviewNotes((previous) => ({
                          ...previous,
                          [request.id]: event.target.value,
                        }))
                      }
                    />

                    <div className="lr-review-actions">
                      <button
                        type="button"
                        className="lr-reject-btn"
                        disabled={reviewMutation.isPending}
                        onClick={() => handleReview(request.id, "rejected")}
                      >
                        <XCircle size={16} />
                        {isReviewing &&
                        reviewMutation.variables?.status === "rejected"
                          ? "Rejecting..."
                          : "Reject"}
                      </button>

                      <button
                        type="button"
                        className="lr-approve-btn"
                        disabled={reviewMutation.isPending}
                        onClick={() => handleReview(request.id, "approved")}
                      >
                        <CheckCircle2 size={16} />
                        {isReviewing &&
                        reviewMutation.variables?.status === "approved"
                          ? "Approving..."
                          : "Approve"}
                      </button>
                    </div>
                  </div>
                )}

                {!isPending && (
                  <div className="lr-review-result">
                    <span>
                      {request.status === "approved"
                        ? "Approved"
                        : "Rejected"}
                      {request.reviewed_at
                        ? ` on ${formatDate(request.reviewed_at.slice(0, 10))}`
                        : ""}
                    </span>

                    {request.review_note && (
                      <p>
                        <strong>Review note:</strong> {request.review_note}
                      </p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {reviewMutation.isError && (
        <div className="lr-mutation-error">
          {reviewMutation.error?.response?.data?.detail ||
            reviewMutation.error?.message ||
            "Unable to update this leave request. Please try again."}
        </div>
      )}
    </div>
  );
}