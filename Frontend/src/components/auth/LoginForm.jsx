import { useState } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { getApiError } from "../../api/auth";
import { useAuth } from "../../context/AuthContext";
import "./LoginForm.css";

export default function LoginForm({ onForgotPassword }) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      await signIn({ email: email.trim(), password });
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-content">
      <div className="auth-heading">
        <span className="auth-eyebrow">WELCOME BACK</span>
        <h1>Sign in to your account</h1>
        <p>Enter your work credentials to continue.</p>
      </div>
      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="form-field">
          <label htmlFor="login-email">Work email</label>
          <input id="login-email" type="email" placeholder="name@company.com" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" required />
        </div>
        <div className="form-field">
          <div className="password-label-row">
            <label htmlFor="login-password">Password</label>
            <button type="button" className="auth-text-button" onClick={onForgotPassword}>Forgot password?</button>
          </div>
          <div className="password-input-wrap">
            <input id="login-password" type={showPassword ? "text" : "password"} placeholder="Enter your password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
            <button type="button" className="password-toggle" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={isSubmitting}>
          <span>{isSubmitting ? "Signing in…" : "Sign in"}</span><ArrowRight size={18} />
        </button>
      </form>
      <div className="auth-demo-credentials">
        <strong>Temporary demo login</strong>
        <span>Email: <b>admin@hrms.com</b></span>
        <span>Password: <b>Hrms@123</b></span>
      </div>
      <div className="auth-access-note"><span className="auth-status-dot" />Demo mode · no backend connection</div>
    </div>
  );
}
