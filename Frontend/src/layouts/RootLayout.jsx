
import { useCallback, useEffect, useMemo, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import Header from "../components/Header";
import Sidebar from "../components/Sidebar";
import { useAuth } from "../components/auth/AuthContext";
import useHolidays from "../hooks/useHolidays";
import { employeeApi } from "../api/modules/employee.api";
import "./RootLayout.css";

const COMPANY_ID = 1;
const EMPLOYEES_QUERY_KEY = ["employees", "directory", COMPANY_ID];

export default function RootLayout() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [theme, setTheme] = useState("light");
  const [navOpen, setNavOpen] = useState(false);
  const [range, setRange] = useState("6 month");

  const currentRole = user?.role || "employee";

  const isHrOrAdmin = ["hr", "admin"].includes(
    String(currentRole).toLowerCase()
  );

  // Fetch the complete employee directory for HR/Admin only.
  const employeesQuery = useQuery({
    queryKey: EMPLOYEES_QUERY_KEY,
    queryFn: async () => {
      const rows = await employeeApi.getEmployees(COMPANY_ID);

      return Array.isArray(rows)
        ? rows
        : Array.isArray(rows?.items)
          ? rows.items
          : [];
    },
    enabled: isHrOrAdmin,
    staleTime: 2 * 60 * 1000,
  });

  // Fetch the signed-in user's employee profile.
  const employeeProfileQuery = useQuery({
    queryKey: ["employees", "detail", user?.employee_id],
    queryFn: () => employeeApi.getEmployee(user.employee_id),
    enabled: Boolean(user?.employee_id),
    staleTime: 5 * 60 * 1000,
  });

  const employees = employeesQuery.data ?? [];
  const employeeProfile = employeeProfileQuery.data ?? null;

  // Preserve the existing employee setter interface.
  const setEmployees = useCallback(
    (nextEmployees) => {
      queryClient.setQueryData(EMPLOYEES_QUERY_KEY, (currentEmployees) => {
        return typeof nextEmployees === "function"
          ? nextEmployees(currentEmployees ?? [])
          : nextEmployees;
      });
    },
    [queryClient]
  );

  const activeUser = useMemo(() => {
    const profileName = [
      employeeProfile?.first_name,
      employeeProfile?.last_name,
    ]
      .filter(Boolean)
      .join(" ");

    const userName = [
      user?.first_name,
      user?.last_name,
    ]
      .filter(Boolean)
      .join(" ");

    return {
      ...(employeeProfile || {}),

      fullName:
        profileName ||
        user?.full_name ||
        user?.name ||
        userName ||
        user?.email ||
        "Loading profile...",

      // Authentication user ID, not employee ID.
      id: user?.id ?? null,

      // Keep the employee ID separately.
      employeeId:
        employeeProfile?.id ??
        user?.employee_id ??
        null,

      role: currentRole,
      email: user?.email ?? employeeProfile?.email ?? "",
    };
  }, [employeeProfile, user, currentRole]);

  const {
    holidays,
    setHolidays,
    loadingHolidays,
    holidayError,
  } = useHolidays();

  const { pathname } = useLocation();

  // Start each page at the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  // Apply selected theme.
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  // Close mobile navigation using Escape.
  useEffect(() => {
    if (!navOpen) return undefined;

    function onKey(event) {
      if (event.key === "Escape") {
        setNavOpen(false);
      }
    }

    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("keydown", onKey);
    };
  }, [navOpen]);

  return (
    <div className={`sf-ui shell${navOpen ? " nav-open" : ""}`}>
      <div
        className="navmask"
        aria-hidden="true"
        onClick={() => setNavOpen(false)}
      />

      <Sidebar
        onClose={() => setNavOpen(false)}
        theme={theme}
        onToggleTheme={() =>
          setTheme((value) =>
            value === "dark" ? "light" : "dark"
          )
        }
        currentRole={currentRole}
      />

      <div className="frame">
        <Header
          onOpenMenu={() => setNavOpen(true)}
          activeUser={activeUser}
          currentRole={currentRole}
          theme={theme}
        />

        <main className="content">
          <Outlet
            context={{
              employees,
              setEmployees,
              currentRole,
              activeUser,

              holidays,
              setHolidays,
              loadingHolidays,
              holidayError,

              range,
              setRange,

              loadingEmployees: employeesQuery.isLoading,
              employeeDirectoryError: employeesQuery.error,
            }}
          />
        </main>
      </div>
    </div>
  );
}
