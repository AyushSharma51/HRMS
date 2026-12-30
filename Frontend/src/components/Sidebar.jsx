
import { useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  CalendarRange,
  ChevronDown,
  CircleHelp,
  CircleUserRound,
  Clock3,
  Lamp,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Users,
  Wallet,
  X,
} from "lucide-react";

import sofsureBlackLogo from "../assets/images/sofsure-black-logo.PNG";
import sofsureWhiteLogo from "../assets/images/sofsure-white-logo.PNG";
import { useAuth } from "./auth/AuthContext";
import { ICON } from "../utils/icons";
import "./Sidebar.css";

const ADMIN_HR_NAV = [
  { to: "/", icon: LayoutDashboard, label: "Dashboard" },
  {
    group: "Employees",
    icon: Users,
    defaultTo: "/employees",
    items: [
      { to: "/employees", label: "Manage Employees" },
      {
        to: "/employees/org-chart",
        label: "Organisation Chart",
      },
      { to: "/employees/documents", label: "Employee Documents" },
    ],
  },
  {
    group: "Users",
    icon: CircleUserRound,
    defaultTo: "/users",
    items: [
      { to: "/users", label: "Manage Users" },
      { to: "/users/create", label: "Create User" },
    ],
  },
  {
    group: "Attendance",
    icon: Clock3,
    defaultTo: "/attendance/my-attendance",
    items: [
      { to: "/attendance/my-attendance", label: "My Attendance" },
      { to: "/attendance/my-leave", label: "My Leave" },
      { to: "/attendance", label: "Daily Logs" },
      {
        to: "/attendance/corrections",
        label: "Attendance Corrections",
      },
      { to: "/attendance/leave-requests", label: "Leave Requests" },
    ],
  },
  {
    group: "Payroll",
    icon: Wallet,
    items: [
      { to: "/payroll", label: "Pay runs" },
      { to: "/payslips", label: "Payslips" },
    ],
  },
  { to: "/calendar", icon: CalendarRange, label: "Holiday calendar" },
  { to: "/notices", icon: Megaphone, label: "Notices" },
  { to: "/profile", icon: CircleUserRound, label: "My profile" },
];

const EMPLOYEE_NAV = [
  { to: "/", icon: LayoutDashboard, label: "Dashboard" },
  {
    to: "/employees/org-chart",
    icon: Users,
    label: "Organisation Chart",
  },
  {
    group: "Attendance",
    icon: Clock3,
    defaultTo: "/attendance/my-attendance",
    items: [
      { to: "/attendance/my-attendance", label: "My Attendance" },
      { to: "/attendance/my-leave", label: "My Leave" },
    ],
  },
  { to: "/payslips", icon: Wallet, label: "My payroll" },
  { to: "/calendar", icon: CalendarRange, label: "Holiday calendar" },
  { to: "/notices", icon: Megaphone, label: "Notices" },
  { to: "/profile", icon: CircleUserRound, label: "My profile" },
];

export default function Sidebar({
  onClose,
  theme,
  onToggleTheme,
  currentRole = "employee",
}) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const isEmployeeView = currentRole === "employee";
  const navItems = isEmployeeView ? EMPLOYEE_NAV : ADMIN_HR_NAV;

  const activeGroup = navItems.find((entry) =>
    entry.items?.some(
      (item) => pathname === item.to || pathname.startsWith(`${item.to}/`)
    )
  )?.group;

  const [openGroup, setOpenGroup] = useState(activeGroup || "");
  const dark = theme === "dark";

  async function handleLogout() {
    if (isLoggingOut) return;

    setIsLoggingOut(true);

    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
      setIsLoggingOut(false);
    }
  }

  function navLink({ to, icon: Icon, label }, sub = false) {
    return (
      <NavLink
        key={to}
        to={to}
        end={to === "/" || to === "/attendance"}
        onClick={onClose}
        className={({ isActive }) =>
          `railbtn${sub ? " subnav" : ""}${isActive ? " current" : ""}`
        }
      >
        {Icon && <Icon {...ICON} size={18} />}
        <span>{label}</span>
      </NavLink>
    );
  }

  return (
    <>
      <aside className="rail" aria-label="Main navigation">
        <div className="logo">
          <img
            src={dark ? sofsureWhiteLogo : sofsureBlackLogo}
            alt="Sofsure"
            className="brand-logo"
          />
          <small>HRMS</small>

          <button
            type="button"
            className="icon-btn rail-close"
            aria-label="Close menu"
            onClick={onClose}
          >
            <X {...ICON} />
          </button>
        </div>

        <nav>
          <div className="label">Workspace</div>

          {navItems.map((entry) => {
            if (!entry.group) return navLink(entry);

            const GroupIcon = entry.icon;
            const expanded = openGroup === entry.group;

            return (
              <div key={entry.group}>
                <button
                  type="button"
                  className={`railbtn group${
                    activeGroup === entry.group ? " in-group" : ""
                  }`}
                  aria-expanded={expanded}
                  onClick={() => {
                    setOpenGroup((current) =>
                      current === entry.group ? "" : entry.group
                    );
                  }}
                >
                  <GroupIcon {...ICON} size={18} />
                  <span>{entry.group}</span>
                  <ChevronDown {...ICON} size={15} className="chev" />
                </button>

                {expanded && (
                  <div className="subgroup">
                    {entry.items.map((item) => navLink(item, true))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="spacer" />

        <div className="rail-foot">
          {navLink({
            to: "/help-centre",
            icon: CircleHelp,
            label: "Help Centre",
          })}

          <button
            type="button"
            className="railbtn light-switch"
            aria-pressed={dark}
            title={`Switch to ${dark ? "light" : "dark"} mode`}
            onClick={onToggleTheme}
          >
            <Lamp {...ICON} size={18} />
            <span>{dark ? "Dark mode" : "Light mode"}</span>
            <i aria-hidden="true" />
          </button>

          <button
            type="button"
            className="railbtn"
            onClick={() => setShowLogoutModal(true)}
          >
            <LogOut {...ICON} size={18} />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      {showLogoutModal && (
        <div
          className="logout-modal-overlay"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !isLoggingOut
            ) {
              setShowLogoutModal(false);
            }
          }}
        >
          <div
            className="logout-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-modal-title"
          >
            <button
              type="button"
              className="logout-modal-close"
              aria-label="Close dialog"
              disabled={isLoggingOut}
              onClick={() => setShowLogoutModal(false)}
            >
              <X size={20} />
            </button>

            <div className="logout-modal-icon">
              <LogOut size={27} />
            </div>

            <h2 id="logout-modal-title">Confirm Logout</h2>

            <p>
              Are you sure you want to logout from your
              Sofsure HRMS account?
            </p>

            <div className="logout-modal-actions">
              <button
                type="button"
                className="logout-cancel-btn"
                disabled={isLoggingOut}
                onClick={() => setShowLogoutModal(false)}
              >
                Cancel
              </button>

              <button
                type="button"
                className="logout-confirm-btn"
                disabled={isLoggingOut}
                onClick={handleLogout}
              >
                <LogOut size={16} />
                {isLoggingOut ? "Logging out..." : "Yes, Logout"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
