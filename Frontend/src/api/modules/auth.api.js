
import api from "../client";

const RESET_API_READY = import.meta.env.VITE_RESET_API_READY === "true";

const TOKEN_KEY = "sofsure_hrms_token";

const endpoints = {
  login: import.meta.env.VITE_AUTH_LOGIN_PATH || "/api/auth/login",
  me: import.meta.env.VITE_AUTH_ME_PATH || "/api/auth/me",
  logout: import.meta.env.VITE_AUTH_LOGOUT_PATH || "",

  forgotPassword:
    import.meta.env.VITE_AUTH_FORGOT_PASSWORD_PATH ||
    "/api/auth/forgot-password",

  verifyPasswordChange:
    "/api/auth/verify-password-change",

  verifyBackupCode:
    "/api/auth/forgot-password/verify-backup",

  setPassword:
    "/api/auth/set-password",

  setupTotp:
    import.meta.env.VITE_AUTH_TOTP_SETUP_PATH ||
    "/api/auth/totp/setup",

  verifyTotpSetup:
    import.meta.env.VITE_AUTH_TOTP_VERIFY_SETUP_PATH ||
    "/api/auth/totp/verify-setup",
};

function assertResetAvailable() {
  if (!RESET_API_READY) {
    throw new Error(
      "Password reset is not available yet. Please contact your administrator."
    );
  }
}

// TOKEN MANAGEMENT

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

// AUTHENTICATION API

export const authApi = {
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
      throw new Error(
        "Login failed: the server did not return an access token."
      );
    }

    setToken(token);

    return data;
  },

  async getSession() {
    const { data } = await api.get(endpoints.me);
    return data;
  },

  // TOTP AUTHENTICATOR SETUP

  async setupTotp() {
    const { data } = await api.post(endpoints.setupTotp);
    return data;
  },

  async verifyTotpSetup(code) {
    await api.post(endpoints.verifyTotpSetup, { code });
  },

  // LOGOUT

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

  // PASSWORD RECOVERY

  async forgotPassword(email) {
    assertResetAvailable();

    const { data } = await api.post(
      endpoints.forgotPassword,
      {
        email: email.trim().toLowerCase(),
      },
      {
        skipAuth: true,
      }
    );

    return data;
  },

  async verifyPasswordChange(code, challengeToken) {
    assertResetAvailable();

    const { data } = await api.post(
      endpoints.verifyPasswordChange,
      {
        code,
        challenge_token: challengeToken,
      },
      {
        skipAuth: true,
      }
    );

    return data;
  },

  async verifyForgotPasswordBackup(challengeToken, code) {
    assertResetAvailable();

    const { data } = await api.post(
      endpoints.verifyBackupCode,
      {
        challenge_token: challengeToken,
        code: code.trim().toUpperCase(),
      },
      {
        skipAuth: true,
      }
    );

    return data;
  },

  async setPassword(passwordChangeToken, newPassword) {
    assertResetAvailable();

    const { data } = await api.post(
      endpoints.setPassword,
      {
        password_change_token: passwordChangeToken,
        new_password: newPassword,
      },
      {
        skipAuth: true,
      }
    );

    return data;
  },
};

export const isMockAuthEnabled = false;
