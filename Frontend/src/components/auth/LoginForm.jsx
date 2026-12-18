import { useState } from "react";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import { useAuth } from "./AuthContext";
import { getApiError } from "../../api/auth";
import "./LoginForm.css";

export default function LoginForm({ onForgotPassword }) {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      // Login.jsx redirects to "/" once isAuthenticated becomes true.
    } catch (err) {
      setError(getApiError(err));
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-content">
      <div className="auth-heading">
        <span className="auth-eyebrow">WELCOME BACK</span>
        <h1>Sign in to your account</h1>
        <p>Enter your work credentials to continue.</p>
      </div>

      <form onSubmit={handleSubmit} className="auth-form">
        <div className="form-field">
          <label htmlFor="login-email">Work email</label>
          <input
            id="login-email"
            type="email"
            placeholder="name@company.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="username"
            required
          />
        </div>

        <div className="form-field">
          <div className="password-label-row">
            <label htmlFor="login-password">Password</label>
            <button type="button" className="auth-text-button" onClick={onForgotPassword}>
              Forgot password?
            </button>
          </div>

          <div className="password-input-wrap">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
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

        {error && <p className="auth-error" role="alert">{error}</p>}

        <button type="submit" className="auth-submit" disabled={submitting}>
          <span>{submitting ? "Signing in…" : "Sign in"}</span>
          {!submitting && <ArrowRight size={18} />}
        </button>
      </form>
    </div>
  );
}