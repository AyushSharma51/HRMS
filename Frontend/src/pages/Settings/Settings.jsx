
import { useState } from "react";
import {
  useNavigate,
  useOutletContext,
} from "react-router-dom";

import { useAuth } from "../../components/auth/AuthContext";
import { LogOut } from "lucide-react";

import { PageHead } from "../../components/UI/UI";
import { ICON } from "../../utils/icons";
import "./Settings.css";

function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      className={`settings-toggle ${checked ? "active" : ""}`}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  );
}

export default function Settings() {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [activeTab, setActiveTab] = useState("preferences");

  const {
    activeUser,
    currentRole,

    theme,
    setTheme,

    notificationBadge,
    setNotificationBadge,

    compactRows,
    setCompactRows,

    reduceMotion,
    setReduceMotion,
  } = useOutletContext();

  const accountName =
    activeUser?.fullName || "Employee";

  const email =
    activeUser?.email || "—";

  const role = String(currentRole || "employee")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

  const timezone =
    Intl.DateTimeFormat().resolvedOptions().timeZone;

  async function handleLogout() {
    try {
      await logout();
    } finally {
      navigate("/login", { replace: true });
    }
  }

  return (
    <>
      <PageHead
        title="Settings"
        crumb="Settings"
        onHome={() => navigate("/")}
      />

      <div className="settings-layout">

        {/* LEFT SETTINGS NAVIGATION */}
        <aside className="settings-nav card">

          <button
            type="button"
            className={`settings-nav-item ${
              activeTab === "preferences" ? "active" : ""
            }`}
            aria-current={
              activeTab === "preferences" ? "page" : undefined
            }
            onClick={() => setActiveTab("preferences")}
          >
            Preferences
          </button>

          <button
            type="button"
            className={`settings-nav-item ${
              activeTab === "account" ? "active" : ""
            }`}
            aria-current={
              activeTab === "account" ? "page" : undefined
            }
            onClick={() => setActiveTab("account")}
          >
            Account
          </button>

          <button
            type="button"
            className={`settings-nav-item ${
              activeTab === "app-updates" ? "active" : ""
            }`}
            aria-current={
              activeTab === "app-updates" ? "page" : undefined
            }
            onClick={() => setActiveTab("app-updates")}
          >
            App Updates
          </button>

        </aside>

        {/* RIGHT SETTINGS CONTENT */}
        <div className="settings-content">

          {/* PREFERENCES SECTION */}
          {activeTab === "preferences" && (
            <section className="card settings-card">

              <h2>Preferences</h2>

              {/* Appearance */}
              <div className="settings-option">
                <div className="settings-option-info">
                  <h3>Appearance</h3>
                  <p>
                    Switch between light and dark appearance.
                  </p>
                </div>

                <button
                  type="button"
                  className="settings-value"
                  onClick={() =>
                    setTheme(
                      theme === "dark" ? "light" : "dark"
                    )
                  }
                >
                  {theme === "dark" ? "Dark" : "Light"}
                </button>
              </div>

              {/* Notification badge */}
              <div className="settings-option">
                <div className="settings-option-info">
                  <h3>Notification badge</h3>
                  <p>
                    Show or hide the blue unread indicator
                    on the notification icon in the header.
                  </p>
                </div>

                <Toggle
                  checked={notificationBadge}
                  onChange={setNotificationBadge}
                  label="Notification badge"
                />
              </div>

              {/* Compact rows */}
              <div className="settings-option">
                <div className="settings-option-info">
                  <h3>Compact rows</h3>
                  <p>
                    Reduce vertical spacing in employee,
                    attendance and payroll tables.
                  </p>
                </div>

                <Toggle
                  checked={compactRows}
                  onChange={setCompactRows}
                  label="Compact rows"
                />
              </div>

              {/* Reduce motion */}
              <div className="settings-option">
                <div className="settings-option-info">
                  <h3>Reduce motion</h3>
                  <p>
                    Minimise animations and transitions
                    throughout the application.
                  </p>
                </div>

                <Toggle
                  checked={reduceMotion}
                  onChange={setReduceMotion}
                  label="Reduce motion"
                />
              </div>

            </section>
          )}

          {/* ACCOUNT SECTION */}
          {activeTab === "account" && (
            <section className="card settings-card">

              <h2>Account</h2>

              <div className="account-option">
                <span>Name</span>
                <strong>{accountName}</strong>
              </div>

              <div className="account-option">
                <span>Work email</span>
                <strong>{email}</strong>
              </div>

              <div className="account-option">
                <span>Role</span>
                <strong>{role}</strong>
              </div>

              <div className="account-option">
                <span>Time zone</span>
                <strong>{timezone}</strong>
              </div>

              <div className="account-note">
                Your account information is displayed from
                your existing signed-in profile. Contact
                your administrator to change account access.
              </div>

              <div className="account-actions">
                <button
                  type="button"
                  className="settings-logout"
                  onClick={handleLogout}
                >
                  <LogOut {...ICON} size={16} />
                  Log out
                </button>

              </div>

            </section>
          )}
                    {/* APP UPDATES SECTION */}
          {activeTab === "app-updates" && (
            <section className="card settings-card">

              <h2>App Updates</h2>

              <div className="app-update-header">
                <div>
                  <h3>Android Application</h3>
                  <p>
                    Manage updates for the HRMS Android application.
                  </p>
                </div>

                <span className="app-update-status">
                  Coming Soon
                </span>
              </div>

              <div className="app-update-option">
                <div>
                  <strong>Current version</strong>
                  <p>Not yet available</p>
                </div>
              </div>

              <div className="app-update-option">
                <div>
                  <strong>Latest version</strong>
                  <p>Will be displayed when the Android app is released.</p>
                </div>
              </div>

              <div className="app-update-option">
                <div>
                  <strong>Update status</strong>
                  <p>Android application updates are not yet available.</p>
                </div>
              </div>

              <div className="app-update-note">
                Stay tuned! Android app updates, new features
                and release information will appear here.
              </div>

            </section>
          )}

        </div>
      </div>
    </>
  );
}
