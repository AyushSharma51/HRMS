
import api from "./client";

// Password reset endpoints are not implemented in the backend yet.
// Change to true only after implementing them.
const RESET_API_READY = import.meta.env.VITE_RESET_API_READY === "true";

const TOKEN_KEY = "sofsure_hrms_token";

const endpoints = {
  login: import.meta.env.VITE_AUTH_LOGIN_PATH || "/api/auth/login",
  me: import.meta.env.VITE_AUTH_ME_PATH || "/api/auth/me",
  logout: import.meta.env.VITE_AUTH_LOGOUT_PATH || "",
  forgotPassword:
    import.meta.env.VITE_AUTH_FORGOT_PASSWORD_PATH ||
    "/api/auth/forgot-password",
  verifyOtp:
    import.meta.env.VITE_AUTH_VERIFY_OTP_PATH ||
    "/api/auth/verify-otp",
  resetPassword:
    import.meta.env.VITE_AUTH_RESET_PASSWORD_PATH ||
    "/api/auth/reset-password",
};

function assertResetAvailable() {
  if (!RESET_API_READY) {
    throw new Error(
      "Password reset is not available yet. Please contact your administrator."
    );
  }
}

// ---------------- TOKEN MANAGEMENT ----------------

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
}

// ---------------- AUTHENTICATION API ----------------

export const authApi = {
  // Login using FastAPI OAuth2PasswordRequestForm.
  async login(credentials) {
    const body = new URLSearchParams({
      username: credentials.email.trim().toLowerCase(),
      password: credentials.password,
    });

    const { data } = await api.post(endpoints.login, body, {
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
    });

    const token = data?.access_token || data?.token;

    if (!token) {
      throw new Error("Login failed: the server did not return an access token.");
    }

    setToken(token);

    return data;
  },

  // Fetch currently authenticated user.
  async getSession() {
    const { data } = await api.get(endpoints.me);
    return data;
  },

  // Logout: clear the local session immediately.
  // If a backend logout endpoint is configured, notify the backend too.
  async logout() {
    const token = getToken();

    try {
      if (token && endpoints.logout) {
        await api.post(endpoints.logout);
      }
    } finally {
      clearToken();
    }

    return { success: true };
  },

  // ---------------- PASSWORD RESET ----------------

  async forgotPassword(email) {
    assertResetAvailable();

    const { data } = await api.post(endpoints.forgotPassword, {
      email: email.trim().toLowerCase(),
    });

    return data;
  },

  async verifyOtp(email, otp) {
    assertResetAvailable();

    const { data } = await api.post(endpoints.verifyOtp, {
      email: email.trim().toLowerCase(),
      otp,
    });

    return data;
  },

  async resetPassword(resetToken, password) {
    assertResetAvailable();

    const { data } = await api.post(endpoints.resetPassword, {
      reset_token: resetToken,
      password,
    });

    return data;
  },
};

// ---------------- ERROR HANDLING ----------------

export function getApiError(error) {
  const detail = error?.response?.data?.detail;

  if (typeof detail === "string") {
    return detail;
  }

  if (Array.isArray(detail)) {
    return detail.map((item) => item.msg).join(", ");
  }

  if (error?.request && !error?.response) {
    return "Cannot reach the server. Please try again.";
  }

  return (
    error?.response?.data?.message ||
    error?.message ||
    "Something went wrong. Please try again."
  );
}

// Kept for compatibility with any existing imports.
// Mock authentication is no longer supported.
export const isMockAuthEnabled = false;
