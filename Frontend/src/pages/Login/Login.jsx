import sofsureBlackLogo from "../../assets/images/sofsure-black-logo.PNG";
import sofsureWhiteLogo from "../../assets/images/sofsure-white-logo.PNG";
import { useState } from "react";
import { Navigate } from "react-router-dom";

import { useAuth } from "../../components/auth/AuthContext";
import LoginForm from "../../components/auth/LoginForm";
import ForgotPasswordForm from "../../components/auth/ForgotPasswordForm";
import VerifyOTPForm from "../../components/auth/VerifyOTPForm";
import ResetPasswordForm from "../../components/auth/ResetPasswordForm";
import "../../components/auth/LoginForm.css";
import "./Login.css";

// Decorative line art for the welcome panel.
const LINES = Array.from(
  { length: 38 },
  (_, i) =>
    `M-50 ${340 + i * 7} C185 ${690 + i * 4} 290 ${
      100 + i * 15
    } 700 ${340 + i * 2}`,
);

export default function Login() {
  const { isAuthenticated, isLoading } = useAuth();

  const [screen, setScreen] = useState("login");
  const [email, setEmail] = useState("");
  const [challengeToken, setChallengeToken] = useState(null);
  const [passwordChangeToken, setPasswordChangeToken] = useState("");

  // Preserve the existing initial session-check behavior.
  const [sessionChecked, setSessionChecked] = useState(!isLoading);

  if (!isLoading && !sessionChecked) {
    setSessionChecked(true);
  }

  const goToLogin = () => {
    setScreen("login");
    setEmail("");
    setChallengeToken(null);
    setPasswordChangeToken("");
  };

  if (!sessionChecked) {
    return (
      <main className="entry auth-page">
        <p className="auth-loading">Checking your session…</p>
      </main>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return (
    <main className="entry auth-page">
      <div className="entry-panel">
        <div className="welcome-art">
          <div className="login-brand">
            <img
              className="login-logo-light"
              src={sofsureBlackLogo}
              alt="Sofsure"
            />
            <img
              className="login-logo-dark"
              src={sofsureWhiteLogo}
              alt="Sofsure"
            />
          </div>

          <div className="welcome-copy">
            <small>PEOPLE WORKSPACE</small>
            <h2>
              Your workday
              <br />
              starts here.
            </h2>
          </div>

          <svg
            viewBox="0 0 620 680"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {LINES.map((d) => (
              <path key={d} d={d} />
            ))}
          </svg>
        </div>

        <section className="signin">
          {screen === "login" && (
            <LoginForm onForgotPassword={() => setScreen("forgot-password")} />
          )}

          {screen === "forgot-password" && (
            <ForgotPasswordForm
              onSubmitEmail={(value, token) => {
                setEmail(value);
                setChallengeToken(token);
                setScreen("verify-otp");
              }}
              onBack={goToLogin}
            />
          )}

          {screen === "verify-otp" && (
            <VerifyOTPForm
              email={email}
              challengeToken={challengeToken}
              onVerify={(token) => {
                setPasswordChangeToken(token);
                setScreen("reset-password");
              }}
              onBack={() => setScreen("forgot-password")}
            />
          )}

          {screen === "reset-password" && (
            <ResetPasswordForm
              passwordChangeToken={passwordChangeToken}
              onSuccess={goToLogin}
              onBack={() => setScreen("verify-otp")}
            />
          )}

          <p className="entry-note">Secure access for authorized personnel</p>
        </section>
      </div>
    </main>
  );
}
