
import { useState } from "react";
import { ArrowLeft, Eye, EyeOff, CheckCircle2 } from "lucide-react";

export default function ResetPasswordForm({ onSubmit, onBack }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleSubmit = (event) => {
    event.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    onSubmit(password);
    setSuccess(true);
  };

  if (success) {
    return (
      <div className="auth-content auth-success">
        <div className="success-icon">
          <CheckCircle2 size={34} />
        </div>
        <span className="auth-eyebrow">PASSWORD RESET</span>
        <h1>Almost there!</h1>
        <p>
          The reset request is ready. Complete backend integration to securely
          save your new password.
        </p>
        <button type="button" className="auth-submit" onClick={onBack}>
          <span>Back to login</span>
        </button>
      </div>
    );
  }

  return (
    <div className="auth-content">
      <button type="button" className="auth-back-button" onClick={onBack}>
        <ArrowLeft size={17} /> Back to login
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

        {error && <p className="auth-error">{error}</p>}

        <button type="submit" className="auth-submit">
          <span>Reset password</span>
        </button>
      </form>
    </div>
  );
}
