import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  authApi,
  clearToken,
  getToken,
} from "../../api/auth";

const AuthContext = createContext(null);

// FastAPI /auth/me returns the user object directly.
const toUser = (data) => data?.user ?? data ?? null;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Restore the authenticated session when the application loads.
  useEffect(() => {
    let cancelled = false;

    const restoreSession = async () => {
      const token = getToken();

      if (!token) {
        setIsLoading(false);
        return;
      }

      try {
        const data = await authApi.getSession();

        if (!cancelled) {
          const authenticatedUser = toUser(data);

          if (!authenticatedUser) {
            clearToken();
            setUser(null);
          } else {
            setUser(authenticatedUser);
          }
        }
      } catch (error) {
        const status = error?.response?.status;

        if (status === 401 || status === 403) {
          clearToken();
          if (!cancelled) {
            setUser(null);
          }
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    restoreSession();

    return () => {
      cancelled = true;
    };
  }, []);

  // Authenticate using the FastAPI backend.
  const login = useCallback(async (email, password) => {
    setIsLoading(true);

    try {
      // Login stores the JWT in localStorage.
      await authApi.login({ email, password });

      // Verify the token and retrieve the authenticated user.
      const data = await authApi.getSession();
      const authenticatedUser = toUser(data);

      if (!authenticatedUser) {
        throw new Error("Unable to retrieve your user session.");
      }

      setUser(authenticatedUser);

      return authenticatedUser;
    } catch (error) {
      clearToken();
      setUser(null);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Close the frontend session and clear authentication state.
    const logout = useCallback(async () => {
    try {
        await authApi.logout();
    } finally {
        clearToken();
        setUser(null);
    }
    }, []);

    
  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      login,
      logout,
    }),
    [user, isLoading, login, logout]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

// Custom hook for accessing authentication throughout the application.
export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }

  return context;
}