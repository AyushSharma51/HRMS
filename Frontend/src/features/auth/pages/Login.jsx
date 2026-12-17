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

  const goToLogin = () => {
    setCurrentScreen("login");
  };

  return (
    <main className="auth-page">
      <section className="auth-card">

        <div className="auth-brand">
        <img src={logo} alt="SofSure Logo" />
        </div>

        {currentScreen === "login" && (
          <LoginForm
            onForgotPassword={() =>
              setCurrentScreen("forgot-password")
            }
          />
        )}

        {currentScreen === "forgot-password" && (
          <ForgotPasswordForm
            onSubmitEmail={(registeredEmail) => {
              setEmail(registeredEmail);
              setCurrentScreen("verify-otp");
            }}
            onBack={goToLogin}
          />
        )}

        {currentScreen === "verify-otp" && (
          <VerifyOTPForm
            email={email}
            onVerify={() => setCurrentScreen("reset-password")}
            onBack={() => setCurrentScreen("forgot-password")}
          />
        )}

        {currentScreen === "reset-password" && (
          <ResetPasswordForm
            onSubmit={() => {
              setCurrentScreen("login");
            }}
            onBack={goToLogin}
          />
        )}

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
