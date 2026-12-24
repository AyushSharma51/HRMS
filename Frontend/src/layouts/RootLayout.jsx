import { useEffect, useMemo, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";

import Header from "../components/Header";
import Sidebar from "../components/Sidebar";
import { useAuth } from "../components/auth/AuthContext";
import { INITIAL_EMPLOYEES } from "../data/employeesData";
import useHolidays from "../hooks/useHolidays";
import "./RootLayout.css";

import { getEmployee, getEmployees } from "../api/records";

// Signed-in app shell: fixed rail on desktop, drawer with overlay at <= 1023px.
// Shared page state is passed to routed pages through the Outlet context.
export default function RootLayout() {
  const { user } = useAuth();
  const [theme, setTheme] = useState("light");
  const [navOpen, setNavOpen] = useState(false);
  const [employees, setEmployees] = useState([]);
  const currentRole = user?.role || "employee";
  const [employeeProfile, setEmployeeProfile] = useState(null);

  useEffect(() => {
    let cancelled = false;

    getEmployees()
      .then((rows) => {
        if (!cancelled) {
          setEmployees(
            Array.isArray(rows) ? rows : Array.isArray(rows?.items) ? rows.items : []
          );
        }
      })
      .catch((error) => {
        console.error("Failed to load employees directory:", error);
        if (!cancelled) {
          setEmployees(INITIAL_EMPLOYEES);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    if (!user?.employee_id) {
      setEmployeeProfile(null);
      return;
    }

    getEmployee(user.employee_id)
      .then((data) => {
        if (!cancelled) {
          setEmployeeProfile(data);
        }
      })
      .catch((error) => {
        console.error("Failed to load employee profile:", error);
        if (!cancelled) {
          setEmployeeProfile(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user?.employee_id]);

  // Selected attendance chart range (shared by Home and Attendance)
  const [range, setRange] = useState("6 month");
  const { holidays, setHolidays, loadingHolidays, holidayError } = useHolidays();
  const { pathname } = useLocation();

  // Start each page at the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const activeUser = useMemo(() => {
    const demoUser = employees[0] || INITIAL_EMPLOYEES[0];

    const fullName = employeeProfile
      ? `${employeeProfile.first_name} ${employeeProfile.last_name}`.trim()
      : user?.email || "Loading profile...";

    return {
      ...demoUser,
      fullName,
      id: employeeProfile?.id || user?.employee_id || user?.id || "—",
      role: currentRole,
    };
  }, [employees, employeeProfile, user, currentRole]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!navOpen) return undefined;
    function onKey(event) {
      if (event.key === "Escape") setNavOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [navOpen]);

  return (
    <div className={`sf-ui shell${navOpen ? " nav-open" : ""}`}>
      <div className="navmask" aria-hidden="true" onClick={() => setNavOpen(false)} />
      <Sidebar
        onClose={() => setNavOpen(false)}
        theme={theme}
        onToggleTheme={() => setTheme((value) => (value === "dark" ? "light" : "dark"))}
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
            }}
          />
        </main>
      </div>
    </div>
  );
}