import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { authApi, clearToken, getToken } from "../../api/auth";

const AuthContext = createContext(null);

// Mock getSession returns { user }; the real /auth/me returns the user directly.
const toUser = (data) => data?.user ?? data ?? null;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Restore the session on page load.
  useEffect(() => {
    let cancelled = false;

    async function restore() {
      if (!getToken()) {
        setIsLoading(false);
        return;
      }
      try {
        const data = await authApi.getSession();
        if (!cancelled) setUser(toUser(data));
      } catch {
        clearToken();
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    restore();
    return () => {
      cancelled = true;
    };
  }, []);

  // Throws on failure; the caller shows the message with getApiError(error).
  const login = useCallback(async (email, password) => {
    await authApi.login({ email, password });
    try {
      setUser(toUser(await authApi.getSession()));
    } catch (error) {
      clearToken();
      throw error;
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, isAuthenticated: !!user, isLoading, login, logout }),
    [user, isLoading, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}