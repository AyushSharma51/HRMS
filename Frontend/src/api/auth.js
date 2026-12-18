import api from "./client";

// Real backend is the default. Set VITE_USE_MOCK_AUTH=true for frontend-only UI testing.
const USE_MOCK_AUTH = import.meta.env.VITE_USE_MOCK_AUTH === "true";
// Backend has no forgot-password / verify-otp / reset-password endpoints yet.
// Set VITE_RESET_API_READY=true once they exist.
const RESET_API_READY = import.meta.env.VITE_RESET_API_READY === "true";

const TOKEN_KEY = "sofsure_hrms_token";
const SESSION_KEY = "sofsure_hrms_demo_session";
const PASSWORD_KEY = "sofsure_hrms_demo_password";
const DEFAULT_EMAIL = "admin@hrms.com";
const DEFAULT_PASSWORD = "Hrms@123";
const DEMO_OTP = "123456";
let pendingResetEmail = "";
let validResetToken = "";

// Backend routers are mounted under /api. If your axios client's baseURL already
// ends with /api, remove the "/api" prefix from these defaults.
const endpoints = {
  login: import.meta.env.VITE_AUTH_LOGIN_PATH || "/api/auth/login",
  me: import.meta.env.VITE_AUTH_ME_PATH || "/api/auth/me",
  // Backend has no logout endpoint (stateless JWT). Leave empty unless one is added.
  logout: import.meta.env.VITE_AUTH_LOGOUT_PATH || "",
  forgotPassword: import.meta.env.VITE_AUTH_FORGOT_PASSWORD_PATH || "/api/auth/forgot-password",
  verifyOtp: import.meta.env.VITE_AUTH_VERIFY_OTP_PATH || "/api/auth/verify-otp",
  resetPassword: import.meta.env.VITE_AUTH_RESET_PASSWORD_PATH || "/api/auth/reset-password",
};

function assertResetAvailable() {
  if (!RESET_API_READY) {
    throw new Error("Password reset is not available yet. Please contact your administrator.");
  }
}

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

    // FastAPI's OAuth2PasswordRequestForm needs form-encoded data, with the email in "username".
    const body = new URLSearchParams({
      username: credentials.email.trim(),
      password: credentials.password,
    });
    const { data } = await api.post(endpoints.login, body, {
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    });
    const token = data?.access_token || data?.token;
    if (!token) throw new Error("Login failed: the server did not return a token.");
    setToken(token);
    return data;
  },

  // Mock returns { user }; the real /auth/me returns the user object directly.
  async getSession() {
    if (USE_MOCK_AUTH) {
      const user = getStoredSession();
      return user ? { user } : null;
    }
    const { data } = await api.get(endpoints.me);
    return data;
  },

  async logout() {
    if (USE_MOCK_AUTH || !endpoints.logout) {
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
    assertResetAvailable();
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
    assertResetAvailable();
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
    assertResetAvailable();
    const { data } = await api.post(endpoints.resetPassword, {
      reset_token: resetToken,
      password,
    });
    return data;
  },
};

export function getApiError(error) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === "string") return detail;
  // FastAPI 422 validation errors come back as a list of { msg }.
  if (Array.isArray(detail)) return detail.map((item) => item.msg).join(", ");
  if (error?.request && !error?.response) return "Cannot reach the server. Please try again.";
  return error?.response?.data?.message
    || error?.message
    || "Something went wrong. Please try again.";
}

export const isMockAuthEnabled = USE_MOCK_AUTH;
export const demoCredentials = { email: DEFAULT_EMAIL, password: DEFAULT_PASSWORD, otp: DEMO_OTP };