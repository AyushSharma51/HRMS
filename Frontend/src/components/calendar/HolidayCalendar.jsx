
import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Trash2,
} from "lucide-react";

import { PageHead } from "../UI/UI";
import { fromKey, shortDate, todayKey } from "../../utils/format";
import { ICON } from "../../utils/icons";
import "./HolidayCalendar.css";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function HolidayCalendar({
  holidays,
  loadingHolidays,
  holidayError,
  canManageHolidays = false,
  onAddHoliday,
  onDeleteHoliday,
  onHome,
}) {
  const today = todayKey();

  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const [selectedDate, setSelectedDate] = useState(today);

  const year = visibleMonth.getFullYear();
  const monthIndex = visibleMonth.getMonth();

  const firstWeekday =
    (new Date(year, monthIndex, 1).getDay() + 6) % 7;

  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const makeDateKey = (day) =>
    `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  const holidaysByDate = holidays.reduce((grouped, holiday) => {
    if (!grouped[holiday.date]) grouped[holiday.date] = [];
    grouped[holiday.date].push(holiday);
    return grouped;
  }, {});

  const selectedHolidays = holidaysByDate[selectedDate] || [];

  const upcomingHolidays = holidays.filter(
    (holiday) => holiday.date >= today
  );

  function jumpTo(dateKey) {
    const d = fromKey(dateKey);

    setVisibleMonth(
      new Date(d.getFullYear(), d.getMonth(), 1)
    );

    setSelectedDate(dateKey);
  }

  const heading = (
    <PageHead
      title="Holiday calendar"
      crumb="Holiday calendar"
      onHome={onHome}
      actions={
        <div className="row wrap">
          <span className="date-label">
            <MapPin {...ICON} size={16} />
            India · Punjab, Haryana &amp; Chandigarh
          </span>

          {canManageHolidays && onAddHoliday && (
            <button
              type="button"
              className="btn-primary"
              onClick={onAddHoliday}
            >
              + Add holiday
            </button>
          )}
        </div>
      }
    />
  );

  if (loadingHolidays) {
    return (
      <>
        {heading}
        <div className="card state">Loading holidays...</div>
      </>
    );
  }

  if (holidayError) {
    return (
      <>
        {heading}
        <div className="card state error" role="status">
          {holidayError}
        </div>
      </>
    );
  }

  return (
    <>
      {heading}

      <div className="calendar-layout">
        <section
          className="card monthbox"
          aria-label="Holiday calendar"
        >
          <div className="month-top">
            <div className="row">
              <button
                type="button"
                className="icon-btn outlined"
                aria-label="Previous month"
                onClick={() =>
                  setVisibleMonth(
                    new Date(year, monthIndex - 1, 1)
                  )
                }
              >
                <ChevronLeft {...ICON} />
              </button>

              <h2 aria-live="polite">
                {visibleMonth.toLocaleDateString("en-IN", {
                  month: "long",
                  year: "numeric",
                })}
              </h2>

              <button
                type="button"
                className="icon-btn outlined"
                aria-label="Next month"
                onClick={() =>
                  setVisibleMonth(
                    new Date(year, monthIndex + 1, 1)
                  )
                }
              >
                <ChevronRight {...ICON} />
              </button>
            </div>

            <button
              type="button"
              className="btn"
              onClick={() => jumpTo(today)}
            >
              Today
            </button>
          </div>

          <div className="daygrid">
            {WEEKDAYS.map((day) => (
              <small className="weekday" key={day}>
                {day}
              </small>
            ))}

            {Array.from(
              { length: firstWeekday },
              (_, index) => (
                <span key={`empty-${index}`} />
              )
            )}

            {Array.from(
              { length: daysInMonth },
              (_, index) => {
                const day = index + 1;
                const date = makeDateKey(day);
                const dayHolidays = holidaysByDate[date];
                const weekend =
                  (firstWeekday + index) % 7 >= 5;

                return (
                  <button
                    type="button"
                    key={date}
                    className={[
                      "day",
                      weekend ? "weekend" : "",
                      dayHolidays ? "holiday" : "",
                      date === today ? "now" : "",
                      selectedDate === date ? "picked" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    aria-pressed={selectedDate === date}
                    aria-label={`${date}${
                      dayHolidays
                        ? `, ${dayHolidays
                            .map((item) => item.name)
                            .join(", ")}`
                        : ""
                    }`}
                    onClick={() => setSelectedDate(date)}
                  >
                    <span className="num">{day}</span>

                    {dayHolidays && <i />}
                    {dayHolidays && (
                      <em>{dayHolidays[0].name}</em>
                    )}
                  </button>
                );
              }
            )}
          </div>

          <div className="selected-day">
            <h2>
              {fromKey(selectedDate).toLocaleDateString(
                "en-GB",
                {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                }
              )}
            </h2>

            {selectedHolidays.length ? (
              <ul className="slots">
                {selectedHolidays.map((holiday, index) => (
                  <li
                    className="slot holiday-detail-row"
                    key={`${holiday.date}-${holiday.name}-${index}`}
                  >
                    <time>All day</time>

                    <div className="holiday-detail-info">
                      <b>{holiday.name}</b>
                      <small>{holiday.type}</small>
                    </div>

                    {canManageHolidays &&
                      holiday.fromApi &&
                      typeof holiday.id === "number" && (
                        <button
                          type="button"
                          className="holiday-delete-btn"
                          title="Delete holiday"
                          aria-label={`Delete ${holiday.name}`}
                          onClick={() =>
                            onDeleteHoliday(holiday)
                          }
                        >
                          <Trash2 size={16} />
                          <span>Delete</span>
                        </button>
                      )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty">
                No holidays on this date.
              </p>
            )}
          </div>
        </section>

        <div className="stack">
          <section className="card next-days">
            <h2>Upcoming holidays</h2>

            {upcomingHolidays.length ? (
              upcomingHolidays.slice(0, 3).map((holiday) => (
                <button
                  type="button"
                  className="fest"
                  key={`${holiday.date}-${holiday.name}`}
                  onClick={() => jumpTo(holiday.date)}
                >
                  <span className="date-tile">
                    <strong>
                      {fromKey(holiday.date).getDate()}
                    </strong>

                    <small>
                      {fromKey(holiday.date).toLocaleDateString(
                        "en-GB",
                        { month: "short" }
                      )}
                    </small>
                  </span>

                  <span>
                    <b>{holiday.name}</b>
                    <small>
                      {fromKey(holiday.date).toLocaleDateString(
                        "en-GB",
                        { weekday: "long" }
                      )}{" "}
                      · {fromKey(holiday.date).getFullYear()}
                    </small>
                  </span>
                </button>
              ))
            ) : (
              <p className="empty">
                No upcoming holidays available.
              </p>
            )}
          </section>

          <section className="card holiday-box">
            <div className="card-head">
              <h2>All upcoming holidays</h2>
              <span className="pill info">
                {holidays.length} listed
              </span>
            </div>

            <div
              className="holiday-scroll"
              tabIndex={0}
              aria-label="All upcoming holidays"
            >
              {upcomingHolidays.map((holiday) => (
                <button
                  type="button"
                  className="fest-row"
                  key={`${holiday.date}-${holiday.name}`}
                  onClick={() => jumpTo(holiday.date)}
                >
                  <span className="when">
                    {shortDate(holiday.date)}
                  </span>

                  <span>
                    {holiday.name}
                    <small>{holiday.type}</small>
                  </span>
                </button>
              ))}
            </div>

            <small>
              Source: Punjab Government Gazette / company calendar
              (2027).
            </small>
          </section>
        </div>
      </div>
    </>
  );
}
