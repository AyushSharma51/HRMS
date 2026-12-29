
import { Menu, Settings, Bell } from "lucide-react";
import { useNavigate } from "react-router-dom";

import sofsureBlackLogo from "../assets/images/sofsure-black-logo.PNG";
import sofsureWhiteLogo from "../assets/images/sofsure-white-logo.PNG";
import { Avatar } from "./UI/UI";
import { ICON } from "../utils/icons";
import "./Header.css";

export default function Header({
  onOpenMenu,
  activeUser,
  currentRole,
  theme = "light",
  notificationBadge = true,
}) {
  const dark = theme === "dark";
  const navigate = useNavigate();

  return (
    <header className="topbar">
      {/* Mobile navigation */}
      <button
        type="button"
        className="icon-btn menu-btn"
        aria-label="Open menu"
        onClick={onOpenMenu}
      >
        <Menu {...ICON} size={20} />
      </button>

      {/* Mobile/tablet logo only */}
      <span className="topbar-logo">
        <img
          src={dark ? sofsureWhiteLogo : sofsureBlackLogo}
          alt="Sofsure"
        />
      </span>

      {/* Right-side header actions */}
      <div className="topbar-tools">
      <button
        type="button"
        className="icon-btn notification-btn"
        aria-label="Notifications"
        title="Notifications"
        onClick={() => navigate("/notices")}
      >
              <Bell {...ICON} size={19} />

              {notificationBadge && (
                <span
                  className="notification-indicator"
                  aria-hidden="true"
                />
              )}
            </button>

        <button
          type="button"
          className="icon-btn header-settings-btn"
          aria-label="Open settings"
          title="Settings"
          onClick={() => navigate("/settings")}
        >
          <Settings {...ICON} size={19} />
        </button>

        <button
          type="button"
          className="topbar-user"
          aria-label="Open My Profile"
          title="My Profile"
          onClick={() => navigate("/profile")}
        >
          <Avatar
            name={activeUser?.fullName || "Employee"}
            seed={activeUser?.id}
          />

          <div className="topbar-user-info">
            <b>{activeUser?.fullName || "Employee"}</b>
            <small>
              {activeUser?.id} · {currentRole}
            </small>
          </div>
        </button>
      </div>
    </header>
  );
}
