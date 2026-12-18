import { useEffect, useState } from "react";

import Header from "../components/Header/Header";
import Sidebar from "../components/Sidebar/Sidebar";
import "./MainLayout.css";

// App shell: fixed rail on desktop, drawer with overlay at <= 1023px.
export default function MainLayout({
  active,
  onNavigate,
  theme,
  onToggleTheme,
  onLogout,
  currentRole,
  onRoleChange,
  activeUser,
  children,
}) {
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    if (!navOpen) return undefined;
    function onKey(event) {
      if (event.key === "Escape") setNavOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [navOpen]);

  function navigate(id) {
    setNavOpen(false);
    onNavigate(id);
    window.scrollTo(0, 0);
  }

  return (
    <div className={`shell${navOpen ? " nav-open" : ""}`}>
      <div className="navmask" aria-hidden="true" onClick={() => setNavOpen(false)} />
      <Sidebar
        active={active}
        onNavigate={navigate}
        onClose={() => setNavOpen(false)}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onLogout={onLogout}
        currentRole={currentRole}
        onRoleChange={onRoleChange}
      />
      <div className="frame">
        <Header onOpenMenu={() => setNavOpen(true)} activeUser={activeUser} currentRole={currentRole} />
        <main className="content">{children}</main>
      </div>
    </div>
  );
}
