import { useState } from "react";
import {
  CalendarRange,
  ChevronDown,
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

import { ROLES } from "../../data/employeesData";
import { ICON } from "../../utils/icons";
import "./Sidebar.css";

// Navigation model. Ids match the page keys used by Dashboard.jsx.
const NAV = [
  { id: "dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { id: "employees", icon: Users, label: "Employees" },
  { id: "attendance", icon: Clock3, label: "Attendance & Leave" },
  { id: "calendar", icon: CalendarRange, label: "Holiday calendar" },
  {
    group: "Payroll",
    icon: Wallet,
    items: [
      { id: "payroll", label: "Pay runs" },
      { id: "payslips", label: "Payslips" },
    ],
  },
  { id: "notices", icon: Megaphone, label: "Notices" },
  { id: "profile", icon: CircleUserRound, label: "My profile" },
];

export default function Sidebar({
  active,
  onNavigate,
  onClose,
  theme,
  onToggleTheme,
  onLogout,
  currentRole,
  onRoleChange,
}) {
  const activeGroup = NAV.find((entry) => entry.items?.some((item) => item.id === active))?.group;
  const [openGroup, setOpenGroup] = useState(activeGroup || "");
  const dark = theme === "dark";

  function navButton({ id, icon: Icon, label }, sub = false) {
    const current = active === id;
    return (
      <button
        key={id}
        type="button"
        className={`railbtn${sub ? " subnav" : ""}${current ? " current" : ""}`}
        aria-current={current ? "page" : undefined}
        onClick={() => onNavigate(id)}
      >
        {Icon && <Icon {...ICON} size={18} />}
        <span>{label}</span>
      </button>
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
          if (!entry.group) return navButton(entry);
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
              {expanded && <div className="subgroup">{entry.items.map((item) => navButton(item, true))}</div>}
            </div>
          );
        })}
      </nav>

      <div className="spacer" />

      <div className="rail-foot">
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

        <button type="button" className="railbtn" onClick={onLogout}>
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
