
import { useMemo, useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  Check,
  Clock3,
  RefreshCw,
  X,
} from "lucide-react";

import { attendanceApi } from "../../api/modules/attendance.api";
import "./AttendanceCorrections.css";

const FILTERS = [
  { label: "Pending", value: "pending" },
  { label: "Approved", value: "approved" },
  { label: "Rejected", value: "rejected" },
];

function normalizeRequests(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.items)) return response.items;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.data?.items)) return response.data.items;
  return [];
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

function formatTime(value) {
  if (!value) return "Not requested";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
}

function formatDateTime(value) {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
}

function getEmployeeName(employee) {
  if (!employee) return "Unknown employee";

  return [employee.first_name, employee.last_name]
    .filter(Boolean)
    .join(" ") || "Unknown employee";
}

function getErrorMessage(error) {
  return (
    error?.response?.data?.detail ||
    error?.message ||
    "Something went wrong. Please try again."
  );
}

export default function AttendanceCorrections() {
  const queryClient = useQueryClient();

  const [activeFilter, setActiveFilter] = useState("pending");
  const [reviewingId, setReviewingId] = useState(null);
  const [reviewNote, setReviewNote] = useState("");
  const [decision, setDecision] = useState(null);
  const [actionError, setActionError] = useState("");

  const {
    data: requestsResponse,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["attendance", "corrections"],
    queryFn: () => attendanceApi.getCorrectionRequests(),
  });

  const requests = useMemo(
    () => normalizeRequests(requestsResponse),
    [requestsResponse]
  );

  const filteredRequests = useMemo(
    () =>
      requests.filter(
        (request) =>
          String(request.status || "").toLowerCase() === activeFilter
      ),
    [requests, activeFilter]
  );

  const reviewMutation = useMutation({
    mutationFn: ({ correctionId, status, review_note }) =>
      attendanceApi.reviewCorrection(correctionId, {
        status,
        review_note: review_note || null,
      }),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["attendance", "corrections"],
      });

      setReviewingId(null);
      setReviewNote("");
      setDecision(null);
      setActionError("");
    },

    onError: (err) => {
      setActionError(getErrorMessage(err));
    },
  });

  function openReview(request, nextDecision) {
    setReviewingId(request.id);
    setDecision(nextDecision);
    setReviewNote("");
    setActionError("");
  }

  function closeReview() {
    if (reviewMutation.isPending) return;

    setReviewingId(null);
    setReviewNote("");
    setDecision(null);
    setActionError("");
  }

  function submitReview() {
    if (!reviewingId || !decision) return;

    reviewMutation.mutate({
      correctionId: reviewingId,
      status: decision,
      review_note: reviewNote.trim(),
    });
  }

  return (
    <main className="attendance-corrections-page">
      <header className="ac-page-header">
        <div>
          <h1>Attendance Corrections</h1>
          <p>
            Review and manage employee attendance correction requests.
          </p>
        </div>

        <button
          type="button"
          className="ac-refresh-btn"
          onClick={() => refetch()}
          disabled={isFetching}
        >
          <RefreshCw
            size={15}
            className={isFetching ? "ac-spinning" : ""}
          />
          Refresh
        </button>
      </header>

      {isError && (
        <div className="ac-alert ac-alert-error" role="alert">
          {getErrorMessage(error)}
        </div>
      )}

      {actionError && (
        <div className="ac-alert ac-alert-error" role="alert">
          {actionError}
        </div>
      )}

      <section className="ac-content-card">
        <div className="ac-section-header">
          <div>
            <h2>Correction Requests</h2>
            <p>View employee requests by their current status.</p>
          </div>

          <div className="ac-filter-tabs">
            {FILTERS.map((filter) => {
              const count = requests.filter(
                (item) =>
                  String(item.status || "").toLowerCase() ===
                  filter.value
              ).length;

              return (
                <button
                  type="button"
                  key={filter.value}
                  className={
                    activeFilter === filter.value ? "active" : ""
                  }
                  onClick={() => setActiveFilter(filter.value)}
                >
                  {filter.label}
                  <span>{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {isLoading ? (
          <div className="ac-empty-state">
            Loading correction requests...
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="ac-empty-state">
            <Clock3 size={25} />
            <strong>No {activeFilter} requests</strong>
            <span>
              There are currently no {activeFilter} attendance correction
              requests.
            </span>
          </div>
        ) : (
          <div className="ac-request-list">
            {filteredRequests.map((request) => {
              const employee = request.employee;
              const isReviewing = reviewingId === request.id;
              const status = String(request.status || "").toLowerCase();

              return (
                <article className="ac-request-card" key={request.id}>
                  <div className="ac-request-top">
                    <div className="ac-employee">
                      <div className="ac-avatar">
                        {getEmployeeName(employee)
                          .charAt(0)
                          .toUpperCase()}
                      </div>

                      <div>
                        <h3>{getEmployeeName(employee)}</h3>
                        <p>
                          {employee?.employee_code || "No employee code"}
                        </p>
                      </div>
                    </div>

                    <span className={`ac-status ac-status-${status}`}>
                      {status}
                    </span>
                  </div>

                  <div className="ac-request-details">
                    <div className="ac-detail">
                      <span>Attendance date</span>
                      <strong>{formatDate(request.work_date)}</strong>
                    </div>

                    <div className="ac-detail">
                      <span>Requested check-in</span>
                      <strong>
                        {formatTime(request.requested_check_in_at)}
                      </strong>
                    </div>

                    <div className="ac-detail">
                      <span>Requested check-out</span>
                      <strong>
                        {formatTime(request.requested_check_out_at)}
                      </strong>
                    </div>
                  </div>

                  <div className="ac-reason">
                    <span>Employee's reason</span>
                    <p>{request.reason || "No reason provided."}</p>
                  </div>

                  <div className="ac-request-meta">
                    <span>
                      Submitted: {formatDateTime(request.created_at)}
                    </span>
                    {request.reviewed_at && (
                      <span>
                        Reviewed: {formatDateTime(request.reviewed_at)}
                      </span>
                    )}
                  </div>

                  {request.review_note && (
                    <div className="ac-review-note">
                      <span>Review note</span>
                      <p>{request.review_note}</p>
                    </div>
                  )}

                  {status === "pending" && (
                    <div className="ac-request-actions">
                      <button
                        type="button"
                        className="ac-approve-btn"
                        onClick={() => openReview(request, "approved")}
                        disabled={reviewMutation.isPending}
                      >
                        <Check size={15} />
                        Approve
                      </button>

                      <button
                        type="button"
                        className="ac-reject-btn"
                        onClick={() => openReview(request, "rejected")}
                        disabled={reviewMutation.isPending}
                      >
                        <X size={15} />
                        Reject
                      </button>
                    </div>
                  )}

                  {isReviewing && (
                    <div className="ac-review-panel">
                      <label htmlFor={`review-note-${request.id}`}>
                        Review note (optional)
                      </label>

                      <textarea
                        id={`review-note-${request.id}`}
                        value={reviewNote}
                        onChange={(event) =>
                          setReviewNote(event.target.value)
                        }
                        placeholder="Add a note for this decision..."
                        maxLength={500}
                        rows={3}
                      />

                      <div className="ac-review-actions">
                        <button
                          type="button"
                          className="ac-cancel-btn"
                          onClick={closeReview}
                          disabled={reviewMutation.isPending}
                        >
                          Cancel
                        </button>

                        <button
                          type="button"
                          className={
                            decision === "approved"
                              ? "ac-approve-btn"
                              : "ac-reject-btn"
                          }
                          onClick={submitReview}
                          disabled={reviewMutation.isPending}
                        >
                          {reviewMutation.isPending
                            ? "Submitting..."
                            : decision === "approved"
                              ? "Confirm approval"
                              : "Confirm rejection"}
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
