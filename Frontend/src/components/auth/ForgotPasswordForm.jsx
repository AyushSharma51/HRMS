
import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { authApi, getApiError } from "../../api/auth";
import "./ForgotPasswordForm.css";

export default function ForgotPasswordForm({ onSubmitEmail, onBack }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!email.trim()) {
      setError("Please enter your registered email.");
      return;
    }

    setError("");
    setSubmitting(true);

    try {
      const data = await authApi.forgotPassword(email.trim());

      // Keep the same generic response for registered and
      // unregistered accounts to avoid account enumeration.
      onSubmitEmail(
        email.trim(),
        data?.challenge_token ?? null
      );
    } catch (err) {
      setError(getApiError(err));
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-content">
      <button
        type="button"
        className="auth-back-button"
        onClick={onBack}
        disabled={submitting}
      >
        <ArrowLeft size={17} /> Back to login
      </button>

      <div className="auth-heading">
        <span className="auth-eyebrow">ACCOUNT RECOVERY</span>
        <h1>Forgot password?</h1>
        <p>
          Enter your registered work email. We'll help you reset
          your password.
        </p>
      </div>

      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="form-field">
          <label htmlFor="recovery-email">Work email</label>

          <input
            id="recovery-email"
            type="email"
            placeholder="name@company.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
            disabled={submitting}
          />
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
          <span>{submitting ? "Please wait…" : "Continue"}</span>
          {!submitting && <ArrowRight size={18} />}
        </button>
      </form>
    </div>
  );
}
