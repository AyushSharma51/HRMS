import { useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  CalendarRange,
  ChevronDown,
  CircleUserRound,
  Clock3,
  Lamp,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Settings,
  Users,
  Wallet,
  X,
} from "lucide-react";

import { useAuth } from "./auth/AuthContext";
import { ROLES } from "../data/employeesData";
import { ICON } from "../utils/icons";
import "./Sidebar.css";

// Navigation model. Paths match the routes declared in App.jsx.
const NAV = [
  { to: "/", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/employees", icon: Users, label: "Employees" },
  { to: "/attendance", icon: Clock3, label: "Attendance & Leave" },
  { to: "/calendar", icon: CalendarRange, label: "Holiday calendar" },
  {
    group: "Payroll",
    icon: Wallet,
    items: [
      { to: "/payroll", label: "Pay runs" },
      { to: "/payslips", label: "Payslips" },
    ],
  },
  { to: "/notices", icon: Megaphone, label: "Notices" },
  { to: "/profile", icon: CircleUserRound, label: "My profile" },
];

export default function Sidebar({ onClose, theme, onToggleTheme, currentRole, onRoleChange }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const activeGroup = NAV.find((entry) => entry.items?.some((item) => item.to === pathname))?.group;
  const [openGroup, setOpenGroup] = useState(activeGroup || "");
  const dark = theme === "dark";

  async function handleLogout() {
    try {
      await logout();
    } finally {
      navigate("/login", { replace: true });
    }
  }

  function navLink({ to, icon: Icon, label }, sub = false) {
    return (
      <NavLink
        key={to}
        to={to}
        end={to === "/"}
        onClick={onClose}
        className={({ isActive }) => `railbtn${sub ? " subnav" : ""}${isActive ? " current" : ""}`}
      >
        {Icon && <Icon {...ICON} size={18} />}
        <span>{label}</span>
      </NavLink>
    );
  }

  return (
    <aside className="rail" aria-label="Main navigation">
      <div className="logo">
        <span className="wordmark">Sofsure</span>
        <small>HRMS</small>
        <button type="button" className="icon-btn rail-close" aria-label="Close menu" onClick={onClose}>
          <X {...ICON} />
        </button>
      </div>

      <nav>
        <div className="label">Workspace</div>
        {NAV.map((entry) => {
          if (!entry.group) return navLink(entry);
          const GroupIcon = entry.icon;
          const expanded = openGroup === entry.group || activeGroup === entry.group;
          return (
            <div key={entry.group}>
              <button
                type="button"
                className={`railbtn group${activeGroup === entry.group ? " in-group" : ""}`}
                aria-expanded={expanded}
                onClick={() => setOpenGroup(expanded && activeGroup !== entry.group ? "" : entry.group)}
              >
                <GroupIcon {...ICON} size={18} />
                <span>{entry.group}</span>
                <ChevronDown {...ICON} size={15} className="chev" />
              </button>
              {expanded && <div className="subgroup">{entry.items.map((item) => navLink(item, true))}</div>}
            </div>
          );
        })}
      </nav>

      <div className="spacer" />

      <div className="rail-foot">
        {navLink({ to: "/settings", icon: Settings, label: "Settings" })}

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

        <button type="button" className="railbtn" onClick={handleLogout}>
          <LogOut {...ICON} size={18} />
          <span>Log out</span>
        </button>

        {/* Client-side role simulation for testing HR, Admin, Manager and Employee permissions */}
        <label className="role-switch">
          <span>Role (simulation)</span>
          <select value={currentRole} onChange={(event) => onRoleChange(event.target.value)}>
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
        </label>
      </div>
    </aside>
  );
}
