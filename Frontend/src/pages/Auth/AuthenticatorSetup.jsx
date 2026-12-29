
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck, Copy, RefreshCw } from "lucide-react";

import { useAuth } from "../../components/auth/AuthContext";
import { authApi, getApiError } from "../../api/auth";
import "./AuthenticatorSetup.css";

export default function AuthenticatorSetup() {
  const navigate = useNavigate();
  const { completeTotpSetup } = useAuth();

  const [setup, setSetup] = useState(null);
  const [code, setCode] = useState("");
  const [savedBackupCodes, setSavedBackupCodes] = useState(false);
  const [loadingSetup, setLoadingSetup] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");

  const generateSetup = async () => {
    setError("");
    setLoadingSetup(true);

    try {
      const result = await authApi.setupTotp();
      setSetup(result);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoadingSetup(false);
    }
  };

  const handleVerify = async (event) => {
    event.preventDefault();
    setError("");

    if (!setup) {
      setError("Please generate your authenticator setup first.");
      return;
    }

    if (!savedBackupCodes) {
      setError("Please confirm that you have saved your backup codes.");
      return;
    }

    if (!/^\d{6}$/.test(code)) {
      setError("Enter the six-digit code from your authenticator app.");
      return;
    }

    setVerifying(true);

    try {
      await authApi.verifyTotpSetup(code);
      await completeTotpSetup();

      // Clear temporary enrollment data after successful verification.
      setSetup(null);
      setCode("");
      setSavedBackupCodes(false);

      navigate("/", { replace: true });
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setVerifying(false);
    }
  };

  const qrCode = setup?.qr_code_base64
    ? setup.qr_code_base64.startsWith("data:")
      ? setup.qr_code_base64
      : `data:image/png;base64,${setup.qr_code_base64}`
    : "";

  const copySecret = async () => {
    if (!setup?.secret) return;

    try {
      await navigator.clipboard.writeText(setup.secret);
    } catch {
      setError("Unable to copy the secret. Please select and copy it manually.");
    }
  };

  return (
    <main className="auth-page authenticator-page">
      <section className="auth-content authenticator-card">
        <div className="auth-heading">
          <span className="auth-eyebrow">ACCOUNT SECURITY</span>
          <div className="auth-security-icon">
            <ShieldCheck size={28} />
          </div>
          <h1>Set up your authenticator</h1>
          <p>
            Secure your Sofsure HRMS account by connecting an authenticator
            app before continuing.
          </p>
        </div>

        {!setup ? (
          <div className="auth-form">
            <p className="auth-info">
              You'll need an authenticator app, such as Google Authenticator
              or Microsoft Authenticator.
            </p>

            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}

            <button
              type="button"
              className="auth-submit"
              onClick={generateSetup}
              disabled={loadingSetup}
            >
              <span>
                {loadingSetup ? "Preparing setup…" : "Generate setup QR code"}
              </span>
              {!loadingSetup && <ShieldCheck size={18} />}
            </button>
          </div>
        ) : (
          <form className="auth-form" onSubmit={handleVerify}>
            <div className="auth-setup-section">
              <h2>1. Scan this QR code</h2>
              <p>
                Open your authenticator app and scan the QR code below.
              </p>

              {qrCode && (
                <div className="auth-qr-wrapper">
                    <img
                    src={qrCode}
                    alt="Scan this QR code with your authenticator app"
                    />
                </div>
                )}

              <p className="auth-muted">
                Can't scan the QR code? Enter this setup key manually.
              </p>

              <div className="auth-secret-row">
                <code>{setup.secret}</code>
                <button
                  type="button"
                  className="auth-icon-button"
                  onClick={copySecret}
                  aria-label="Copy setup secret"
                  title="Copy setup secret"
                >
                  <Copy size={17} />
                </button>
              </div>
            </div>

            <div className="auth-setup-section">
              <h2>2. Save your backup codes</h2>
              <p>
                Keep these codes somewhere safe. Each code can be used once
                if you lose access to your authenticator.
              </p>

              <div className="auth-backup-codes">
                {setup.backup_codes?.map((backupCode, index) => (
                  <code key={`${backupCode}-${index}`}>
                    {backupCode}
                  </code>
                ))}
              </div>

              <label className="auth-checkbox">
                <input
                  type="checkbox"
                  checked={savedBackupCodes}
                  onChange={(event) =>
                    setSavedBackupCodes(event.target.checked)
                  }
                />
                <span>I have saved my backup codes somewhere safe.</span>
              </label>
            </div>

            <div className="auth-setup-section">
              <h2>3. Verify your authenticator</h2>
              <p>
                Enter the six-digit code currently displayed in your
                authenticator app.
              </p>

              <input
                className="auth-totp-input"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                value={code}
                onChange={(event) =>
                  setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                }
                maxLength={6}
                pattern="[0-9]{6}"
                aria-label="Six-digit authenticator code"
                required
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
              disabled={verifying || !savedBackupCodes || code.length !== 6}
            >
              <span>
                {verifying ? "Verifying…" : "Verify and continue"}
              </span>
              {!verifying && <ShieldCheck size={18} />}
            </button>

            <button
              type="button"
              className="auth-secondary-button"
              onClick={generateSetup}
              disabled={loadingSetup || verifying}
            >
              <RefreshCw size={15} />
              {loadingSetup ? "Generating…" : "Generate a new setup"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
