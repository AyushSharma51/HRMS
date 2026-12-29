
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  useNavigate,
  useOutletContext,
  useParams,
} from "react-router-dom";
import { ArrowLeft, Save, UserRound } from "lucide-react";

import { userApi } from "../../api/user";
import { PageHead } from "../../components/UI/UI";
import "./CreateUser.css";

export default function EditUser() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { currentRole, activeUser } = useOutletContext() || {};

  const role = String(currentRole || "").toLowerCase();
  const isAdmin = role === "admin";
  const isHR = role === "hr";
  const canManageUsers = isAdmin || isHR;

  const [selectedRole, setSelectedRole] = useState("employee");
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const userQuery = useQuery({
    queryKey: ["user", userId],
    queryFn: () => userApi.getUser(userId),
    enabled: canManageUsers && Boolean(userId),
  });

  const user = userQuery.data?.user ?? userQuery.data;

  useEffect(() => {
    if (user) {
      setSelectedRole(String(user.role || "employee").toLowerCase());
      setIsActive(Boolean(user.is_active));
    }
  }, [user]);

  const isSelf = String(activeUser?.id) === String(user?.id);

  const updateMutation = useMutation({
    mutationFn: (payload) => userApi.updateUser(userId, payload),

    onSuccess: async () => {
      setError("");
      setSuccess("User account updated successfully.");

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["users"] }),
        queryClient.invalidateQueries({ queryKey: ["user", userId] }),
      ]);

      setTimeout(() => {
        navigate("/users");
      }, 1000);
    },

    onError: (err) => {
      setSuccess("");
      setError(err.message || "Unable to update user account.");
    },
  });

  function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!user) {
      setError("User details are not available.");
      return;
    }

    if (!["admin", "hr", "employee"].includes(selectedRole)) {
      setError("Please select a valid user role.");
      return;
    }

    if (isHR && selectedRole !== "employee") {
      setError("HR users can only manage Employee accounts.");
      return;
    }

    if (isSelf && !isActive) {
      setError("You cannot deactivate your own account.");
      return;
    }

    updateMutation.mutate({
      role: selectedRole,
      is_active: isActive,
    });
  }

  if (!canManageUsers) {
    return (
      <div className="create-user-page">
        <div className="alert error">
          You do not have permission to manage user accounts.
        </div>
      </div>
    );
  }

  if (userQuery.isPending) {
    return (
      <div className="create-user-page">
        <p>Loading user details...</p>
      </div>
    );
  }

  if (userQuery.isError || !user) {
    return (
      <div className="create-user-page">
        <PageHead
          title="Edit User"
          crumb="User Management / Edit User"
          onHome={() => navigate("/")}
        />

        <div className="alert error" role="alert">
          {userQuery.error?.message || "Unable to load user details."}
        </div>

        <button
          type="button"
          className="btn"
          onClick={() => navigate("/users")}
        >
          <ArrowLeft size={16} />
          Back to Users
        </button>
      </div>
    );
  }

  return (
    <div className="create-user-page">
      <PageHead
        title="Edit User"
        crumb="User Management / Edit User"
        onHome={() => navigate("/")}
        actions={
          <button
            type="button"
            className="btn"
            onClick={() => navigate("/users")}
          >
            <ArrowLeft size={16} />
            Back to Users
          </button>
        }
      />

      <section className="card create-user-card">
        <div className="create-user-heading">
          <div className="create-user-icon">
            <UserRound size={23} />
          </div>

          <div>
            <h2>Edit User Account</h2>
            <p>Update the user's role and account status.</p>
          </div>
        </div>

        {error && (
          <div className="alert error" role="alert">
            {error}
          </div>
        )}

        {success && (
          <div className="create-user-success" role="status">
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit} className="create-user-form">
          <div className="create-user-field">
            <label>User ID</label>
            <input value={user.id ?? ""} readOnly />
          </div>

          <div className="create-user-field">
            <label>Employee ID</label>
            <input value={user.employee_id ?? "Not linked"} readOnly />
          </div>

          <div className="create-user-field">
            <label>Email Address</label>
            <input value={user.email ?? ""} readOnly />
            <small>Email is managed through the employee record.</small>
          </div>

          <div className="create-user-field">
            <label htmlFor="editUserRole">Account Role</label>

            <select
              id="editUserRole"
              value={selectedRole}
              onChange={(event) => setSelectedRole(event.target.value)}
              disabled={isHR}
            >
              {isAdmin && <option value="admin">Admin</option>}
              {isAdmin && <option value="hr">HR</option>}
              <option value="employee">Employee</option>
            </select>

            <small>
              {isHR
                ? "HR users can only manage Employee accounts."
                : "Choose the access role for this account."}
            </small>
          </div>

          <div className="create-user-field">
            <label htmlFor="editUserStatus">Account Status</label>

            <select
              id="editUserStatus"
              value={isActive ? "active" : "inactive"}
              onChange={(event) =>
                setIsActive(event.target.value === "active")
              }
              disabled={isSelf}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>

            {isSelf && (
              <small>You cannot deactivate your own account.</small>
            )}
          </div>

          <div className="create-user-note">
            <strong>Important</strong>
            <p>
              Deactivating an account prevents the user from using that
              account. It does not permanently delete the account.
              Password changes must be completed through the existing
              password management flow.
            </p>
          </div>

          <div className="create-user-actions">
            <button
              type="button"
              className="btn"
              onClick={() => navigate("/users")}
              disabled={updateMutation.isPending}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="btn-primary"
              disabled={updateMutation.isPending}
            >
              <Save size={16} />
              {updateMutation.isPending ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
