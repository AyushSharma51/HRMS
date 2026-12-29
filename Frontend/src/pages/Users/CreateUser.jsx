
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useOutletContext } from "react-router-dom";
import { Eye, EyeOff, ArrowLeft, UserPlus } from "lucide-react";

import { userApi } from "../../api/user";
import { PageHead } from "../../components/UI/UI";
import { ICON } from "../../utils/icons";
import "./CreateUser.css";

export default function CreateUser() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { currentRole } = useOutletContext() || {};

  const role = String(currentRole || "").toLowerCase();
  const isAdmin = role === "admin";
  const isHR = role === "hr";
  const canCreateUser = isAdmin || isHR;

  const [employeeCode, setEmployeeCode] = useState("");
  const [password, setPassword] = useState("");
  const [selectedRole, setSelectedRole] = useState(
    isHR ? "employee" : "employee"
  );
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const createMutation = useMutation({
    mutationFn: (payload) => userApi.createUser(payload),

    onSuccess: async () => {
      setError("");
      setSuccess("User account created successfully.");

      await queryClient.invalidateQueries({
        queryKey: ["users"],
      });

      setTimeout(() => {
        navigate("/users");
      }, 1000);
    },

    onError: (err) => {
      setSuccess("");
      setError(err.message || "Unable to create user account.");
    },
  });

  function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const normalizedCode = employeeCode.trim();
    const normalizedPassword = password;

    if (!normalizedCode) {
      setError("Please enter the employee code.");
      return;
    }

    if (normalizedPassword.length < 8 || normalizedPassword.length > 72) {
      setError("Password must contain between 8 and 72 characters.");
      return;
    }

    if (!["admin", "hr", "employee"].includes(selectedRole)) {
      setError("Please select a valid user role.");
      return;
    }

    if (isHR && selectedRole !== "employee") {
      setError("HR users can only create Employee accounts.");
      return;
    }

    createMutation.mutate({
      employee_code: normalizedCode,
      password: normalizedPassword,
      role: selectedRole,
    });
  }

  if (!canCreateUser) {
    return (
      <div className="create-user-page">
        <div className="alert error">
          You do not have permission to create user accounts.
        </div>
      </div>
    );
  }

  return (
    <div className="create-user-page">
      <PageHead
        title="Create User"
        crumb="User Management / Create User"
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
            <UserPlus size={23} />
          </div>

          <div>
            <h2>Create User Account</h2>
            <p>
              Create login credentials for an existing active employee.
            </p>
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
            <label htmlFor="employeeCode">
              Employee Code <span>*</span>
            </label>

            <input
              id="employeeCode"
              type="text"
              value={employeeCode}
              onChange={(event) => setEmployeeCode(event.target.value)}
              placeholder="e.g. SOFSURE-001"
              maxLength={30}
              autoComplete="off"
              required
            />

            <small>
              Enter the employee code of an existing active employee.
            </small>
          </div>

          <div className="create-user-field">
            <label htmlFor="initialPassword">
              Initial Password <span>*</span>
            </label>

            <div className="create-user-password">
              <input
                id="initialPassword"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter initial password"
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
                required
              />

              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? (
                  <EyeOff size={18} />
                ) : (
                  <Eye size={18} />
                )}
              </button>
            </div>

            <small>
              Password must contain 8–72 characters.
            </small>
          </div>

          <div className="create-user-field">
            <label htmlFor="userRole">
              Account Role <span>*</span>
            </label>

            <select
              id="userRole"
              value={selectedRole}
              onChange={(event) => setSelectedRole(event.target.value)}
              disabled={isHR}
              required
            >
              {isAdmin && <option value="admin">Admin</option>}
              {isAdmin && <option value="hr">HR</option>}
              <option value="employee">Employee</option>
            </select>

            <small>
              {isHR
                ? "HR accounts can only create Employee accounts."
                : "Select the access role for this account."}
            </small>
          </div>

          <div className="create-user-note">
            <strong>Important</strong>
            <p>
              The employee must already exist, must be active, and must
              have an email address in the employee record. The backend
              uses that email to create the login account.
            </p>
          </div>

          <div className="create-user-actions">
            <button
              type="button"
              className="btn"
              onClick={() => navigate("/users")}
              disabled={createMutation.isPending}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="btn-primary"
              disabled={createMutation.isPending}
            >
              <UserPlus size={16} />
              {createMutation.isPending
                ? "Creating Account..."
                : "Create User"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
