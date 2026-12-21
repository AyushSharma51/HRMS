import { useEffect, useMemo, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";

import Header from "../components/Header";
import Sidebar from "../components/Sidebar";
import { useAuth } from "../components/auth/AuthContext";
import { INITIAL_EMPLOYEES } from "../data/employeesData";
import useHolidays from "../hooks/useHolidays";
import "./RootLayout.css";

// Signed-in app shell: fixed rail on desktop, drawer with overlay at <= 1023px.
// Shared page state is passed to routed pages through the Outlet context.
export default function RootLayout() {
  const { user } = useAuth();
  const [theme, setTheme] = useState("light");
<<<<<<< HEAD
=======
  const [navOpen, setNavOpen] = useState(false);
>>>>>>> 4b80ffe087ff36c772dd93008a39b5328cbadcc5
  const [employees, setEmployees] = useState(INITIAL_EMPLOYEES);
  const [currentRole, setCurrentRole] = useState("HR");
  // Selected attendance chart range (shared by Home and Attendance)
  const [range, setRange] = useState("6 month");
  const { holidays, loadingHolidays, holidayError } = useHolidays();
  const { pathname } = useLocation();

  // Start each page at the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const activeUser = useMemo(() => {
    const demoUser = employees.find((employee) => employee.role === currentRole) || employees[0];
    const fullName = user?.full_name || user?.fullName || user?.name || demoUser.fullName;
    return { ...demoUser, fullName, id: user?.employee_id || user?.id || demoUser.id };
  }, [employees, currentRole, user]);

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
    <div className={`shell${navOpen ? " nav-open" : ""}`}>
      <div className="navmask" aria-hidden="true" onClick={() => setNavOpen(false)} />
      <Sidebar
        onClose={() => setNavOpen(false)}
        theme={theme}
        onToggleTheme={() => setTheme((value) => (value === "dark" ? "light" : "dark"))}
        currentRole={currentRole}
        onRoleChange={setCurrentRole}
      />
      <div className="frame">
        <Header onOpenMenu={() => setNavOpen(true)} activeUser={activeUser} currentRole={currentRole} />
        <main className="content">
          <Outlet
            context={{
              employees,
              setEmployees,
              currentRole,
              activeUser,
              holidays,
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
