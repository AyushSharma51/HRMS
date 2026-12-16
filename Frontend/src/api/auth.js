import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

export const loginUser = (credentials) =>
  api.post("/auth/login", credentials);

export const requestPasswordReset = (email) =>
  api.post("/auth/forgot-password", { email });

export const verifyResetOTP = (email, otp) =>
  api.post("/auth/verify-otp", { email, otp });

export const resetPassword = (resetToken, newPassword) =>
  api.post("/auth/reset-password", {
    reset_token: resetToken,
    new_password: newPassword,
  });
