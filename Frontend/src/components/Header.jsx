
import { Menu, Settings } from "lucide-react";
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
}) {
  const dark = theme === "dark";
  const navigate = useNavigate();

  return (
    <header className="topbar">
      <button
        type="button"
        className="icon-btn menu-btn"
        aria-label="Open menu"
        onClick={onOpenMenu}
      >
        <Menu {...ICON} />
      </button>

      <span className="topbar-logo">
        <img
          src={dark ? sofsureWhiteLogo : sofsureBlackLogo}
          alt="Sofsure"
        />
      </span>

      <div className="topbar-tools">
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
          <Avatar name={activeUser.fullName} seed={activeUser.id} />
          <div>
            <b>{activeUser.fullName}</b>
            <small>
              {activeUser.id} · {currentRole}
            </small>
          </div>
        </button>
      </div>
    </header>
  );
}
