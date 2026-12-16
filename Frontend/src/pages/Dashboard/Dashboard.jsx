import { useState, useEffect } from "react";

// Icons used in the sidebar, header and dashboard cards
import {
  Home,
  Users,
  Clock,
  CalendarDays,
  Wallet,
  Megaphone,
  Settings,
  LogOut,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  ArrowDownLeft,
  Plus,
  Download,
  Sprout,
} from "lucide-react";

// Import all dashboard stylesheets
import "./Dashboard.css";
import "./HolidayCalendar.css";
import "../../styles/variables.css";
import "../../styles/global.css";
import "../../layouts/MainLayout.css";
import "../../components/Sidebar/Sidebar.css";
import "./Attendance/AttendanceCard.css";
import "./Profile/ProfileCard.css";
import "./Notices/NoticesCard.css";
import "./Payroll/PayrollCard.css";
// Notices page, opened from the sidebar
import NoticesPage from "../Notices/NoticesPage";

// ==================================================
// 1. STATIC DASHBOARD DATA
// These are temporary values used to display the UI.
// Later, we will fetch this information from FastAPI.
// ==================================================

// Sidebar navigation items
const NAV = [
  { id: "dashboard", icon: Home, label: "Dashboard" },
  { id: "employees", icon: Users, label: "Employees" },
  { id: "attendance", icon: Clock, label: "Attendance & Leave" },
  { id: "calendar", icon: CalendarDays, label: "Holiday calendar" },
  { id: "payroll", icon: Wallet, label: "Payroll" },
  { id: "notices", icon: Megaphone, label: "Notices" },
];

// Available attendance chart filters.
// The number represents how many data points to display.
const RANGES = {
  "1 year": 48,
  "6 month": 36,
  "3 month": 24,
  "1 month": 12,
};

// Generate sample attendance percentages
const BASE = Array.from({ length: 48 }, (_, i) =>
  Math.min(
    99,
    Math.max(62, 86 + 8 * Math.sin(i / 3) + 5 * Math.sin(i * 1.7))
  )
);

// Labels used in the charts
const MONTHS = ["Sep", "Oct", "Nov", "Dec", "Jan", "Feb"];

// Monthly payroll figures (in thousands)
const PAYROLL = [41, 42, 45, 46, 52, 47];

// Recent employee payslips
const SLIPS = [
  { m: "Nov 2026", net: "₹46,000" },
  { m: "Oct 2026", net: "₹45,000" },
];

// ==================================================
// 2. ATTENDANCE AREA CHART
// Draws an attendance trend using SVG.
// Receives its data through the data prop.
// ==================================================

function AreaChart({ data }) {
  const W = 640;
  const H = 170;
  const lo = 60;
  const hi = 100;

  // Convert attendance values into SVG coordinates
  const pts = data.map((v, i) => [
    (i * W) / (data.length - 1),
    H - ((v - lo) / (hi - lo)) * H,
  ]);

  // Create the SVG path for the attendance line
  const line = pts
    .map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`)
    .join(" ");

  // Select a point where the tooltip will appear
  const tip = pts[Math.floor(pts.length * 0.62)];

  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">

        {/* Gradient used to fill the area below the chart line */}
        <defs>
          <linearGradient id="ar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#b9581f" stopOpacity=".85" />
            <stop offset="1" stopColor="#b9581f" stopOpacity=".05" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines */}
        {[0, 1, 2, 3].map((i) => (
          <line
            key={i}
            x1="0"
            x2={W}
            y1={(H / 3) * i}
            y2={(H / 3) * i}
            stroke="#fff"
            strokeOpacity=".05"
            strokeDasharray="4 6"
          />
        ))}

        {/* Filled area below the attendance line */}
        <path
          d={`${line} L${W} ${H} L0 ${H} Z`}
          fill="url(#ar)"
        />

        {/* Attendance trend line */}
        <path
          d={line}
          fill="none"
          stroke="#e0732e"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {/* Highlighted chart point */}
      <span
        className="dot"
        style={{
          left: `${(tip[0] / W) * 100}%`,
          top: `${(tip[1] / H) * 100}%`,
        }}
      />

      {/* Tooltip showing attendance information */}
      <div
        className="tip"
        style={{
          left: `${(tip[0] / W) * 100}%`,
          top: `${(tip[1] / H) * 100 - 34}%`,
        }}
      >
        <small>09 Dec, 2026</small>
        <b>{BASE[30].toFixed(1)}% present</b>
      </div>

      {/* Y-axis percentage labels */}
      <div className="yaxis">
        <span>100%</span>
        <span>90%</span>
        <span>80%</span>
        <span>70%</span>
        <span>60%</span>
      </div>
    </div>
  );
}

// ==================================================
// 3. PAYROLL BAR CHART
// Displays monthly payroll figures as vertical bars.
// ==================================================

function Bars() {
  // Find the highest payroll value to scale the bars
  const max = Math.max(...PAYROLL);

  return (
    <div className="bars">
      {PAYROLL.map((v, i) => (
        <div key={i} className="barcol">

          {/* Payroll amount above each bar */}
          <span className={i === 4 ? "bl hot" : "bl"}>
            ₹{v}k
          </span>

          {/* Bar height is calculated relative to the maximum value */}
          <div
            className={i === 4 ? "bar hot" : "bar"}
            style={{ height: `${(v / max) * 100}%` }}
          />

          {/* Month label below the bar */}
          <small>{MONTHS[i]}</small>
        </div>
      ))}
    </div>
  );
}


// ==================================================
// 4. HOLIDAY CALENDAR
// Displays the holidays already fetched by the dashboard.
// No additional API request is made when the calendar opens.
// ==================================================

function HolidayCalendar({ holidays, onClose }) {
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

          <button
            type="button"
            className="calendar-close"
            aria-label="Close calendar"
            onClick={onClose}
          >
            ×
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

// ==================================================
// 5. MAIN HRMS DASHBOARD COMPONENT
// Combines all dashboard sections.
// useState manages interactive UI elements.
// ==================================================

export default function HRMSDashboard() {

  // Stores the currently selected sidebar navigation item
  const [active, setActive] = useState("dashboard");

  // Stores the selected attendance chart time range
  // Stores the selected attendance chart time range
  const [range, setRange] = useState("6 month");

  // Stores holidays fetched from the India holiday API
  const [holidays, setHolidays] = useState([]);

  // Tracks the holiday API loading and error states
  const [loadingHolidays, setLoadingHolidays] = useState(true);
  const [holidayError, setHolidayError] = useState("");

  // Controls whether the holiday calendar popup is visible
  const [showHolidayCalendar, setShowHolidayCalendar] = useState(false);

  // Fetch Indian holidays for this year and next year when the dashboard loads


  useEffect(() => {
    let isMounted = true;

    async function fetchHolidays() {
      try {
        setLoadingHolidays(true);
        setHolidayError("");

        const states = ["Punjab", "Haryana", "Chandigarh"];

        // Fetch nationwide and regional festivals.
        const requests = [
          fetch("https://indian-festival-api.vercel.app/api/festivals"),
          ...states.map((state) =>
            fetch(
              `https://indian-festival-api.vercel.app/api/festivals?state=${encodeURIComponent(state)}`
            )
          ),
        ];

        const responses = await Promise.all(requests);

        const failedResponse = responses.find(
          (response) => !response.ok
        );

        if (failedResponse) {
          throw new Error(`API error: ${failedResponse.status}`);
        }

        const results = await Promise.all(
          responses.map((response) => response.json())
        );

        // Combine all results.
        const allRecords = results.flatMap((result) =>
          Array.isArray(result.data) ? result.data : []
        );

        const currentYear = new Date().getFullYear();
        const targetYears = [currentYear, currentYear + 1];

        // Keep only holidays that apply nationwide or to the selected regions.
        // Create separate records for this year and next year so the calendar
        // can display both years when the API provides their dates.
        const uniqueHolidays = new Map();

        // Official Punjab Government 2027 gazetted public holidays only.
        // Source: Punjab Government Gazette, Notification No. 06/03/2026-2PP3/551,
        // dated 15 October 2026.
        const verifiedPunjab2027 = [
          ["Birthday of Sri Guru Gobind Singh Ji", "2027-01-15"],
          ["Republic Day", "2027-01-26"],
          ["Birthday of Sri Guru Ravidas Ji", "2027-02-20"],
          ["Maha Shivaratri", "2027-03-06"],
          ["Idul Fitr", "2027-03-10"],
          ["Holi", "2027-03-23"],
          ["Shaheedi Diwas of Bhagat Singh, Sukhdev and Rajguru Ji", "2027-03-23"],
          ["Good Friday", "2027-03-26"],
          ["Birthday of Sri Guru Nabha Dass Ji", "2027-04-08"],
          ["Vaisakhi", "2027-04-14"],
          ["Birthday of Dr. B.R. Ambedkar", "2027-04-14"],
          ["Ram Navami", "2027-04-15"],
          ["Mahavir Jayanti", "2027-04-19"],
          ["May Day", "2027-05-01"],
          ["Birthday of Lord Parshuram Ji", "2027-05-08"],
          ["Id-ul-Zuha (Bakrid)", "2027-05-17"],
          ["Martyrdom Day of Sri Guru Arjun Dev Ji", "2027-06-08"],
          ["Kabir Jayanti", "2027-06-18"],
          ["Martyrdom Day of Shaheed Udham Singh Ji", "2027-07-31"],
          ["Independence Day", "2027-08-15"],
          ["Janam Ashtami", "2027-08-25"],
          ["Maharaja Agarsain Jayanti", "2027-09-30"],
          ["Birthday of Mahatma Gandhi Ji", "2027-10-02"],
          ["Dussehra", "2027-10-09"],
          ["Birthday of Maharishi Valmiki Ji", "2027-10-15"],
          ["Diwali", "2027-10-29"],
          ["Vishwakarma Day", "2027-10-30"],
          ["Birthday of Sri Guru Nanak Dev Ji", "2027-11-14"],
          ["Martyrdom Day of S. Kartar Singh Sarabha Ji", "2027-11-16"],
          ["Martyrdom Day of Sri Guru Teg Bahadur Ji", "2027-12-03"],
          ["Christmas Day", "2027-12-25"],
          ["Shaheedi Sabha, Shri Fatehgarh Sahib", "2027-12-28"],
        ].map(([name, date]) => ({ name, date, type: "Gazetted public holiday" }));

        verifiedPunjab2027.forEach((holiday) => {
          uniqueHolidays.set(`${holiday.date}-${holiday.name}`, {
            ...holiday,
            states: ["Punjab"],
          });
        });

        allRecords.forEach((holiday) => {
          if (!holiday.name) return;

          const statesForHoliday = (holiday.states || []).map((state) =>
            String(state).toLowerCase()
          );

          const isApplicable =
            statesForHoliday.includes("all") ||
            statesForHoliday.includes("all india") ||
            statesForHoliday.some((state) =>
              states.some((selected) =>
                state.includes(selected.toLowerCase())
              )
            );

          if (!isApplicable) return;

          targetYears.forEach((year) => {
            // Prefer the API's date for the requested year.
            let date = holiday[`date_${year}`];

            // This API currently documents date_2026. For fixed-date
            // holidays only, safely carry the same month/day into next year.
            // Do not guess dates for lunar or moveable festivals.
            if (!date && holiday.fixed_date && holiday.month && holiday.day) {
              date = `${year}-${String(holiday.month).padStart(2, "0")}-${String(holiday.day).padStart(2, "0")}`;
            }

            if (!date) return;

            uniqueHolidays.set(`${date}-${holiday.name}`, {
              id: holiday.id,
              name: holiday.name,
              date,
              type: holiday.national_holiday
                ? "National holiday"
                : "Regional / Festival",
              states: holiday.states || [],
            });
          });
        });

        const today = [
          new Date().getFullYear(),
          String(new Date().getMonth() + 1).padStart(2, "0"),
          String(new Date().getDate()).padStart(2, "0"),
        ].join("-");

        const upcoming = [...uniqueHolidays.values()]
          .filter((holiday) => holiday.date >= today)
          .sort((a, b) => a.date.localeCompare(b.date));

        if (!upcoming.length) {
          throw new Error("No upcoming holidays found.");
        }

        if (isMounted) {
          setHolidays(upcoming);
        }

        console.log("Regional holidays:", upcoming);
      } catch (error) {
        console.error("Holiday API error:", error);

        if (isMounted) {
          setHolidayError(error.message);
        }
      } finally {
        if (isMounted) {
          setLoadingHolidays(false);
        }
      }
    }

    fetchHolidays();

    return () => {
      isMounted = false;
    };
  }, []);



  // Today's date in local YYYY-MM-DD format (avoids UTC date shifts)
  const today = [
    new Date().getFullYear(),
    String(new Date().getMonth() + 1).padStart(2, "0"),
    String(new Date().getDate()).padStart(2, "0"),
  ].join("-");

  // Keep only upcoming holidays for the dashboard preview
  const upcomingHolidays = holidays.filter((holiday) => holiday.date >= today);

  // Select attendance data based on the chosen time range
  const data = BASE.slice(-RANGES[range]);

  return (
    <div className="app">

      {/* ==========================================
          5. SIDEBAR NAVIGATION
          Contains the logo, navigation and settings.
      ========================================== */}

      <aside className="side">

        {/* Company logo */}
        <div className="logo">
          <Sprout size={22} />
        </div>

        {/* Navigation buttons generated from NAV data */}
        <nav>
          {NAV.map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              title={label}
              aria-label={label}
              className={active === id ? "nav on" : "nav"}
              onClick={() => setActive(id)}
            >
              <Icon size={18} />
            </button>
          ))}
        </nav>

        {/* Push settings and logout buttons to the bottom */}
        <div className="grow" />

        {/* Settings button */}
        <button className="nav" title="Settings" aria-label="Settings">
          <Settings size={18} />
        </button>

        {/* Logout button */}
        <button className="nav" title="Log out" aria-label="Log out">
          <LogOut size={18} />
        </button>
      </aside>

      {/* ==========================================
          6. MAIN CONTENT AREA
          Contains the top header and dashboard cards.
      ========================================== */}

      <main className="main">

        {/* ========================================
            7. TOP HEADER
            Search, notifications, theme and profile.
        ======================================== */}

        {/* ========================================
    7. TOP HEADER
    Displays the logged-in employee profile.
======================================== */}

        <header className="top">
          <div className="grow" />

          {/* Logged-in employee information */}
          <div className="user">
            <div className="av">PS</div>

            <div>
              <b>Priya Sharma</b>
              <small>EMP-0142</small>
            </div>

            <ChevronDown size={14} />
          </div>
        </header>

        {/* ========================================
            8. DASHBOARD GRID
            All four main dashboard cards are placed here.
        ======================================== */}

               {/* Show the Notices page when its sidebar button is selected */}
        {active === "notices" && <NoticesPage />}

        <div className="grid" style={{ display: active === "notices" ? "none" : undefined }}>
          {/* ======================================
              8.1 ATTENDANCE OVERVIEW
              Shows attendance percentage and chart.
          ====================================== */}

          <section className="card chartcard">
            <div className="row">

              {/* Attendance summary */}
              <div>
                <h3>Attendance</h3>
                <div className="big">
                  94.2% <span className="up">↑ 2.1%</span>
                </div>
              </div>

              {/* Time-range filters for the attendance chart */}
              <div className="seg">
                {Object.keys(RANGES).map((r) => (
                  <button
                    key={r}
                    className={r === range ? "on" : ""}
                    onClick={() => setRange(r)}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {/* Attendance graph */}
            <AreaChart data={data} />

            {/* Month labels below the graph */}
            <div className="months">
              {["Sep", "Oct", "Nov", "Dec", "Jan", "Feb"].map((m) => (
                <span key={m}>{m}</span>
              ))}
            </div>

            {/* Attendance chart legend */}
            <div className="legend">
              <span>
                Working days this month <b>22</b>
              </span>
              <span>
                <i className="sq w" />Present
              </span>
              <span>
                <i className="sq g" />Approved leave
              </span>
            </div>
          </section>

          {/* ======================================
              8.2 EMPLOYEE PROFILE AND LEAVE
              Shows employee details and leave balance.
          ====================================== */}

          <section className="card side-card">

            {/* Profile heading and apply leave button */}
            <div className="row">
              <h3>My profile</h3>
              <button className="pill">
                <Plus size={12} /> Apply leave
              </button>
            </div>

            {/* Decorative employee card background */}
            <div className="stack">
              <i />
              <i />
            </div>

            {/* Employee information card */}
            <div className="idcard">
              <small>Engineering · Reports to A. Mehta</small>
              <b className="idname">Priya Sharma</b>

              {/* Employee leave balance */}
              <div className="row">
                <div>
                  <small>Leave balance</small>
                  <div className="big sm">12 days</div>
                </div>
                <span className="up chip">CL 6 · SL 4 · EL 2</span>
              </div>
            </div>

            {/* Employee attendance actions */}
            <div className="btns">
              <button className="ghost">
                <ArrowDownLeft size={14} /> Regularize
              </button>
              <button className="solid">
                <ArrowUpRight size={14} /> Check in
              </button>
            </div>

            {/* Upcoming holidays heading and calendar popup */}
            <div className="row mt holiday-heading">
              <h3>Upcoming holidays</h3>

              <button
                type="button"
                className="calendar-trigger"
                onClick={() => setShowHolidayCalendar((visible) => !visible)}
                title="Open holiday calendar"
                aria-label="Open holiday calendar"
                aria-expanded={showHolidayCalendar}
              >
                <CalendarDays size={18} />
              </button>

              {showHolidayCalendar && (
                <HolidayCalendar
                  holidays={holidays}
                  onClose={() => setShowHolidayCalendar(false)}
                />
              )}
            </div>

            {loadingHolidays ? (
              <p>Loading holidays...</p>
            ) : holidayError ? (
              <p role="status">{holidayError}</p>
            ) : upcomingHolidays.length === 0 ? (
              <p>No upcoming holidays found for the selected period.</p>
            ) : (
              upcomingHolidays.slice(0, 3).map((holiday) => (
                <div className="item" key={`${holiday.date}-${holiday.name}`}>
                  <div className="ico date">
                    {new Date(`${holiday.date}T00:00:00`).toLocaleDateString(
                      "en-IN",
                      { day: "2-digit", month: "short" }
                    )}
                  </div>

                  <div className="grow">
                    <b>{holiday.name}</b>
                  </div>
                </div>
              ))
            )}

          </section>

          {/* ======================================
              8.3 COMPANY NOTICES
              Displays the highlighted company notice.
          ====================================== */}

          <section className="card promo">
            <small className="pin">Pinned notice</small>

            {/* Notice title */}
            <h2>
              Year-end office closure
              <span>25 Dec – 1 Jan</span>
            </h2>

            {/* Notice description */}
            <p>
              Please clear pending leave requests and timesheets before 23 Dec.
            </p>

            {/* Decorative employee avatars */}
            <div className="faces">
              <i>A</i>
              <i>R</i>
              <i>M</i>
              <i className="plus">+</i>
            </div>

            {/* Notice action button */}
            <button className="white">Read notice</button>
          </section>

          {/* ======================================
              8.4 PAYROLL OVERVIEW
              Shows monthly payroll and recent payslips.
          ====================================== */}

          <section className="card pay">
            <div className="row">

              {/* Payroll summary */}
              <div>
                <h3>Payroll</h3>
                <div className="big sm">
                  ₹46,000 <span className="up">↑ 1.5%</span>
                </div>
              </div>

              {/* Payroll sorting controls */}
              <div className="seg">
                <button>Sort</button>
                <button className="on">
                  Month <ChevronDown size={12} />
                </button>
              </div>
            </div>

            {/* Monthly payroll bar chart */}
            <Bars />

            {/* Recent employee payslips */}
            <div className="slips">
              {SLIPS.map((s) => (
                <div className="slip" key={s.m}>
                  <span>{s.m}</span>
                  <b>{s.net}</b>

                  {/* Payslip download button */}
                  <button aria-label={`Download ${s.m} payslip`}>
                    <Download size={14} />
                  </button>
                </div>
              ))}
            </div>
          </section>

        </div>
      </main>
    </div>
  );
}
