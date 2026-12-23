import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  Clock3,
  Megaphone,
  UserCheck,
  Users,
  UserX,
  Wallet,
} from "lucide-react";

import { useNavigate, useOutletContext } from "react-router-dom";

import { BASE, RANGES, SLIPS } from "../../data/dashboardData";
import { DateLabel, Metric, PageHead, Person } from "../../components/UI/UI";
import { fromKey, greeting, shortDate } from "../../utils/format";
import { ICON } from "../../utils/icons";
import { AreaChart, Bars } from "../../components/charts/Charts";
import "./Home.css";

// Decorative wave lines for the hero banner.
const WAVES = Array.from({ length: 23 }, (_, i) =>
  `M0 ${180 + i * 4} C160 ${190 - i * 4} 180 ${-120 + i * 10} 370 ${50 + i * 5} S590 ${55 + i * 4} 640 ${-90 + i * 7}`
);

const PATHS = {
  dashboard: "/",
  employees: "/employees",
  attendance: "/attendance",
  calendar: "/calendar",
  payroll: "/payroll",
  payslips: "/payslips",
  notices: "/notices",
  profile: "/profile",
};

const TODAY_SCHEDULE = [
  { time: "10:30 am", title: "Design review", meta: "Studio A · 45 min" },
  { time: "1:00 pm", title: "Product sync", meta: "Online · 30 min" },
];

const ADMIN_SCHEDULE = [
  ...TODAY_SCHEDULE,
  { time: "3:30 pm", title: "Hiring check-in", meta: "Meeting room 2 · 30 min" },
];

export default function Home() {
  const {
    activeUser,
    currentRole,
    employees,
    holidays,
    loadingHolidays,
    holidayError,
    range,
    setRange: onRangeChange,
  } = useOutletContext();
  const navigate = useNavigate();
  const onNavigate = (page) => navigate(PATHS[page]);

  const isEmployee = currentRole === "employee";
  const employeeCount = employees.length;
  const firstName = activeUser.fullName.split(" ")[0];
  const upcoming = holidays.slice(0, 5);
  const next = holidays[0];
  const schedule = isEmployee ? TODAY_SCHEDULE : ADMIN_SCHEDULE;

  return (
    <>
      <PageHead title="Dashboard" actions={<DateLabel />} />

      <section className="hero">
        <svg className="waves" viewBox="0 0 600 150" preserveAspectRatio="none" aria-hidden="true">
          {WAVES.map((d) => (
            <path key={d} d={d} />
          ))}
        </svg>
        <div>
          <h2>
            {greeting()}, {firstName}
          </h2>
          <p>
            {isEmployee
              ? "Your workday at a glance."
              : "Overview of your team, attendance, and pending actions."}
          </p>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={() => onNavigate(isEmployee ? "attendance" : "notices")}
        >
          {isEmployee ? "+ Request leave" : "View notices"} <ArrowRight {...ICON} size={17} />
        </button>
      </section>

      {isEmployee ? (
        <div className="metrics">
          <Metric
            label="Check-in"
            value="09:11 am"
            icon={Clock3}
            onClick={() => onNavigate("attendance")}
          />
          <Metric
            label="Leave left"
            value="11 days"
            icon={CalendarDays}
            tone={1}
            onClick={() => onNavigate("attendance")}
          />
          <Metric
            label="In review"
            value="0"
            icon={ClipboardList}
            tone={2}
            onClick={() => onNavigate("attendance")}
          />
          <Metric
            label="Meetings"
            value={TODAY_SCHEDULE.length}
            icon={CalendarDays}
            tone={3}
            onClick={() => onNavigate("calendar")}
          />
        </div>
      ) : (
        <div className="metrics">
          <Metric
            label="Employees"
            value={employeeCount}
            icon={Users}
            onClick={() => onNavigate("employees")}
          />
          <Metric
            label="Present today"
            value="10"
            icon={UserCheck}
            tone={1}
            onClick={() => onNavigate("attendance")}
          />
          <Metric
            label="Absent today"
            value="1"
            icon={UserX}
            tone={2}
            onClick={() => onNavigate("attendance")}
          />
          <Metric
            label="On leave"
            value="1"
            icon={CalendarDays}
            tone={3}
            onClick={() => onNavigate("attendance")}
          />
        </div>
      )}

      <div className="split">
        <section className="card trend-card">
          <div className="card-head">
            <div>
              <h2>{isEmployee ? "My working hours" : "Daily attendance"}</h2>
              <p>
                {isEmployee
                  ? "32 hours completed · Today in progress"
                  : `${BASE[BASE.length - 1].toFixed(1)}% present in the latest period`}
              </p>
            </div>
            <select
              className="compact"
              aria-label="Chart range"
              value={range}
              onChange={(event) => onRangeChange(event.target.value)}
            >
              {Object.keys(RANGES).map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <AreaChart data={BASE.slice(-RANGES[range])} />
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Today&apos;s schedule</h2>
            <button type="button" className="btn-link" onClick={() => onNavigate("calendar")}>
              Calendar <ArrowRight {...ICON} size={16} />
            </button>
          </div>
          <ul className="slots">
            {schedule.map((item) => (
              <li key={`${item.time}-${item.title}`} className="slot">
                <time>{item.time}</time>
                <div>
                  <b>{item.title}</b>
                  <small>{item.meta}</small>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {!isEmployee && (
        <div className="grid-3">
          <section className="card overview-profile">
            <div className="card-head">
              <h2>My profile</h2>
            </div>
            <Person name={activeUser.fullName} detail={activeUser.jobTitle} seed={activeUser.id} />
            <div className="rules">
              <div className="rule">
                <span>Department</span>
                <b>{activeUser.department}</b>
              </div>
              <div className="rule">
                <span>Reports to</span>
                <b>{activeUser.reportingManager || "—"}</b>
              </div>
              <div className="rule">
                <span>Leave balance</span>
                <b>12 days · CL 6 · SL 4 · EL 2</b>
              </div>
            </div>
          </section>

          <section className="card notice-card">
            <div className="card-head">
              <span className="pill info">
                <Megaphone {...ICON} size={14} /> Pinned notice
              </span>
            </div>
            <h2>Year-end office closure</h2>
            <small className="notice-when">25 Dec – 1 Jan</small>
            <p>Please clear pending leave requests and timesheets before 23 Dec.</p>
            <button type="button" className="btn" onClick={() => onNavigate("notices")}>
              Open notices <ArrowRight {...ICON} size={16} />
            </button>
          </section>

          <section className="card">
            <div className="card-head">
              <div>
                <h2>Payroll</h2>
                <p>
                  <b className="pay-figure">₹46,000</b> <span className="trend-up">↑ 1.5%</span>
                </p>
              </div>
              <button type="button" className="btn-link" onClick={() => onNavigate("payroll")}>
                Pay runs <ArrowRight {...ICON} size={16} />
              </button>
            </div>
            <Bars />
            <div className="rules">
              {SLIPS.map((slip) => (
                <div className="rule" key={slip.m}>
                  <span>{slip.m}</span>
                  <b>{slip.net}</b>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {next && (
        <button type="button" className="next-holiday" onClick={() => onNavigate("calendar")}>
          <span className="symbol tone1">
            <CalendarDays {...ICON} />
          </span>
          <div>
            <small>
              Next holiday ·{" "}
              {fromKey(next.date).toLocaleDateString("en-GB", {
                weekday: "short",
                day: "numeric",
                month: "short",
              })}
            </small>
            <b>{next.name}</b>
          </div>
          <ChevronRight {...ICON} className="chev" />
        </button>
      )}
    </>
  );
}