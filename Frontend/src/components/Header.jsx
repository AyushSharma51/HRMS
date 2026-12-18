import { ChevronDown, Sun, Moon } from "lucide-react";
import { ROLES } from "../data/employeesData";
import "./Header.css";

export default function Header({
  activeUser, currentRole, onRoleChange, theme, onThemeToggle,
}) {
  return (
    <header className="top">
      <div className="user">
        <div className="av">
          {activeUser.fullName.split(" ").map((part) => part[0]).join("").slice(0, 2)}
        </div>
        <div>
          <b>{activeUser.fullName}</b>
          <small>{activeUser.id} · {currentRole}</small>
        </div>
        <ChevronDown size={14} />
      </div>

      <div className="grow" />

      <label className="role-switcher">
        <span>Role:</span>
        <select value={currentRole} onChange={(event) => onRoleChange(event.target.value)}>
          {ROLES.map((role) => (
            <option key={role} value={role}>{role}</option>
          ))}
        </select>
      </label>

      <button
        type="button"
        className="theme-toggle"
        title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        aria-pressed={theme === "light"}
        onClick={onThemeToggle}
      >
        {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
      </button>
    </header>
  );
}
