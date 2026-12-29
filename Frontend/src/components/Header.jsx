 
import { Menu, Settings, Bell } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
 
import sofsureBlackLogo from "../assets/images/sofsure-black-logo.PNG";
import sofsureWhiteLogo from "../assets/images/sofsure-white-logo.PNG";
import { Avatar } from "./UI/UI";
import { employeeApi } from "../api/modules/employee.api";
import { ICON } from "../utils/icons";
import "./Header.css";
 
function getPhotoUrl(response) {
  if (typeof response === "string") return response;
 
  return (
    response?.photo_url ||
    response?.signed_url ||
    response?.url ||
    response?.data?.photo_url ||
    response?.data?.signed_url ||
    response?.data?.url ||
    ""
  );
}
 
export default function Header({
  onOpenMenu,
  activeUser,
  currentRole,
  theme = "light",
  notificationBadge = true,
}) {
  const dark = theme === "dark";
  const navigate = useNavigate();
 
  // Use the employee ID to retrieve the profile photo.
  const employeeId =
    activeUser?.employee_id ??
    activeUser?.employeeId ??
    activeUser?.apiId ??
    activeUser?.id;
 
  const photoQuery = useQuery({
    queryKey: ["employees", "photo", employeeId],
    queryFn: () => employeeApi.getEmployeePhoto(employeeId),
    enabled: Boolean(employeeId),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
 
  const photoUrl = getPhotoUrl(photoQuery.data);
 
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
 
      {/* Mobile/tablet logo */}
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
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={activeUser?.fullName || "Employee"}
              className="header-profile-photo"
              style={{
                width: 36,
                height: 36,
                minWidth: 36,
                borderRadius: "50%",
                objectFit: "cover",
              }}
              onError={(event) => {
                event.currentTarget.style.display = "none";
              }}
            />
          ) : (
            <Avatar
              name={activeUser?.fullName || "Employee"}
              seed={activeUser?.id}
            />
          )}
 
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
 
 