
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { authApi, getApiError } from "../../api/auth";
import "./VerifyOTPForm.css";

export default function VerifyOTPForm({
  email,
  challengeToken,
  onVerify,
  onBack,
}) {
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [backupCode, setBackupCode] = useState("");
  const [useBackupCode, setUseBackupCode] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const inputRefs = useRef([]);

  const handleChange = (index, value) => {
    const digit = value.replace(/\D/g, "").slice(-1);

    const updatedOtp = [...otp];
    updatedOtp[index] = digit;
    setOtp(updatedOtp);
    setError("");

    if (digit && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (event) => {
    event.preventDefault();

    const pastedValue = event.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);

    if (!pastedValue) return;

    const updatedOtp = [...otp];

    pastedValue.split("").forEach((digit, index) => {
      updatedOtp[index] = digit;
    });

    setOtp(updatedOtp);

    const nextIndex = Math.min(pastedValue.length, 5);
    inputRefs.current[nextIndex]?.focus();

    setError("");
  };

  const handleKeyDown = (index, event) => {
    if (
      event.key === "Backspace" &&
      !otp[index] &&
      index > 0
    ) {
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
    setError("");

    if (useBackupCode && !backupCode.trim()) {
      setError("Please enter your backup code.");
      return;
    }

    if (!useBackupCode && otp.some((digit) => !digit)) {
      setError("Please enter the complete 6-digit verification code.");
      return;
    }

    setSubmitting(true);

    try {
      const data = useBackupCode
        ? await authApi.verifyForgotPasswordBackup(
            challengeToken,
            backupCode.trim()
          )
        : await authApi.verifyPasswordChange(
            otp.join(""),
            challengeToken
          );

      const passwordChangeToken =
        data?.password_change_token;

      if (!passwordChangeToken) {
        throw new Error(
          "Verification failed. Please try again."
        );
      }

      onVerify(passwordChangeToken);
    } catch (err) {
      setError(
        !challengeToken
          ? "The verification code is invalid or expired. Please try again."
          : getApiError(err)
      );

      setSubmitting(false);
    }
  };

  return (
    <div className="auth-form-container">
      <button
        type="button"
        className="auth-back-button"
        onClick={onBack}
        disabled={submitting}
      >
        <ArrowLeft size={16} />
        Back
      </button>

      <div className="auth-form-header">
        <h2>Verify your identity</h2>

        <p>
          Enter the verification code from Microsoft
          Authenticator for <strong>{email}</strong>.
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        {!useBackupCode ? (
          <>
            <div className="otp-inputs">
              {otp.map((digit, index) => (
                <input
                  key={index}
                  ref={(element) => {
                    inputRefs.current[index] = element;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={1}
                  value={digit}
                  disabled={submitting}
                  onChange={(event) =>
                    handleChange(index, event.target.value)
                  }
                  onKeyDown={(event) =>
                    handleKeyDown(index, event)
                  }
                  onPaste={handlePaste}
                  aria-label={`Verification digit ${index + 1}`}
                />
              ))}
            </div>

            <p className="auth-helper">
              Open Microsoft Authenticator and enter
              the current 6-digit code.
            </p>
          </>
        ) : (
          <div className="auth-form-group">
            <label htmlFor="backupCode">
              Backup code
            </label>

            <input
              id="backupCode"
              type="text"
              value={backupCode}
              onChange={(event) => {
                setBackupCode(event.target.value);
                setError("");
              }}
              placeholder="Enter your backup code"
              autoComplete="off"
              disabled={submitting}
            />

            <p className="auth-helper">
              Enter one of the unused backup codes you
              saved when setting up two-factor authentication.
            </p>
          </div>
        )}

        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        <button
          type="submit"
          className="auth-submit-button"
          disabled={submitting}
        >
          {submitting ? (
            "Verifying..."
          ) : (
            <>
              Verify and continue
              <ArrowRight size={16} />
            </>
          )}
        </button>
      </form>

      <div className="auth-helper">
        {useBackupCode ? (
          <button
            type="button"
            className="auth-text-button"
            onClick={() => {
              setUseBackupCode(false);
              setBackupCode("");
              setError("");
            }}
            disabled={submitting}
          >
            Use authenticator code instead
          </button>
        ) : (
          <button
            type="button"
            className="auth-text-button"
            onClick={() => {
              setUseBackupCode(true);
              setOtp(["", "", "", "", "", ""]);
              setError("");
            }}
            disabled={submitting}
          >
            Use a backup code instead
          </button>
        )}
      </div>
    </div>
  );
}
