
import { useEffect, useMemo, useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useNavigate, useOutletContext } from "react-router-dom";

import { userApi } from "../../api/user";
import {
  PageHead,
  Modal,
  Pill,
  TableScroll,
} from "../../components/UI/UI";
import { ICON } from "../../utils/icons";
import "./Users.css";

const PAGE_SIZE = 10;

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getRoleLabel(role) {
  const labels = {
    admin: "Admin",
    hr: "HR",
    employee: "Employee",
  };

  return labels[String(role || "").toLowerCase()] || role || "—";
}

export default function Users() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { currentRole, activeUser } = useOutletContext() || {};

  const role = String(currentRole || "").toLowerCase();
  const isAdmin = role === "admin";
  const isHR = role === "hr";
  const canManageUsers = isAdmin || isHR;

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const timeoutId = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timeoutId);
  }, [search]);
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortBy, setSortBy] = useState("created_at");
  const [sortOrder, setSortOrder] = useState("desc");

  const [selectedUser, setSelectedUser] = useState(null);
  const [actionError, setActionError] = useState("");

  const params = useMemo(
    () => ({
      page,
      page_size: PAGE_SIZE,
      ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
      ...(roleFilter ? { role: roleFilter } : {}),
      ...(statusFilter !== ""
        ? { is_active: statusFilter === "active" }
        : {}),
      sort_by: sortBy,
      sort_order: sortOrder,
    }),
    [page, debouncedSearch, roleFilter, statusFilter, sortBy, sortOrder]
  );

  const usersQuery = useQuery({
    queryKey: ["users", params],
    queryFn: () => userApi.getUsers(params),
    enabled: canManageUsers,
    placeholderData: (previousData) => previousData,
  });

  const deactivateMutation = useMutation({
    mutationFn: (userId) => userApi.deactivateUser(userId),

    onSuccess: () => {
      setSelectedUser(null);
      setActionError("");
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },

    onError: (error) => {
      setActionError(
        error.message || "Unable to deactivate this user."
      );
    },
  });

  const users = usersQuery.data?.items || [];
  const total = usersQuery.data?.total || 0;
  const totalPages = usersQuery.data?.total_pages || 1;

  if (!canManageUsers) {
    return (
      <div className="users-page">
        <div className="alert error">
          You do not have permission to manage users.
        </div>
      </div>
    );
  }

  return (
    <div className="users-page">
      <PageHead
        title="Manage Users"
        crumb="User Management"
        onHome={() => navigate("/")}
        actions={
          <button
            type="button"
            className="btn-primary"
            onClick={() => navigate("/users/create")}
          >
            {ICON.plus} Create User
          </button>
        }
      />

      <div className="ribbon">
        <div>
          <h2>User Accounts</h2>
          <p>
            Manage account access, roles and activation status.
          </p>
        </div>

        <div className="toolbar-count">
          <strong>{total}</strong>
          <span>Total users</span>
        </div>
      </div>

      <section className="card users-filter-card">
        <div className="users-toolbar">
          <label className="search-field">
            <span>{ICON.search}</span>
            <input
              type="search"
              placeholder="Search by email or user ID..."
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </label>

          <select
            value={roleFilter}
            onChange={(event) => {
              setRoleFilter(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All roles</option>
            {isAdmin && <option value="admin">Admin</option>}
            {isAdmin && <option value="hr">HR</option>}
            <option value="employee">Employee</option>
          </select>

          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

          <select
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value)}
          >
            <option value="created_at">Created date</option>
            <option value="updated_at">Updated date</option>
            <option value="email">Email</option>
            <option value="role">Role</option>
            <option value="id">User ID</option>
          </select>

          <button
            type="button"
            className="btn"
            onClick={() =>
              setSortOrder((value) =>
                value === "asc" ? "desc" : "asc"
              )
            }
            title="Change sort direction"
          >
            {sortOrder === "asc"
              ? "Ascending ↑"
              : "Descending ↓"}
          </button>
        </div>
      </section>

      {usersQuery.isLoading ? (
        <div className="card empty">Loading users...</div>
      ) : usersQuery.isError ? (
        <div className="alert error">
          <span>
            {usersQuery.error?.message || "Unable to load users."}
          </span>

          <button
            type="button"
            className="btn"
            onClick={() => usersQuery.refetch()}
          >
            Retry
          </button>
        </div>
      ) : (
        <section className="card users-table-card">
          <TableScroll label="User accounts table">
            <table className="users-table">
              <thead>
                <tr>
                  <th>User ID</th>
                  <th>Employee ID</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Last Updated</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {users.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="empty">
                      No users found.
                    </td>
                  </tr>
                ) : (
                  users.map((user) => {
                    const isSelf =
                      Number(user.id) === Number(activeUser?.id);

                    const canDeactivate =
                      user.is_active &&
                      !isSelf &&
                      (isAdmin ||
                        (isHR && user.role === "employee"));

                    return (
                      <tr key={user.id}>
                        <td>#{user.id}</td>
                        <td>#{user.employee_id}</td>
                        <td className="users-email">
                          {user.email}
                        </td>

                        <td>
                          <span className="users-role">
                            {getRoleLabel(user.role)}
                          </span>
                        </td>

                        <td>
                          <Pill
                            tone={
                              user.is_active ? "success" : "danger"
                            }
                          >
                            {user.is_active ? "Active" : "Inactive"}
                          </Pill>
                        </td>

                        <td>{formatDate(user.created_at)}</td>
                        <td>{formatDate(user.updated_at)}</td>

                        <td>
                          <div className="users-actions">
                            <button
                              type="button"
                              className="btn"
                              onClick={() =>
                                navigate(`/users/${user.id}/edit`)
                              }
                            >
                              Edit
                            </button>

                            {canDeactivate && (
                              <button
                                type="button"
                                className="btn users-deactivate-btn"
                                onClick={() => {
                                  setSelectedUser(user);
                                  setActionError("");
                                }}
                              >
                                Deactivate
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </TableScroll>

          <div className="users-pagination">
            <span>
              Page {usersQuery.data?.page || page} of {totalPages}
              {" · "}
              {total} users
            </span>

            <div>
              <button
                type="button"
                className="btn"
                disabled={
                  !usersQuery.data?.has_previous ||
                  usersQuery.isFetching
                }
                onClick={() =>
                  setPage((value) => Math.max(1, value - 1))
                }
              >
                Previous
              </button>

              <button
                type="button"
                className="btn"
                disabled={
                  !usersQuery.data?.has_next ||
                  usersQuery.isFetching
                }
                onClick={() => setPage((value) => value + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </section>
      )}

      {selectedUser && (
        <Modal
          title="Deactivate User"
          onClose={() => {
            setSelectedUser(null);
            setActionError("");
          }}
        >
          <div className="users-confirm">
            <p>
              Are you sure you want to deactivate
              <strong> {selectedUser.email}</strong>?
            </p>

            <p>
              This user will no longer be able to access their account.
            </p>

            {actionError && (
              <div className="alert error">{actionError}</div>
            )}

            <div className="modal-foot">
              <button
                type="button"
                className="btn"
                disabled={deactivateMutation.isPending}
                onClick={() => {
                  setSelectedUser(null);
                  setActionError("");
                }}
              >
                Cancel
              </button>

              <button
                type="button"
                className="btn users-deactivate-btn"
                disabled={deactivateMutation.isPending}
                onClick={() =>
                  deactivateMutation.mutate(selectedUser.id)
                }
              >
                {deactivateMutation.isPending
                  ? "Deactivating..."
                  : "Confirm Deactivation"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

