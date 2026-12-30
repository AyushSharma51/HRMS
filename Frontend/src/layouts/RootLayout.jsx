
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

  // Saved preferences
  const [theme, setTheme] = useState(
    () => localStorage.getItem("hrms-theme") || "light"
  );

  const [notificationBadge, setNotificationBadge] = useState(
  () => localStorage.getItem("hrms-notification-badge") !== "false"
  );

  const [compactRows, setCompactRows] = useState(
    () =>
      localStorage.getItem("hrms-compact-rows") === "true"
  );

  const [reduceMotion, setReduceMotion] = useState(
    () =>
      localStorage.getItem("hrms-reduce-motion") === "true"
  );

  const [navOpen, setNavOpen] = useState(false);
  const [range, setRange] = useState("6 month");

  const currentRole = user?.role || "employee";

  const isHrOrAdmin = ["hr", "admin"].includes(
    String(currentRole).toLowerCase()
  );

  // Fetch employee directory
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

  // Fetch signed-in employee profile
  const employeeProfileQuery = useQuery({
    queryKey: ["employees", "detail", user?.employee_id],
    queryFn: () => employeeApi.getEmployee(user.employee_id),
    enabled: Boolean(user?.employee_id),
    staleTime: 5 * 60 * 1000,
  });

  const employees = employeesQuery.data ?? [];
  const employeeProfile = employeeProfileQuery.data ?? null;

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

      id: user?.id ?? null,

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

  // Persist and apply all preferences
  useEffect(() => {
    localStorage.setItem("hrms-theme", theme);

    localStorage.setItem(
      "hrms-notification-badge",
      String(notificationBadge)
    );

    localStorage.setItem(
      "hrms-compact-rows",
      String(compactRows)
    );

    localStorage.setItem(
      "hrms-reduce-motion",
      String(reduceMotion)
    );

    document.documentElement.setAttribute(
      "data-theme",
      theme
    );

    document.documentElement.toggleAttribute(
      "data-compact-rows",
      compactRows
    );

    document.documentElement.toggleAttribute(
      "data-reduce-motion",
      reduceMotion
    );
  }, [
    theme,
    notificationBadge,
    compactRows,
    reduceMotion,
  ]);

  // Start each page at the top
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  // Close mobile navigation using Escape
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
  // Close mobile navigation when switching to desktop layout
  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 1024px)");

    const handleResize = (event) => {
      if (event.matches) {
        setNavOpen(false);
      }
    };

    mediaQuery.addEventListener("change", handleResize);

    return () => {
      mediaQuery.removeEventListener("change", handleResize);
    };
  }, []);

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
        notificationBadge={notificationBadge}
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

              // Settings preferences
              theme,
              setTheme,

              notificationBadge,
              setNotificationBadge,

              compactRows,
              setCompactRows,

              reduceMotion,
              setReduceMotion,
            }}
          />
        </main>
      </div>
    </div>
  );
}
