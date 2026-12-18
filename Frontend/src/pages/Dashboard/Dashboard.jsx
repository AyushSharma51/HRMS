import { useEffect, useState } from "react";

import MainLayout from "../../layouts/MainLayout";
import useHolidays from "../../hooks/useHolidays";
import { INITIAL_EMPLOYEES } from "../../data/employeesData";

import Overview from "./Overview";
import AttendancePage from "./Attendance/AttendancePage";
import HolidayCalendarPage from "./HolidayCalendar";
import PayRunsPage from "./Payroll/PayRunsPage";
import EmployeeManagement from "./Employees/EmployeeManagement";
import NoticesPage from "../Notices/NoticesPage";
import PayslipsPage from "../Payslips/PayslipsPage";
import ProfilePage from "../Profile/ProfilePage";

// Signed-in workspace. Navigation is state based (no URL routing): `active`
// holds the current page key and the sidebar switches it.
export default function HRMSDashboard({ onLogout }) {
  // Stores the currently selected sidebar navigation item
  const [active, setActive] = useState("dashboard");

  // Light theme is the default; the lamp in the sidebar toggles dark mode.
  const [theme, setTheme] = useState("light");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  // Holidays are fetched once for the dashboard and the calendar page.
  const { holidays, loadingHolidays, holidayError } = useHolidays();

  // Employee master state & active role switcher (defaults to HR)
  const [employees, setEmployees] = useState(INITIAL_EMPLOYEES);
  const [currentRole, setCurrentRole] = useState("HR");

  const activeUser = employees.find((emp) => emp.role === currentRole) || employees[0];

  // Stores the selected attendance chart time range (shared by Overview and Attendance)
  const [range, setRange] = useState("6 month");

  const goHome = () => setActive("dashboard");
  const holidayState = { holidays, loadingHolidays, holidayError };

  let page;
  switch (active) {
    case "employees":
      page = (
        <EmployeeManagement
          employees={employees}
          setEmployees={setEmployees}
          currentRole={currentRole}
          currentUserId={activeUser.id}
          onHome={goHome}
        />
      );
      break;
    case "attendance":
      page = <AttendancePage range={range} onRangeChange={setRange} onHome={goHome} />;
      break;
    case "calendar":
      page = <HolidayCalendarPage {...holidayState} onHome={goHome} />;
      break;
    case "payroll":
      page = <PayRunsPage onHome={goHome} onOpenPayslips={() => setActive("payslips")} />;
      break;
    case "payslips":
      page = <PayslipsPage onHome={goHome} />;
      break;
    case "notices":
      page = <NoticesPage onHome={goHome} />;
      break;
    case "profile":
      page = <ProfilePage onHome={goHome} />;
      break;
    default:
      page = (
        <Overview
          activeUser={activeUser}
          employeeCount={employees.length}
          {...holidayState}
          range={range}
          onRangeChange={setRange}
          onNavigate={setActive}
        />
      );
  }

  return (
    <MainLayout
      active={active}
      onNavigate={setActive}
      theme={theme}
      onToggleTheme={() => setTheme((current) => (current === "dark" ? "light" : "dark"))}
      onLogout={onLogout}
      currentRole={currentRole}
      onRoleChange={setCurrentRole}
      activeUser={activeUser}
    >
      {page}
    </MainLayout>
  );
}
