import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { authApi, getApiError } from "../../api/auth";
import "./ForgotPasswordForm.css";

export default function ForgotPasswordForm({ onSubmitEmail, onBack }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function handleSubmit(event) {
    event.preventDefault(); setError(""); setBusy(true);
    try { await authApi.forgotPassword(email.trim()); onSubmitEmail(email.trim()); }
    catch (requestError) { setError(getApiError(requestError)); }
    finally { setBusy(false); }
  }
  return (
    <div className="auth-content">
      <button type="button" className="auth-back-button" onClick={onBack}><ArrowLeft size={17} /> Back to login</button>
      <div className="auth-heading"><span className="auth-eyebrow">ACCOUNT RECOVERY</span><h1>Forgot password?</h1><p>Enter your registered work email. We'll send you a verification code.</p><p className="auth-demo-hint">Demo mode: use <strong>admin@hrms.com</strong>. The test OTP is <strong>123456</strong>.</p></div>
      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="form-field"><label htmlFor="recovery-email">Work email</label><input id="recovery-email" type="email" placeholder="name@company.com" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required /></div>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="submit" className="auth-submit" disabled={busy}><span>{busy ? "Sending code…" : "Continue"}</span><ArrowRight size={18} /></button>
      </form>
    </div>
  );
}
