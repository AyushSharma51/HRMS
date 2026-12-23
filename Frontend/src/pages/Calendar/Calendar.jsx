import { useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";

import HolidayCalendar from "../../components/calendar/HolidayCalendar";

// Holidays are fetched once by RootLayout and shared through the Outlet context.
export default function Calendar() {
  const { holidays, loadingHolidays, holidayError, currentRole } = useOutletContext();
  const navigate = useNavigate();
  const [notice, setNotice] = useState("");

  const canManageHolidays = currentRole === "admin" || currentRole === "hr";

  function handleAddHolidayClick() {
    setNotice("Holiday creation requires a POST /api/holidays/ endpoint on the backend.");
  }

  return (
    <>
      {notice && (
        <div className="alert warn" role="status">
          <span>{notice}</span>
          <button type="button" className="icon-btn" onClick={() => setNotice("")} aria-label="Dismiss">
            ×
          </button>
        </div>
      )}
      <HolidayCalendar
        holidays={holidays}
        loadingHolidays={loadingHolidays}
        holidayError={holidayError}
        canManageHolidays={canManageHolidays}
        onAddHoliday={handleAddHolidayClick}
        onHome={() => navigate("/")}
      />
    </>
  );
}