import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { authApi, getApiError } from "../../api/auth";
import "./VerifyOTPForm.css";

export default function VerifyOTPForm({ email, onVerify, onBack }) {
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRefs = useRef([]);

  function handleChange(index, value) {
    const digits = value.replace(/\D/g, "");
    const next = [...otp];
    if (!digits) next[index] = "";
    else digits.slice(0, 6 - index).split("").forEach((digit, offset) => { next[index + offset] = digit; });
    setOtp(next); setError("");
    if (digits) inputRefs.current[Math.min(index + digits.length, 5)]?.focus();
  }
  function handleKeyDown(index, event) {
    if (event.key === "Backspace" && !otp[index] && index > 0) inputRefs.current[index - 1]?.focus();
    if (event.key === "ArrowLeft" && index > 0) inputRefs.current[index - 1]?.focus();
    if (event.key === "ArrowRight" && index < 5) inputRefs.current[index + 1]?.focus();
  }
  async function handleSubmit(event) {
    event.preventDefault(); setError("");
    if (otp.some((digit) => !digit)) { setError("Please enter the complete 6-digit OTP."); return; }
    setBusy(true);
    try {
      const result = await authApi.verifyOtp(email, otp.join(""));
      const resetToken = result?.reset_token ?? result?.resetToken;
      if (!resetToken) throw new Error("The verification response did not include a password reset token. Please contact your administrator.");
      onVerify(resetToken);
    } catch (requestError) { setError(getApiError(requestError)); }
    finally { setBusy(false); }
  }
  return (
    <div className="auth-content">
      <button type="button" className="auth-back-button" onClick={onBack}><ArrowLeft size={17} /> Back</button>
      <div className="auth-heading"><span className="auth-eyebrow">VERIFY YOUR IDENTITY</span><h1>Check your email</h1><p>Enter the 6-digit verification code sent to <strong>{email}</strong>.</p></div>
      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="otp-inputs">{otp.map((digit, index) => <input key={index} ref={(element) => { inputRefs.current[index] = element; }} type="text" inputMode="numeric" autoComplete={index === 0 ? "one-time-code" : "off"} maxLength={6} aria-label={`OTP digit ${index + 1}`} value={digit} onChange={(event) => handleChange(index, event.target.value)} onKeyDown={(event) => handleKeyDown(index, event)} />)}</div>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="submit" className="auth-submit" disabled={busy}><span>{busy ? "Verifying…" : "Verify code"}</span><ArrowRight size={18} /></button>
      </form>
      <p className="auth-helper">Didn't receive a code? Go back and request another verification email.</p>
    </div>
  );
}
