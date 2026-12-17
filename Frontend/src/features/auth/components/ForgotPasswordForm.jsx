
import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

export default function ForgotPasswordForm({ onSubmitEmail, onBack }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!email.trim()) {
      setError("Please enter your registered email.");
      return;
    }

    onSubmitEmail(email.trim());
  };

  return (
    <div className="auth-content">
      <button type="button" className="auth-back-button" onClick={onBack}>
        <ArrowLeft size={17} /> Back to login
      </button>

      <div className="auth-heading">
        <span className="auth-eyebrow">ACCOUNT RECOVERY</span>
        <h1>Forgot password?</h1>
        <p>Enter your registered work email. We'll help you reset your password.</p>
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
          />
        </div>

        {error && <p className="auth-error">{error}</p>}

        <button type="submit" className="auth-submit">
          <span>Continue</span>
          <ArrowRight size={18} />
        </button>
      </form>
    </div>
  );
}
