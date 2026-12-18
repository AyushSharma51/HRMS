import { useState } from "react";
import { ArrowRight } from "lucide-react";

import { login } from "../../api/auth";
import { ICON } from "../../utils/icons";
import "./Login.css";

// Decorative line art for the welcome panel.
const LINES = Array.from({ length: 38 }, (_, i) => `M-50 ${340 + i * 7} C185 ${690 + i * 4} 290 ${100 + i * 15} 700 ${340 + i * 2}`);

export default function Login({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      const token = await login(email.trim(), password);
      onLogin(token);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="entry">
      <div className="entry-panel">
        <div className="welcome-art">
          <strong>Sofsure</strong>
          <div>
            <small>PEOPLE WORKSPACE</small>
            <h2>
              Your workday
              <br />
              starts here.
            </h2>
          </div>
          <svg viewBox="0 0 620 680" preserveAspectRatio="none" aria-hidden="true">
            {LINES.map((d) => (
              <path key={d} d={d} />
            ))}
          </svg>
        </div>

        <form className="signin" onSubmit={handleSubmit}>
          <div>
            <h1>Welcome back</h1>
            <p>Sign in to your Sofsure workspace.</p>
          </div>

          <label>
            Work email
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>

          <label>
            Password
            <span className="passwrap">
              <input
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </span>
          </label>

          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? "Signing in..." : "Sign in"}
            {!submitting && <ArrowRight {...ICON} size={17} />}
          </button>
        </form>
      </div>
    </div>
  );
}
