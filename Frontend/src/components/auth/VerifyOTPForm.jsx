
import { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  KeyRound,
} from "lucide-react";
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

  // OTP INPUT HANDLING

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

    const updatedOtp = ["", "", "", "", "", ""];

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

  // FORM SUBMISSION

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (useBackupCode && !backupCode.trim()) {
      setError("Please enter your backup code.");
      return;
    }

    if (!useBackupCode && otp.some((digit) => !digit)) {
      setError(
        "Please enter the complete 6-digit verification code."
      );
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

  // UI

  return (
    <div className="auth-form-container verify-otp-form">

      {/* HEADER */}

      <div className="verify-header">

        {/* Icon left and Back button right */}

        <div className="verify-header-top">

          <div className="verify-icon">
            {useBackupCode ? (
              <KeyRound size={22} />
            ) : (
              <ShieldCheck size={22} />
            )}
          </div>

          <button
            type="button"
            className="verify-back-button"
            onClick={onBack}
            disabled={submitting}
          >
            <ArrowLeft size={17} />
            Back
          </button>

        </div>

        <h2>Verify your identity</h2>

        <p>
          {useBackupCode
            ? "Enter one of your saved backup codes to securely verify your identity."
            : "Enter the verification code from Microsoft Authenticator to continue."}
        </p>

        <div className="verify-email">
          {email}
        </div>

      </div>

      {/* VERIFICATION FORM */}

      <form
        onSubmit={handleSubmit}
        className="verify-form"
      >

        {!useBackupCode ? (
          <>

            <label className="verify-field-label">
              Authentication code
            </label>

            <div className="verify-otp-inputs">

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
                  className="verify-otp-input"
                />
              ))}

            </div>

            <p className="verify-helper-text">
              Open Microsoft Authenticator and enter
              the current 6-digit code.
            </p>

          </>
        ) : (

          <div className="verify-backup-group">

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
              className="verify-backup-input"
            />

            <p className="verify-helper-text">
              Enter one of the unused backup codes
              you saved when setting up two-factor authentication.
            </p>

          </div>

        )}

        {/* ERROR MESSAGE */}

        {error && (
          <div className="verify-error" role="alert">
            {error}
          </div>
        )}

        {/* VERIFY BUTTON */}

        <button
          type="submit"
          className="verify-submit-button"
          disabled={submitting}
        >
          {submitting ? (
            <>
              <span className="verify-spinner" />
              Verifying...
            </>
          ) : (
            <>
              Verify and continue
              <ArrowRight size={18} />
            </>
          )}
        </button>

      </form>

      {/* ALTERNATIVE VERIFICATION */}

      <div className="verify-alternative">

        <div className="verify-divider">
          <span>OR</span>
        </div>

        <button
          type="button"
          className="verify-alternative-button"
          onClick={() => {
            setUseBackupCode(!useBackupCode);
            setBackupCode("");
            setOtp(["", "", "", "", "", ""]);
            setError("");
          }}
          disabled={submitting}
        >
          {useBackupCode ? (
            <>
              <ShieldCheck size={18} />
              Use authenticator code instead
            </>
          ) : (
            <>
              <KeyRound size={18} />
              Use a backup code instead
            </>
          )}
        </button>

      </div>

    </div>
  );
}
