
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

// Must match the default query parameters used by Notices.jsx.
const DEFAULT_NOTICE_PARAMS = {
  page: 1,
  page_size: 10,
  search: "",
  category: "all",
  audience_type: "all",
  sort_by: "created_at",
  sort_order: "desc",
};

// Preload frequently used data after authentication.
// Query keys must match the keys used by the respective pages.
function preloadUserData(authenticatedUser) {
  if (!authenticatedUser) return;

  const employeeId = authenticatedUser.employee_id;
  const role = String(authenticatedUser.role || "").toLowerCase();

  const isHrOrAdmin = ["hr", "admin"].includes(role);

  const tasks = [];

  // Holidays are shared by all authenticated roles.
  tasks.push(
    queryClient.prefetchQuery(holidaysQueryOptions())
  );

  // Notices are also shared by all authenticated roles.
  tasks.push(
    queryClient.prefetchQuery({
      queryKey: ["notices", DEFAULT_NOTICE_PARAMS],
      queryFn: () => noticeApi.getNotices(DEFAULT_NOTICE_PARAMS),
      staleTime: 60 * 1000,
    })
  );

  if (employeeId) {
    // Own employee profile.
    tasks.push(
      queryClient.prefetchQuery({
        queryKey: ["employees", "detail", employeeId],
        queryFn: () => employeeApi.getEmployee(employeeId),
        staleTime: 5 * 60 * 1000,
      })
    );

    // Own payroll.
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

    // Current week's attendance.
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

    // Current month's attendance summary.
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

  if (isHrOrAdmin) {
    // Shared employee directory.
    tasks.push(
      queryClient.prefetchQuery({
        queryKey: ["employees", "directory", 1],
        queryFn: async () =>
          toList(await employeeApi.getEmployees(1), "employees"),
        staleTime: 2 * 60 * 1000,
      })
    );

    // Shared designations.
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

    // HR/Admin payroll records.
    tasks.push(
      queryClient.prefetchQuery({
        queryKey: ["payroll", "all"],
        queryFn: async () =>
          toList(await payrollApi.getPayrolls()),
        staleTime: 2 * 60 * 1000,
      })
    );
  }

  // Background requests must never block login.
  Promise.allSettled(tasks);
}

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
  }, []);

  // Authenticate using the FastAPI backend.
  const login = useCallback(async (email, password) => {
    queryClient.clear();
    setIsLoading(true);

    try {
      await authApi.login({ email, password });

      const data = await authApi.getSession();
      const authenticatedUser = toUser(data);

      if (!authenticatedUser) {
        throw new Error("Unable to retrieve your user session.");
      }

      setUser(authenticatedUser);

      // Start background data preloading.
      preloadUserData(authenticatedUser);

      return authenticatedUser;
    } catch (error) {
      clearToken();
      setUser(null);
      queryClient.clear();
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
      queryClient.clear();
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

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }

  return context;
}
