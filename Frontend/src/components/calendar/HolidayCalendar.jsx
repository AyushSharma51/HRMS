import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import "./HolidayCalendar.css";

export default function HolidayCalendar({ holidays }) {
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });

  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();
    return [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, "0"),
      String(today.getDate()).padStart(2, "0"),
    ].join("-");
  });

  const year = visibleMonth.getFullYear();
  const monthIndex = visibleMonth.getMonth();
  const firstWeekday = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const makeDateKey = (day) =>
    `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  const holidaysByDate = holidays.reduce((grouped, holiday) => {
    if (!grouped[holiday.date]) grouped[holiday.date] = [];
    grouped[holiday.date].push(holiday);
    return grouped;
  }, {});

  const selectedHolidays = holidaysByDate[selectedDate] || [];

  return (
    <div className="holiday-calendar-popup" role="dialog" aria-label="Holiday calendar">
      <div className="calendar-top">
        <strong>
          {visibleMonth.toLocaleDateString("en-IN", {
            month: "long",
            year: "numeric",
          })}
        </strong>

        <div className="calendar-controls">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() =>
              setVisibleMonth(new Date(year, monthIndex - 1, 1))
            }
          >
            <ChevronLeft size={16} />
          </button>

          <button
            type="button"
            aria-label="Next month"
            onClick={() =>
              setVisibleMonth(new Date(year, monthIndex + 1, 1))
            }
          >
            <ChevronRight size={16} />
          </button>

        </div>
      </div>

      <div className="calendar-grid">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
          <span className="calendar-weekday" key={day}>{day}</span>
        ))}

        {Array.from({ length: firstWeekday }, (_, index) => (
          <span className="calendar-empty" key={`empty-${index}`} />
        ))}

        {Array.from({ length: daysInMonth }, (_, index) => {
          const day = index + 1;
          const date = makeDateKey(day);
          const hasHoliday = Boolean(holidaysByDate[date]);

          return (
            <button
              type="button"
              key={date}
              className={[
                "calendar-day",
                hasHoliday ? "has-holiday" : "",
                selectedDate === date ? "selected" : "",
              ].filter(Boolean).join(" ")}
              onClick={() => setSelectedDate(date)}
              aria-label={`${date}${hasHoliday ? `, ${holidaysByDate[date].map((item) => item.name).join(", ")}` : ""}`}
            >
              <span>{day}</span>
              {hasHoliday && <i />}
            </button>
          );
        })}
      </div>

      <div className="calendar-holiday-details">
        {selectedHolidays.length ? (
          selectedHolidays.map((holiday, index) => (
            <div className="calendar-holiday-name" key={`${holiday.date}-${holiday.name}-${index}`}>
              <i />
              <span>{holiday.name}</span>
            </div>
          ))
        ) : (
          <small>No holidays on this date.</small>
        )}
      </div>
    </div>
  );
}

