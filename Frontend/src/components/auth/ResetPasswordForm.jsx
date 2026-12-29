
import { useState } from "react";
import { ArrowLeft, Eye, EyeOff, CheckCircle2 } from "lucide-react";
import { authApi, getApiError } from "../../api/auth";
import "./ResetPasswordForm.css";

export default function ResetPasswordForm({
  passwordChangeToken,
  onSuccess,
  onBack,
}) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (password.length > 72) {
      setError("Password cannot contain more than 72 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!passwordChangeToken) {
      setError("Your verification has expired. Please start again.");
      return;
    }

    setSubmitting(true);

    try {
      await authApi.setPassword(passwordChangeToken, password);
      setSuccess(true);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="auth-content auth-success">
        <div className="success-icon">
          <CheckCircle2 size={34} />
        </div>

        <span className="auth-eyebrow">PASSWORD RESET</span>
        <h1>Password updated</h1>

        <p>
          Your password has been changed successfully.
          You can now sign in using your new password.
        </p>

        <button
          type="button"
          className="auth-submit"
          onClick={onSuccess}
        >
          <span>Back to login</span>
        </button>
      </div>
    );
  }

  return (
    <div className="auth-content">
      <button
        type="button"
        className="auth-back-button"
        onClick={onBack}
        disabled={submitting}
      >
        <ArrowLeft size={17} /> Back
      </button>

      <div className="auth-heading">
        <span className="auth-eyebrow">CREATE NEW PASSWORD</span>
        <h1>Set a new password</h1>
        <p>Choose a strong password for your account.</p>
      </div>

      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="form-field">
          <label htmlFor="new-password">New password</label>

          <div className="password-input-wrap">
            <input
              id="new-password"
              type={showPassword ? "text" : "password"}
              placeholder="Minimum 8 characters"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              required
              disabled={submitting}
            />

            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <div className="form-field">
          <label htmlFor="confirm-password">Confirm password</label>

          <div className="password-input-wrap">
            <input
              id="confirm-password"
              type={showConfirm ? "text" : "password"}
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              required
              disabled={submitting}
            />

            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowConfirm(!showConfirm)}
              aria-label={showConfirm ? "Hide password" : "Show password"}
            >
              {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="auth-submit"
          disabled={submitting}
        >
          <span>{submitting ? "Saving…" : "Reset password"}</span>
        </button>
      </form>
    </div>
  );
}
