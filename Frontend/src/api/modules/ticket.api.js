
import { request } from "../utils/request";

export const ticketApi = {
  // Employee: Create a support ticket
  createTicket(ticketData) {
    return request("POST", "/api/tickets/", ticketData);
  },

  // Employee: Get own tickets
  getMyTickets(page = 1, pageSize = 10) {
    return request("GET", "/api/tickets/", undefined, {
      params: {
        page,
        page_size: pageSize,
      },
    });
  },

  // Employee/Admin/HR: Get ticket details and conversation
  getTicketDetails(ticketId) {
    return request("GET", `/api/tickets/${ticketId}`);
  },

  // Employee/Admin/HR: Reply to a ticket
  addTicketMessage(ticketId, message) {
    return request(
      "POST",
      `/api/tickets/${ticketId}/messages`,
      { message }
    );
  },

  // Admin/HR: Get all tickets
  getAllTickets(filters = {}) {
    return request("GET", "/api/tickets/admin", undefined, {
      params: filters,
    });
  },

  // Admin/HR: Assign ticket
  assignTicket(ticketId, assignedToId) {
    return request(
      "PATCH",
      `/api/tickets/admin/${ticketId}/assign`,
      { assigned_to_id: assignedToId }
    );
  },

  // Admin/HR: Update ticket status, priority or resolution
  updateTicket(ticketId, updateData) {
    return request(
      "PATCH",
      `/api/tickets/admin/${ticketId}`,
      updateData
    );
  },
};
