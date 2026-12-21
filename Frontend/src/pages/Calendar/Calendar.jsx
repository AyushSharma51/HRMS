import { useNavigate, useOutletContext } from "react-router-dom";

import HolidayCalendar from "../../components/calendar/HolidayCalendar";

// Holidays are fetched once by RootLayout and shared through the Outlet context.
export default function Calendar() {
  const { holidays, loadingHolidays, holidayError } = useOutletContext();
  const navigate = useNavigate();

  return (
    <HolidayCalendar
      holidays={holidays}
      loadingHolidays={loadingHolidays}
      holidayError={holidayError}
      onHome={() => navigate("/")}
    />
  );
}
