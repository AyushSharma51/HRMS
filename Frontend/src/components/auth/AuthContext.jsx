
import { queryClient } from "../../api/queryClient";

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

import { employeeApi } from "../../api/modules/employee.api";
import { designationApi } from "../../api/modules/designation.api";
import { payrollApi } from "../../api/modules/payroll.api";
import { attendanceApi } from "../../api/modules/attendance.api";
import { noticeApi } from "../../api/modules/notice.api";

import { holidaysQueryOptions } from "../../hooks/useHolidays";

const AuthContext = createContext(null);

const toUser = (data) => data?.user ?? data ?? null;

function toList(payload, key) {
  if (Array.isArray(payload)) return payload;
  if (key && Array.isArray(payload?.[key])) return payload[key];
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
}

function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getCurrentWeekRange() {
  const today = new Date();
  const start = new Date(today);
  const end = new Date(today);

  const day = (today.getDay() + 6) % 7;

  start.setDate(today.getDate() - day);
  end.setDate(start.getDate() + 6);

  return {
    from: localDateString(start),
    to: localDateString(end),
  };
}

const DEFAULT_NOTICE_PARAMS = {
  page: 1,
  page_size: 10,
  search: "",
  category: "all",
  audience_type: "all",
  sort_by: "created_at",
  sort_order: "desc",
};

function preloadUserData(authenticatedUser) {
  if (!authenticatedUser) return;

  const employeeId = authenticatedUser.employee_id;
  const role = String(authenticatedUser.role || "").toLowerCase();

  const isHrOrAdmin = ["hr", "admin"].includes(role);

  const tasks = [];

  tasks.push(
    queryClient.prefetchQuery(holidaysQueryOptions())
  );

  tasks.push(
    queryClient.prefetchQuery({
      queryKey: ["notices", DEFAULT_NOTICE_PARAMS],
      queryFn: () => noticeApi.getNotices(DEFAULT_NOTICE_PARAMS),
      staleTime: 60 * 1000,
    })
  );

  if (employeeId) {
    // Shared profile data is used by RootLayout, Header, and Profile.
    tasks.push(
      queryClient.prefetchQuery({
        queryKey: ["employees", "detail", employeeId],
        queryFn: () => employeeApi.getEmployee(employeeId),
        staleTime: 5 * 60 * 1000,
      })
    );

    // Personal attendance and payroll are only needed in the Employee workspace.
    if (role === "employee") {
      tasks.push(
        queryClient.prefetchQuery({
          queryKey: ["payroll", "employee", employeeId],
          queryFn: async () =>
            toList(
              await payrollApi.getEmployeePayroll(employeeId),
              "payslips"
            ),
          staleTime: 2 * 60 * 1000,
        })
      );

      const range = getCurrentWeekRange();

      tasks.push(
        queryClient.prefetchQuery({
          queryKey: [
            "attendance",
            "history",
            employeeId,
            range.from,
            range.to,
          ],
          queryFn: async () =>
            toList(
              await attendanceApi.getMyRecords(range.from, range.to)
            ),
          staleTime: 60 * 1000,
        })
      );

      const today = new Date();

      tasks.push(
        queryClient.prefetchQuery({
          queryKey: [
            "attendance",
            "summary",
            employeeId,
            today.getFullYear(),
            today.getMonth() + 1,
          ],
          queryFn: () =>
            attendanceApi.getMySummary(
              today.getMonth() + 1,
              today.getFullYear()
            ),
          staleTime: 2 * 60 * 1000,
        })
      );
    }
  }

  if (isHrOrAdmin) {
    tasks.push(
      queryClient.prefetchQuery({
        queryKey: ["employees", "directory", 1],
        queryFn: async () =>
          toList(await employeeApi.getEmployees(1), "employees"),
        staleTime: 2 * 60 * 1000,
      })
    );

    tasks.push(
      queryClient.prefetchQuery({
        queryKey: ["designations", 1],
        queryFn: async () =>
          toList(
            await designationApi.getDesignations(1),
            "designations"
          ),
        staleTime: 15 * 60 * 1000,
      })
    );

    tasks.push(
      queryClient.prefetchQuery({
        queryKey: ["payroll", "all"],
        queryFn: async () =>
          toList(await payrollApi.getPayrolls()),
        staleTime: 2 * 60 * 1000,
      })
    );
  }

  void Promise.allSettled(tasks);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const updateAuthenticatedUser = useCallback((data) => {
    const authenticatedUser = toUser(data);

    if (!authenticatedUser) {
      throw new Error("Unable to retrieve your user session.");
    }

    setUser(authenticatedUser);
    return authenticatedUser;
  }, []);

  // Restore session when the application loads.
  useEffect(() => {
    let cancelled = false;

    const restoreSession = async () => {
      if (!getToken()) {
        setIsLoading(false);
        return;
      }

      try {
        const data = await authApi.getSession();

        if (!cancelled) {
          const authenticatedUser = updateAuthenticatedUser(data);

          // Preload only after authenticator enrollment.
          if (authenticatedUser.totp_enabled === true) {
            preloadUserData(authenticatedUser);
          }
        }
      } catch (error) {
        const status = error?.response?.status;

        if (status === 401 || status === 403) {
          clearToken();

          if (!cancelled) {
            setUser(null);
            queryClient.clear();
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
  }, [updateAuthenticatedUser]);

  // Login using email and password.
  const login = useCallback(async (email, password) => {
    queryClient.clear();
    setIsLoading(true);

    try {
      await authApi.login({ email, password });

      const data = await authApi.getSession();
      const authenticatedUser = updateAuthenticatedUser(data);

      if (authenticatedUser.totp_enabled === true) {
        preloadUserData(authenticatedUser);
      }

      return authenticatedUser;
    } catch (error) {
      clearToken();
      setUser(null);
      queryClient.clear();
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [updateAuthenticatedUser]);

  // Refresh user information after authenticator enrollment.
  const refreshSession = useCallback(async () => {
    const data = await authApi.getSession();
    const authenticatedUser = updateAuthenticatedUser(data);

    if (authenticatedUser.totp_enabled === true) {
      preloadUserData(authenticatedUser);
    }

    return authenticatedUser;
  }, [updateAuthenticatedUser]);

  const completeTotpSetup = useCallback(async () => {
    const authenticatedUser = await refreshSession();

    if (authenticatedUser.totp_enabled !== true) {
      throw new Error(
        "Authenticator setup has not been confirmed by the server."
      );
    }

    return authenticatedUser;
  }, [refreshSession]);

  // Logout and clear all authenticated data.
  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      clearToken();
      setUser(null);
      queryClient.clear();
    }
  }, []);

  const requiresTotpSetup =
    Boolean(user) && user.totp_enabled !== true;

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      requiresTotpSetup,
      login,
      logout,
      refreshSession,
      completeTotpSetup,
    }),
    [
      user,
      isLoading,
      requiresTotpSetup,
      login,
      logout,
      refreshSession,
      completeTotpSetup,
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }

  return context;
}
