import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Search,
  Wallet,
  CalendarDays,
  Users,
  ShieldCheck,
  ClipboardList,
  ChevronRight,
  CircleHelp,
  X,
  MessageSquare,
  Send,
} from "lucide-react";

import { ticketApi } from "../../api/modules/ticket.api";
import "./HelpCentre.css";

const categories = [
  {
    title: "Payroll & salary",
    value: "payroll_salary",
    icon: Wallet,
    color: "blue",
  },
  {
    title: "Attendance & leave",
    value: "attendance_leave",
    icon: CalendarDays,
    color: "green",
  },
  {
    title: "Employee information",
    value: "employee_information",
    icon: Users,
    color: "purple",
  },
  {
    title: "Technical issue",
    value: "technical_issue",
    icon: ShieldCheck,
    color: "orange",
  },
  {
    title: "General query",
    value: "general_query",
    icon: ClipboardList,
    color: "blue",
  },
];

const statusLabels = {
  open: "Open",
  in_progress: "In Progress",
  pending_employee: "Pending Employee",
  resolved: "Resolved",
  closed: "Closed",
};

const initialForm = {
  subject: "",
  category: "general_query",
  priority: "medium",
  description: "",
};

export default function EmployeeHelpCentre() {
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [ticketFilter, setTicketFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [reply, setReply] = useState("");
  const [form, setForm] = useState(initialForm);

  const {
    data: ticketData,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["my-tickets"],
    queryFn: () => ticketApi.getMyTickets(1, 50),
  });

  const tickets = ticketData?.tickets || [];

  const createMutation = useMutation({
    mutationFn: (data) => ticketApi.createTicket(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-tickets"] });
      setShowForm(false);
      setForm(initialForm);
    },
  });

  const detailQuery = useQuery({
    queryKey: ["ticket-details", selectedTicket],
    queryFn: () => ticketApi.getTicketDetails(selectedTicket),
    enabled: !!selectedTicket,
  });

  const messageMutation = useMutation({
    mutationFn: () => ticketApi.addTicketMessage(selectedTicket, reply.trim()),
    onSuccess: () => {
      setReply("");

      queryClient.invalidateQueries({
        queryKey: ["ticket-details", selectedTicket],
      });

      queryClient.invalidateQueries({
        queryKey: ["my-tickets"],
      });
    },
  });

  const filteredTickets = tickets.filter((ticket) => {
    const searchText = search.toLowerCase();

    const matchesSearch =
      ticket.subject?.toLowerCase().includes(searchText) ||
      ticket.ticket_number?.toLowerCase().includes(searchText);

    const matchesFilter =
      ticketFilter === "All" ||
      (ticketFilter === "Open" &&
        ["open", "in_progress", "pending_employee"].includes(ticket.status)) ||
      (ticketFilter === "Resolved" &&
        ["resolved", "closed"].includes(ticket.status));

    return matchesSearch && matchesFilter;
  });

  const handleCreateTicket = (event) => {
    event.preventDefault();
    createMutation.mutate(form);
  };

  const handleReply = (event) => {
    event.preventDefault();

    if (!reply.trim()) return;

    messageMutation.mutate();
  };

  const ticketDetails = detailQuery.data;

  return (
    <main className="page help-centre-page">
      <div className="help-centre-heading">
        <div>
          <h1>Help Centre</h1>
          <p>Home / Help Centre</p>
        </div>

        <button
          className="raise-ticket-btn"
          type="button"
          onClick={() => setShowForm(true)}
        >
          <Plus size={17} />
          Raise ticket
        </button>
      </div>

      <section className="help-hero">
        <h2>How can we help?</h2>
        <p>Find answers about payslips, leave and your account.</p>

        <div className="help-search">
          <Search size={18} />

          <input
            type="text"
            placeholder="Search your support tickets"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </section>

      <section className="help-categories">
        {categories.map((category) => {
          const Icon = category.icon;

          return (
            <button
              className="help-category-card"
              type="button"
              key={category.value}
              onClick={() => {
                setForm((previous) => ({
                  ...previous,
                  category: category.value,
                }));

                setShowForm(true);
              }}
            >
              <span className={`help-category-icon ${category.color}`}>
                <Icon size={19} />
              </span>

              <span>{category.title}</span>

              <ChevronRight size={19} />
            </button>
          );
        })}
      </section>

      <section className="support-tickets">
        <div className="support-tickets-header">
          <h3>My support tickets</h3>

          <div className="ticket-filters">
            {["All", "Open", "Resolved"].map((filter) => (
              <button
                type="button"
                key={filter}
                className={ticketFilter === filter ? "active" : ""}
                onClick={() => setTicketFilter(filter)}
              >
                {filter}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="empty-tickets">Loading tickets...</div>
        ) : isError ? (
          <div className="empty-tickets">
            Unable to load tickets. Please try again.
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="empty-tickets">
            <CircleHelp size={20} />
            <p>No tickets to show.</p>
          </div>
        ) : (
          <div className="ticket-list">
            {filteredTickets.map((ticket) => (
              <button
                type="button"
                className="ticket-row"
                key={ticket.id}
                onClick={() => setSelectedTicket(ticket.id)}
              >
                <div className="ticket-row-main">
                  <strong>{ticket.subject}</strong>
                  <span>{ticket.ticket_number}</span>
                </div>

                <span className={`ticket-status ${ticket.status}`}>
                  {statusLabels[ticket.status] || ticket.status}
                </span>

                <ChevronRight size={18} />
              </button>
            ))}
          </div>
        )}
      </section>

      {showForm && (
        <div className="ticket-modal-overlay">
          <div className="ticket-modal">
            <div className="ticket-modal-header">
              <h2>Raise a support ticket</h2>

              <button
                type="button"
                onClick={() => setShowForm(false)}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateTicket}>
              <label>Subject</label>

              <input
                required
                minLength={5}
                maxLength={200}
                value={form.subject}
                onChange={(event) =>
                  setForm({ ...form, subject: event.target.value })
                }
                placeholder="Enter ticket subject"
              />

              <label>Category</label>

              <select
                value={form.category}
                onChange={(event) =>
                  setForm({ ...form, category: event.target.value })
                }
              >
                {categories.map((category) => (
                  <option key={category.value} value={category.value}>
                    {category.title}
                  </option>
                ))}
              </select>

              <label>Priority</label>

              <select
                value={form.priority}
                onChange={(event) =>
                  setForm({ ...form, priority: event.target.value })
                }
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>

              <label>Description</label>

              <textarea
                required
                minLength={10}
                maxLength={5000}
                rows={5}
                value={form.description}
                onChange={(event) =>
                  setForm({ ...form, description: event.target.value })
                }
                placeholder="Explain your issue..."
              />

              {createMutation.isError && (
                <p className="ticket-error">
                  {createMutation.error?.response?.data?.detail ||
                    createMutation.error?.message ||
                    "Unable to create ticket."}
                </p>
              )}

              <button
                className="raise-ticket-btn ticket-submit-btn"
                type="submit"
                disabled={createMutation.isPending}
              >
                {createMutation.isPending ? "Submitting..." : "Submit ticket"}
              </button>
            </form>
          </div>
        </div>
      )}

      {selectedTicket && (
        <div className="ticket-modal-overlay">
          <div className="ticket-modal ticket-detail-modal">
            <div className="ticket-modal-header">
              <h2>Ticket details</h2>

              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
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
                <div className="ticket-detail-info">
                  <h3>{ticketDetails.subject}</h3>

                  <p>{ticketDetails.ticket_number}</p>

                  <span className={`ticket-status ${ticketDetails.status}`}>
                    {statusLabels[ticketDetails.status] || ticketDetails.status}
                  </span>

                  <p>{ticketDetails.description}</p>

                  {ticketDetails.resolution && (
                    <p>
                      <strong>Resolution:</strong> {ticketDetails.resolution}
                    </p>
                  )}
                </div>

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
                      value={reply}
                      onChange={(event) => setReply(event.target.value)}
                      placeholder="Write your reply..."
                      required
                    />

                    <button
                      className="raise-ticket-btn"
                      type="submit"
                      disabled={messageMutation.isPending}
                    >
                      <Send size={16} />

                      {messageMutation.isPending ? "Sending..." : "Send reply"}
                    </button>

                    {messageMutation.isError && (
                      <p className="ticket-error">
                        {messageMutation.error?.response?.data?.detail ||
                          "Unable to send reply."}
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
