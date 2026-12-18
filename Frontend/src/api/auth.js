import api from "./client";

// Temporary frontend-only authentication for UI testing.
// Set VITE_USE_MOCK_AUTH=false when the FastAPI auth endpoints are ready.
const USE_MOCK_AUTH = import.meta.env.VITE_USE_MOCK_AUTH !== "false";
const TOKEN_KEY = "sofsure_hrms_token";
const SESSION_KEY = "sofsure_hrms_demo_session";
const PASSWORD_KEY = "sofsure_hrms_demo_password";
const DEFAULT_EMAIL = "admin@hrms.com";
const DEFAULT_PASSWORD = "Hrms@123";
const DEMO_OTP = "123456";
let pendingResetEmail = "";
let validResetToken = "";

const endpoints = {
  login: import.meta.env.VITE_AUTH_LOGIN_PATH || "/auth/login",
  me: import.meta.env.VITE_AUTH_ME_PATH || "/auth/me",
  logout: import.meta.env.VITE_AUTH_LOGOUT_PATH || "/auth/logout",
  forgotPassword: import.meta.env.VITE_AUTH_FORGOT_PASSWORD_PATH || "/auth/forgot-password",
  verifyOtp: import.meta.env.VITE_AUTH_VERIFY_OTP_PATH || "/auth/verify-otp",
  resetPassword: import.meta.env.VITE_AUTH_RESET_PASSWORD_PATH || "/auth/reset-password",
};

function getDemoPassword() {
  return window.localStorage.getItem(PASSWORD_KEY) || DEFAULT_PASSWORD;
}

function getStoredSession() {
  try {
    return JSON.parse(window.localStorage.getItem(SESSION_KEY) || "null");
  } catch {
    return null;
  }
}

export function getToken() {
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (!token) {
    clearToken();
    return;
  }
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(SESSION_KEY);
}

export const authApi = {
  async login(credentials) {
    if (USE_MOCK_AUTH) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      const email = credentials.email.trim().toLowerCase();
      if (email !== DEFAULT_EMAIL || credentials.password !== getDemoPassword()) {
        throw new Error("Invalid demo email or password. Use the credentials shown below.");
      }
      const data = {
        token: "demo-hrms-token",
        user: {
          id: "EMP-001",
          email: DEFAULT_EMAIL,
          fullName: "Demo Administrator",
          name: "Demo Administrator",
          role: "HR",
        },
      };
      setToken(data.token);
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(data.user));
      return data;
    }
    const { data } = await api.post(endpoints.login, credentials);
    const token = data?.access_token || data?.token;
    if (token) {
      setToken(token);
    }
    return data;
  },
  async getSession() {
    if (USE_MOCK_AUTH) {
      const user = getStoredSession();
      return user ? { user } : null;
    }
    const { data } = await api.get(endpoints.me);
    return data;
  },
  async logout() {
    if (USE_MOCK_AUTH) {
      clearToken();
      return { success: true };
    }
    try {
      return await api.post(endpoints.logout);
    } finally {
      clearToken();
    }
  },
  async forgotPassword(email) {
    if (USE_MOCK_AUTH) {
      const normalizedEmail = email.trim().toLowerCase();
      if (normalizedEmail !== DEFAULT_EMAIL) throw new Error(`No demo account exists for ${email}. Use ${DEFAULT_EMAIL}.`);
      pendingResetEmail = normalizedEmail;
      return { success: true, message: `Demo OTP: ${DEMO_OTP}` };
    }
    const { data } = await api.post(endpoints.forgotPassword, { email });
    return data;
  },
  async verifyOtp(email, otp) {
    if (USE_MOCK_AUTH) {
      if (email.trim().toLowerCase() !== pendingResetEmail || otp !== DEMO_OTP) {
        throw new Error(`Invalid demo OTP. Enter ${DEMO_OTP}.`);
      }
      validResetToken = `demo-reset-${Date.now()}`;
      return { reset_token: validResetToken };
    }
    const { data } = await api.post(endpoints.verifyOtp, { email, otp });
    return data;
  },
  async resetPassword(resetToken, password) {
    if (USE_MOCK_AUTH) {
      if (!validResetToken || resetToken !== validResetToken) throw new Error("This demo reset session has expired. Start again from Forgot password.");
      window.localStorage.setItem(PASSWORD_KEY, password);
      validResetToken = "";
      pendingResetEmail = "";
      return { success: true };
    }
    const { data } = await api.post(endpoints.resetPassword, {
      reset_token: resetToken,
      password,
    });
    return data;
  },
};

export function getApiError(error) {
  return error?.response?.data?.detail
    || error?.response?.data?.message
    || error?.message
    || "Something went wrong. Please try again.";
}

export const isMockAuthEnabled = USE_MOCK_AUTH;
export const demoCredentials = { email: DEFAULT_EMAIL, password: DEFAULT_PASSWORD, otp: DEMO_OTP };