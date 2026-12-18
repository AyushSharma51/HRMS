
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { authApi, getApiError } from "../../api/auth";
import "./VerifyOTPForm.css";

export default function VerifyOTPForm({ email, onVerify, onBack }) {
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const inputRefs = useRef([]);

  const handleChange = (index, value) => {
    const digits = value.replace(/\D/g, "");

    if (!digits) {
      const updated = [...otp];
      updated[index] = "";
      setOtp(updated);
      setError("");
      return;
    }

    const updated = [...otp];
    const pastedDigits = digits.slice(0, 6 - index);

    pastedDigits.split("").forEach((digit, offset) => {
      updated[index + offset] = digit;
    });

    setOtp(updated);
    setError("");

    const nextIndex = Math.min(index + pastedDigits.length, 5);
    inputRefs.current[nextIndex]?.focus();
  };

  const handleKeyDown = (index, event) => {
    if (event.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }

    if (event.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }

    if (event.key === "ArrowRight" && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (otp.some((digit) => !digit)) {
      setError("Please enter the complete 6-digit OTP.");
      return;
    }

    setError("");
    setSubmitting(true);

    try {
      const data = await authApi.verifyOtp(email, otp.join(""));

      const resetToken = data?.reset_token ?? data?.token;

      if (!resetToken) {
        throw new Error("The server did not return a valid reset token.");
      }

      onVerify(resetToken);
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
        <ArrowLeft size={17} /> Back
      </button>

      <div className="auth-heading">
        <span className="auth-eyebrow">VERIFY YOUR IDENTITY</span>
        <h1>Check your email</h1>
        <p>
          Enter the 6-digit verification code sent to{" "}
          <strong>{email}</strong>.
        </p>
      </div>

      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="otp-inputs">
          {otp.map((digit, index) => (
            <input
              key={index}
              ref={(element) => {
                inputRefs.current[index] = element;
              }}
              type="text"
              inputMode="numeric"
              autoComplete={index === 0 ? "one-time-code" : "off"}
              maxLength={6}
              aria-label={`OTP digit ${index + 1}`}
              value={digit}
              onChange={(event) =>
                handleChange(index, event.target.value)
              }
              onKeyDown={(event) => handleKeyDown(index, event)}
              disabled={submitting}
            />
          ))}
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
          <span>{submitting ? "Verifying…" : "Verify code"}</span>
          {!submitting && <ArrowRight size={18} />}
        </button>
      </form>

      <p className="auth-helper">
        Didn't receive a code? Resend will be available soon.
      </p>
    </div>
  );
}
