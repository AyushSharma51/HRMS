import { Menu } from "lucide-react";

import { Avatar } from "../UI/UI";
import { ICON } from "../../utils/icons";
import "./Header.css";

// Top bar: drawer button (tablet / mobile) and the active simulated user.
export default function Header({ onOpenMenu, activeUser, currentRole }) {
  return (
    <header className="topbar">
      <button type="button" className="icon-btn menu-btn" aria-label="Open menu" onClick={onOpenMenu}>
        <Menu {...ICON} />
      </button>
      <span className="topbar-logo">Sofsure</span>

      <div className="topbar-tools">
        <div className="topbar-user">
          <Avatar name={activeUser.fullName} seed={activeUser.id} />
          <div>
            <b>{activeUser.fullName}</b>
            <small>
              {activeUser.id} · {currentRole}
            </small>
          </div>
        </div>
      </div>
    </header>
  );
}
