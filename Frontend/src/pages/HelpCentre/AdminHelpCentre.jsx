import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  Search,
  RefreshCw,
  MessageSquare,
  X,
  Send,
  UserRound,
  Ticket,
  Clock3,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

import { ticketApi } from "../../api/modules/ticket.api";
import { userApi } from "../../api/modules/user.api";
import { employeeApi } from "../../api/modules/employee.api";

import "./AdminHelpCentre.css";

const statusOptions = [
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In Progress" },
  { value: "pending_employee", label: "Pending Employee" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
];

const priorityOptions = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

const categoryOptions = [
  { value: "technical_issue", label: "Technical Issue" },
  { value: "payroll_salary", label: "Payroll & Salary" },
  { value: "attendance_leave", label: "Attendance & Leave" },
  { value: "employee_information", label: "Employee Information" },
  { value: "general_query", label: "General Query" },
];

const statusLabels = Object.fromEntries(
  statusOptions.map((item) => [item.value, item.label]),
);

const priorityLabels = Object.fromEntries(
  priorityOptions.map((item) => [item.value, item.label]),
);

const categoryLabels = Object.fromEntries(
  categoryOptions.map((item) => [item.value, item.label]),
);

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.detail || error?.message || fallback;

const getList = (data, possibleKeys = []) => {
  if (Array.isArray(data)) return data;

  for (const key of possibleKeys) {
    if (Array.isArray(data?.[key])) return data[key];
  }

  return [];
};

const getEmployeeName = (employee) => {
  if (!employee) return "Loading employee...";

  const name = [employee.first_name, employee.last_name]
    .filter(Boolean)
    .join(" ");

  return name || employee.full_name || employee.email || "Unknown employee";
};

export default function AdminHelpCentre() {
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");

  const [selectedTicket, setSelectedTicket] = useState(null);
  const [reply, setReply] = useState("");

  const [managementForm, setManagementForm] = useState({
    status: "open",
    priority: "medium",
    assigned_to_id: "",
    resolution: "",
  });

  // --------------------------------------------------
  // Get all organization tickets
  // --------------------------------------------------

  const {
    data: ticketData,
    isLoading: ticketsLoading,
    isFetching: ticketsFetching,
    isError: ticketsError,
  } = useQuery({
    queryKey: ["admin-tickets", statusFilter, priorityFilter, categoryFilter],
    queryFn: () =>
      ticketApi.getAllTickets({
        page: 1,
        page_size: 100,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(priorityFilter ? { priority: priorityFilter } : {}),
        ...(categoryFilter ? { category: categoryFilter } : {}),
      }),
  });

  const tickets = ticketData?.tickets || [];

  const handleRefresh = async () => {
    await queryClient.invalidateQueries({
      queryKey: ["admin-tickets"],
    });

    if (selectedTicket) {
      await queryClient.invalidateQueries({
        queryKey: ["admin-ticket-details", selectedTicket],
      });
    }
  };

  // --------------------------------------------------
  // Get active Admin users
  // --------------------------------------------------

  const adminUsersQuery = useQuery({
    queryKey: ["help-centre", "admin-users"],
    queryFn: () =>
      userApi.getUsers({
        page: 1,
        page_size: 100,
        role: "admin",
        is_active: true,
      }),
  });

  // --------------------------------------------------
  // Get active HR users
  // --------------------------------------------------

  const hrUsersQuery = useQuery({
    queryKey: ["help-centre", "hr-users"],
    queryFn: () =>
      userApi.getUsers({
        page: 1,
        page_size: 100,
        role: "hr",
        is_active: true,
      }),
  });

  const adminUsers = getList(adminUsersQuery.data, ["items", "users"]);
  const hrUsers = getList(hrUsersQuery.data, ["items", "users"]);

  const assignees = [...adminUsers, ...hrUsers].filter(
    (user, index, array) =>
      array.findIndex((item) => item.id === user.id) === index,
  );

  // --------------------------------------------------
  // Get employee details for ticket owners
  // --------------------------------------------------

  const employeeIds = useMemo(
    () => [
      ...new Set(tickets.map((ticket) => ticket.employee_id).filter(Boolean)),
    ],
    [tickets],
  );

  const employeesQuery = useQuery({
    queryKey: ["help-centre", "ticket-employees", employeeIds],
    enabled: employeeIds.length > 0,
    queryFn: async () => {
      const results = await Promise.allSettled(
        employeeIds.map((id) => employeeApi.getEmployee(id)),
      );

      const employeeMap = {};

      results.forEach((result, index) => {
        if (result.status === "fulfilled") {
          employeeMap[employeeIds[index]] = result.value;
        }
      });

      return employeeMap;
    },
  });

  const employees = employeesQuery.data || {};

  // --------------------------------------------------
  // Search tickets
  // --------------------------------------------------

  const filteredTickets = tickets.filter((ticket) => {
    const employeeName = getEmployeeName(employees[ticket.employee_id]);

    const searchText = search.toLowerCase();

    return (
      ticket.subject?.toLowerCase().includes(searchText) ||
      ticket.ticket_number?.toLowerCase().includes(searchText) ||
      employeeName.toLowerCase().includes(searchText)
    );
  });

  // --------------------------------------------------
  // Ticket details
  // --------------------------------------------------

  const detailQuery = useQuery({
    queryKey: ["admin-ticket-details", selectedTicket],
    queryFn: () => ticketApi.getTicketDetails(selectedTicket),
    enabled: !!selectedTicket,
  });

  const ticketDetails = detailQuery.data;

  useEffect(() => {
    if (!ticketDetails) return;

    setManagementForm({
      status: ticketDetails.status || "open",
      priority: ticketDetails.priority || "medium",
      assigned_to_id: ticketDetails.assigned_to_id
        ? String(ticketDetails.assigned_to_id)
        : "",
      resolution: ticketDetails.resolution || "",
    });
  }, [ticketDetails]);

  // --------------------------------------------------
  // Assign ticket
  // --------------------------------------------------

  const assignMutation = useMutation({
    mutationFn: ({ ticketId, userId }) =>
      ticketApi.assignTicket(ticketId, Number(userId)),

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-tickets"] });
      queryClient.invalidateQueries({
        queryKey: ["admin-ticket-details", selectedTicket],
      });
    },
  });

  // --------------------------------------------------
  // Update ticket status, priority and resolution
  // --------------------------------------------------

  const updateMutation = useMutation({
    mutationFn: ({ ticketId, data }) => ticketApi.updateTicket(ticketId, data),

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-tickets"] });
      queryClient.invalidateQueries({
        queryKey: ["admin-ticket-details", selectedTicket],
      });
    },
  });

  // --------------------------------------------------
  // Reply to ticket
  // --------------------------------------------------

  const messageMutation = useMutation({
    mutationFn: () => ticketApi.addTicketMessage(selectedTicket, reply.trim()),

    onSuccess: () => {
      setReply("");

      queryClient.invalidateQueries({
        queryKey: ["admin-ticket-details", selectedTicket],
      });

      queryClient.invalidateQueries({
        queryKey: ["admin-tickets"],
      });
    },
  });

  // --------------------------------------------------
  // Save assignment
  // --------------------------------------------------

  const handleAssign = () => {
    if (!managementForm.assigned_to_id || !selectedTicket) return;

    assignMutation.mutate({
      ticketId: selectedTicket,
      userId: managementForm.assigned_to_id,
    });
  };

  // --------------------------------------------------
  // Save ticket updates
  // --------------------------------------------------

  const handleUpdateTicket = (event) => {
    event.preventDefault();

    if (!selectedTicket) return;

    const updateData = {
      status: managementForm.status,
      priority: managementForm.priority,
    };

    if (
      managementForm.resolution.trim() &&
      ["resolved", "closed"].includes(managementForm.status)
    ) {
      updateData.resolution = managementForm.resolution.trim();
    }

    updateMutation.mutate({
      ticketId: selectedTicket,
      data: updateData,
    });
  };

  // --------------------------------------------------
  // Send reply
  // --------------------------------------------------

  const handleReply = (event) => {
    event.preventDefault();

    if (!reply.trim()) return;

    messageMutation.mutate();
  };

  // --------------------------------------------------
  // Dashboard counts
  // --------------------------------------------------

  const openCount = tickets.filter((ticket) =>
    ["open", "in_progress", "pending_employee"].includes(ticket.status),
  ).length;

  const resolvedCount = tickets.filter((ticket) =>
    ["resolved", "closed"].includes(ticket.status),
  ).length;

  const urgentCount = tickets.filter(
    (ticket) => ticket.priority === "urgent",
  ).length;

  return (
    <main className="page admin-help-page">
      {/* Page heading */}

      <div className="admin-help-heading">
        <div>
          <h1>Help Centre</h1>
          <p>Home / Help Centre / Ticket Management</p>
        </div>

        <button
          type="button"
          className="admin-help-refresh"
          onClick={handleRefresh}
          disabled={ticketsFetching}
        >
          <RefreshCw
            size={16}
            className={ticketsFetching ? "refresh-spinning" : ""}
          />

          {ticketsFetching ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {/* Dashboard summary */}

      <section className="admin-help-stats">
        <div className="admin-help-stat-card">
          <div className="admin-help-stat-icon blue">
            <Ticket size={20} />
          </div>

          <div>
            <span>Total tickets</span>
            <strong>{ticketData?.total ?? tickets.length}</strong>
          </div>
        </div>

        <div className="admin-help-stat-card">
          <div className="admin-help-stat-icon orange">
            <Clock3 size={20} />
          </div>

          <div>
            <span>Open tickets</span>
            <strong>{openCount}</strong>
          </div>
        </div>

        <div className="admin-help-stat-card">
          <div className="admin-help-stat-icon green">
            <CheckCircle2 size={20} />
          </div>

          <div>
            <span>Resolved / Closed</span>
            <strong>{resolvedCount}</strong>
          </div>
        </div>

        <div className="admin-help-stat-card">
          <div className="admin-help-stat-icon red">
            <AlertCircle size={20} />
          </div>

          <div>
            <span>Urgent tickets</span>
            <strong>{urgentCount}</strong>
          </div>
        </div>
      </section>

      {/* Ticket management */}

      <section className="admin-help-panel">
        <div className="admin-help-panel-heading">
          <div>
            <h2>Support tickets</h2>
            <p>Review and manage employee support requests.</p>
          </div>

          <span className="admin-help-total">
            {ticketData?.total ?? tickets.length} tickets
          </span>
        </div>

        {/* Filters */}

        <div className="admin-help-filters">
          <div className="admin-help-search">
            <Search size={17} />

            <input
              type="text"
              placeholder="Search ticket, subject or employee..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="">All statuses</option>

            {statusOptions.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value)}
          >
            <option value="">All priorities</option>

            {priorityOptions.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
          >
            <option value="">All categories</option>

            {categoryOptions.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        {/* Ticket list */}

        {ticketsLoading ? (
          <div className="admin-help-empty">Loading support tickets...</div>
        ) : ticketsError ? (
          <div className="admin-help-empty admin-help-error">
            Unable to load tickets. Please try again.
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="admin-help-empty">No support tickets found.</div>
        ) : (
          <div className="admin-help-table-wrapper">
            <table className="admin-help-table">
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Employee</th>
                  <th>Category</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredTickets.map((ticket) => {
                  const employee = employees[ticket.employee_id];

                  return (
                    <tr key={ticket.id}>
                      <td>
                        <div className="admin-help-ticket-cell">
                          <strong>{ticket.subject}</strong>
                          <span>{ticket.ticket_number}</span>
                        </div>
                      </td>

                      <td>
                        <div className="admin-help-employee-cell">
                          <UserRound size={16} />

                          <span>{getEmployeeName(employee)}</span>
                        </div>
                      </td>

                      <td>
                        {categoryLabels[ticket.category] || ticket.category}
                      </td>

                      <td>
                        <span
                          className={`admin-help-priority ${ticket.priority}`}
                        >
                          {priorityLabels[ticket.priority] || ticket.priority}
                        </span>
                      </td>

                      <td>
                        <span className={`ticket-status ${ticket.status}`}>
                          {statusLabels[ticket.status] || ticket.status}
                        </span>
                      </td>

                      <td>
                        {ticket.created_at
                          ? new Date(ticket.created_at).toLocaleDateString()
                          : "—"}
                      </td>

                      <td>
                        <button
                          type="button"
                          className="admin-help-view-btn"
                          onClick={() => setSelectedTicket(ticket.id)}
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Ticket detail and management modal */}

      {selectedTicket && (
        <div className="ticket-modal-overlay">
          <div className="ticket-modal admin-ticket-modal">
            <div className="ticket-modal-header">
              <h2>Manage support ticket</h2>

              <button
                type="button"
                onClick={() => {
                  setSelectedTicket(null);
                  setReply("");
                  assignMutation.reset();
                  updateMutation.reset();
                  messageMutation.reset();
                }}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            {detailQuery.isLoading ? (
              <p>Loading ticket details...</p>
            ) : detailQuery.isError ? (
              <p className="ticket-error">Unable to load ticket details.</p>
            ) : ticketDetails ? (
              <>
                {/* Ticket information */}

                <div className="ticket-detail-info">
                  <h3>{ticketDetails.subject}</h3>

                  <p>{ticketDetails.ticket_number}</p>

                  <div className="admin-ticket-meta">
                    <span className={`ticket-status ${ticketDetails.status}`}>
                      {statusLabels[ticketDetails.status] ||
                        ticketDetails.status}
                    </span>

                    <span
                      className={`admin-help-priority ${ticketDetails.priority}`}
                    >
                      {priorityLabels[ticketDetails.priority] ||
                        ticketDetails.priority}
                    </span>
                  </div>

                  <p>
                    <strong>Category:</strong>{" "}
                    {categoryLabels[ticketDetails.category] ||
                      ticketDetails.category}
                  </p>

                  <p>
                    <strong>Employee:</strong>{" "}
                    {getEmployeeName(employees[ticketDetails.employee_id])}
                  </p>

                  <p>{ticketDetails.description}</p>

                  {ticketDetails.resolution && (
                    <p>
                      <strong>Resolution:</strong> {ticketDetails.resolution}
                    </p>
                  )}
                </div>

                {/* Assignment */}

                <div className="admin-ticket-management">
                  <h3>Ticket assignment</h3>

                  <label>Assign to HR / Admin</label>

                  <div className="admin-ticket-assignment">
                    <select
                      value={managementForm.assigned_to_id}
                      onChange={(event) =>
                        setManagementForm((previous) => ({
                          ...previous,
                          assigned_to_id: event.target.value,
                        }))
                      }
                    >
                      <option value="">Select HR / Admin</option>

                      {assignees.map((user) => (
                        <option key={user.id} value={user.id}>
                          {user.email} ({user.role})
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      className="admin-help-save-btn"
                      onClick={handleAssign}
                      disabled={
                        !managementForm.assigned_to_id ||
                        assignMutation.isPending
                      }
                    >
                      {assignMutation.isPending ? "Assigning..." : "Assign"}
                    </button>
                  </div>

                  {(adminUsersQuery.isError || hrUsersQuery.isError) && (
                    <p className="ticket-error">
                      Unable to load all HR/Admin users.
                    </p>
                  )}

                  {!adminUsersQuery.isLoading &&
                    !hrUsersQuery.isLoading &&
                    assignees.length === 0 && (
                      <p className="admin-help-muted">
                        No active HR/Admin users found.
                      </p>
                    )}

                  {assignMutation.isError && (
                    <p className="ticket-error">
                      {getErrorMessage(
                        assignMutation.error,
                        "Unable to assign ticket.",
                      )}
                    </p>
                  )}

                  {assignMutation.isSuccess && (
                    <p className="admin-help-success">
                      Ticket assigned successfully.
                    </p>
                  )}
                </div>

                {/* Status and priority management */}

                <form
                  className="admin-ticket-management"
                  onSubmit={handleUpdateTicket}
                >
                  <h3>Update ticket</h3>

                  <label>Status</label>

                  <select
                    value={managementForm.status}
                    onChange={(event) =>
                      setManagementForm((previous) => ({
                        ...previous,
                        status: event.target.value,
                      }))
                    }
                  >
                    {statusOptions.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>

                  <label>Priority</label>

                  <select
                    value={managementForm.priority}
                    onChange={(event) =>
                      setManagementForm((previous) => ({
                        ...previous,
                        priority: event.target.value,
                      }))
                    }
                  >
                    {priorityOptions.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>

                  {["resolved", "closed"].includes(managementForm.status) && (
                    <>
                      <label>Resolution details</label>

                      <textarea
                        rows={3}
                        minLength={5}
                        maxLength={5000}
                        value={managementForm.resolution}
                        onChange={(event) =>
                          setManagementForm((previous) => ({
                            ...previous,
                            resolution: event.target.value,
                          }))
                        }
                        placeholder="Enter the resolution details..."
                      />
                    </>
                  )}

                  {updateMutation.isError && (
                    <p className="ticket-error">
                      {getErrorMessage(
                        updateMutation.error,
                        "Unable to update ticket.",
                      )}
                    </p>
                  )}

                  {updateMutation.isSuccess && (
                    <p className="admin-help-success">
                      Ticket updated successfully.
                    </p>
                  )}

                  <button
                    type="submit"
                    className="admin-help-save-btn"
                    disabled={updateMutation.isPending}
                  >
                    {updateMutation.isPending ? "Saving..." : "Save changes"}
                  </button>
                </form>

                {/* Conversation */}

                <div className="ticket-conversation">
                  <h3>
                    <MessageSquare size={17} />
                    Conversation
                  </h3>

                  {ticketDetails.messages?.length ? (
                    ticketDetails.messages.map((message) => (
                      <div className="ticket-message" key={message.id}>
                        <div className="ticket-message-header">
                          <strong>
                            {message.sender?.employee_name ||
                              message.sender?.email ||
                              "Unknown sender"}
                          </strong>

                          <span>{message.sender?.role || "User"}</span>
                        </div>

                        <p>{message.message}</p>

                        <small>
                          {new Date(message.created_at).toLocaleString()}
                        </small>
                      </div>
                    ))
                  ) : (
                    <p>No replies yet.</p>
                  )}
                </div>

                {!["resolved", "closed"].includes(ticketDetails.status) && (
                  <form className="ticket-reply-form" onSubmit={handleReply}>
                    <textarea
                      rows={3}
                      minLength={1}
                      maxLength={5000}
                      required
                      value={reply}
                      onChange={(event) => setReply(event.target.value)}
                      placeholder="Reply to employee..."
                    />

                    <button
                      type="submit"
                      className="raise-ticket-btn"
                      disabled={messageMutation.isPending}
                    >
                      <Send size={16} />

                      {messageMutation.isPending ? "Sending..." : "Send reply"}
                    </button>

                    {messageMutation.isError && (
                      <p className="ticket-error">
                        {getErrorMessage(
                          messageMutation.error,
                          "Unable to send reply.",
                        )}
                      </p>
                    )}
                  </form>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}
    </main>
  );
}
