
import { NavLink, useNavigate } from "react-router-dom";
import {
  Home,
  Users,
  Clock,
  CalendarDays,
  Wallet,
  Megaphone,
  Settings,
  LogOut,
  Sprout,
} from "lucide-react";

import { useAuth } from "./auth/AuthContext";
import "./Sidebar.css";

const NAV_ITEMS = [
  { to: "/", icon: Home, label: "Dashboard" },
  { to: "/employees", icon: Users, label: "Employees" },
  { to: "/attendance", icon: Clock, label: "Attendance & Leave" },
  { to: "/calendar", icon: CalendarDays, label: "Holiday calendar" },
  { to: "/payroll", icon: Wallet, label: "Payroll" },
  { to: "/notices", icon: Megaphone, label: "Notices" },
];

export default function Sidebar() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      navigate("/login", { replace: true });
    }
  };

  return (
    <aside className="side">
      <div className="logo">
        <Sprout size={22} />
      </div>

      <nav aria-label="Main navigation">
        {NAV_ITEMS.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            title={label}
            aria-label={label}
            className={({ isActive }) =>
              isActive ? "nav on" : "nav"
            }
          >
            <Icon size={18} />
          </NavLink>
        ))}
      </nav>

      <div className="grow" />

      <NavLink
        to="/settings"
        className={({ isActive }) =>
          isActive ? "nav on" : "nav"
        }
        title="Settings"
        aria-label="Settings"
      >
        <Settings size={18} />
      </NavLink>

      <button
        type="button"
        className="nav"
        title="Log out"
        aria-label="Log out"
        onClick={handleLogout}
      >
        <LogOut size={18} />
      </button>
    </aside>
  );
}
