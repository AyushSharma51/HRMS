
import { useState } from "react";

import LoginForm from "../components/LoginForm";
import ForgotPasswordForm from "../components/ForgotPasswordForm";
import VerifyOTPForm from "../components/VerifyOTPForm";
import ResetPasswordForm from "../components/ResetPasswordForm";
import logo from "../../../assets/images/logo.png";

import "../styles/Login.css";
import "../styles/AuthForms.css";

export default function Login() {
  const [currentScreen, setCurrentScreen] = useState("login");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  const goToLogin = () => {
    setCurrentScreen("login");
    setMessage("");
  };

  const handleForgotPassword = () => {
    setMessage("");
    setCurrentScreen("forgot-password");
  };

  const handleEmailSubmit = (registeredEmail) => {
    setEmail(registeredEmail);
    setMessage("");
    // Connect the forgot-password API here later.
    setCurrentScreen("verify-otp");
  };

  const handleOTPVerified = () => {
    setMessage("");
    // Connect OTP verification API here later.
    setCurrentScreen("reset-password");
  };

  const handlePasswordReset = () => {
    setMessage("Password reset API is not connected yet.");
  };

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand">
        <img src={logo} alt="Sofsure Logo" />
        </div>

        {currentScreen === "login" && (
          <LoginForm onForgotPassword={handleForgotPassword} />
        )}

        {currentScreen === "forgot-password" && (
          <ForgotPasswordForm
            onSubmitEmail={handleEmailSubmit}
            onBack={goToLogin}
          />
        )}

        {currentScreen === "verify-otp" && (
          <VerifyOTPForm
            email={email}
            onVerify={handleOTPVerified}
            onBack={() => setCurrentScreen("forgot-password")}
          />
        )}

        {currentScreen === "reset-password" && (
          <ResetPasswordForm
            onSubmit={handlePasswordReset}
            onBack={goToLogin}
          />
        )}

        {message && <p className="auth-message">{message}</p>}

        <div className="auth-footer">
          <span>Secure access for authorized personnel</span>
        </div>
      </section>

      <div className="auth-copyright">
        © {new Date().getFullYear()} HRMS. All rights reserved.
      </div>
    </main>
  );
}
