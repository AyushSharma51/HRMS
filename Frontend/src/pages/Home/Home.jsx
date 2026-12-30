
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

import { useQuery } from "@tanstack/react-query";
import { useNavigate, useOutletContext } from "react-router-dom";

import { attendanceApi } from "../../api/modules/attendance.api";
import { payrollApi } from "../../api/modules/payroll.api";
import { noticeApi } from "../../api/modules/notice.api";

import { useAuth } from "../../components/auth/AuthContext";
import { Metric, PageHead, Person, DateLabel } from "../../components/UI/UI";
import { fromKey, greeting } from "../../utils/format";
import { ICON } from "../../utils/icons";
import "./Home.css";

// Decorative wave lines for the hero banner.
const WAVES = Array.from(
  { length: 23 },
  (_, i) =>
    `M0 ${180 + i * 4} C160 ${190 - i * 4} 180 ${-120 + i * 10} 370 ${50 + i * 5} S590 ${55 + i * 4} 640 ${-90 + i * 7}`,
);

const PATHS = {
  dashboard: "/",
  employees: "/employees",
  attendance: "/attendance",
  myAttendance: "/attendance/my-attendance",
  myLeave: "/attendance/my-leave",
  leaveRequests: "/attendance/leave-requests",
  calendar: "/calendar",
  payroll: "/payroll",
  payslips: "/payslips",
  notices: "/notices",
  profile: "/profile",
};

// Get today's date in YYYY-MM-DD format.
function getToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );

  return `${values.year}-${values.month}-${values.day}`;
}

// Format a date as YYYY-MM-DD using the local timezone.
function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// Get the current week (Monday to Sunday).
// Keep this logic consistent with AuthContext.jsx.
function getCurrentWeekRange() {
  const today = new Date();
  const start = new Date(today);
  const end = new Date(today);

  const day = (today.getDay() + 6) % 7;

  start.setDate(today.getDate() - day);
  end.setDate(start.getDate() + 6);

  return {
    from: localDateString(start),
    to: localDateString(end),
  };
}

function getCurrentYear() {
  return Number(getToday().slice(0, 4));
}

function getCurrentMonth() {
  return Number(getToday().slice(5, 7));
}

// Normalize API responses.
function normalizeDashboard(response) {
  return (
    response?.data?.data ??
    response?.data ??
    response?.dashboard ??
    response ??
    null
  );
}

function normalizeRecords(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.items)) return response.items;
  if (Array.isArray(response?.payslips)) return response.payslips;
  if (Array.isArray(response?.employees)) return response.employees;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.data?.items)) return response.data.items;
  if (Array.isArray(response?.data?.data)) return response.data.data;

  return [];
}

function normalizeNotices(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.items)) return response.items;
  if (Array.isArray(response?.notices)) return response.notices;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.data?.items)) return response.data.items;

  return [];
}

function formatTime(value) {
  if (!value) return "Not checked in";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatHours(minutes) {
  if (minutes == null || !Number.isFinite(Number(minutes))) {
    return "—";
  }

  const total = Math.max(0, Number(minutes));
  const hours = Math.floor(total / 60);
  const remainingMinutes = total % 60;

  return `${hours}h ${remainingMinutes}m`;
}

function formatCurrency(value) {
  if (value == null || !Number.isFinite(Number(value))) {
    return "—";
  }

  return Number(value).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  });
}

function formatPeriod(record) {
  if (!record?.month || !record?.year) return "Latest available";

  const date = new Date(Number(record.year), Number(record.month) - 1);

  return date.toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
  });
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function Home() {
  const {
    activeUser,
    currentRole,
    employees = [],
    holidays = [],
    loadingHolidays,
    holidayError,
    loadingEmployees,
  } = useOutletContext();

  // Authenticated user information.
  const { user } = useAuth();

  const navigate = useNavigate();

  const onNavigate = (page) => {
    const path = PATHS[page];

    if (path) {
      navigate(path);
    }
  };

  const isEmployee = String(currentRole || "").toLowerCase() === "employee";

  // Use the same employee ID source as MyLeave.jsx.
  const employeeId = user?.employee_id;

  const today = getToday();
  const year = getCurrentYear();
  const month = getCurrentMonth();

  // Same weekly range used by AuthContext.jsx.
  const { from: weekFrom, to: weekTo } = getCurrentWeekRange();

  const firstName = activeUser?.fullName?.split(" ")[0] || "there";

  // ==========================================
  // ADMIN / HR ATTENDANCE
  // ==========================================

  const adminAttendanceQuery = useQuery({
    queryKey: ["attendance", "dashboard", today],
    queryFn: async () => {
      const response = await attendanceApi.getDashboard(today);
      return normalizeDashboard(response);
    },
    enabled: !isEmployee,
    staleTime: 60 * 1000,
    refetchInterval: 60 * 1000,
  });

  // ==========================================
  // EMPLOYEE ATTENDANCE
  // Reuses the same query key and date range
  // prefetched by AuthContext.jsx.
  // ==========================================

  const employeeAttendanceQuery = useQuery({
    queryKey: ["attendance", "history", employeeId, weekFrom, weekTo],
    queryFn: async () => {
      const response = await attendanceApi.getMyRecords(weekFrom, weekTo);
      return normalizeRecords(response);
    },
    enabled: isEmployee && Boolean(employeeId),
    staleTime: 60 * 1000,
  });

  const employeeSummaryQuery = useQuery({
    queryKey: ["attendance", "summary", employeeId, year, month],
    queryFn: () => attendanceApi.getMySummary(month, year),
    enabled: isEmployee && Boolean(employeeId),
    staleTime: 2 * 60 * 1000,
  });

  // ==========================================
  // EMPLOYEE LEAVE INFORMATION
  // ==========================================

  const leaveBalanceQuery = useQuery({
    queryKey: ["leaves", "balance", employeeId, year],
    queryFn: () => attendanceApi.getLeaveBalance(year),
    enabled: isEmployee && Boolean(employeeId),
    staleTime: 60 * 1000,
  });

  const myLeavesQuery = useQuery({
    queryKey: ["leaves", "my-history", employeeId, year],
    queryFn: () => attendanceApi.getMyLeaves({ year }),
    enabled: isEmployee && Boolean(employeeId),
    staleTime: 60 * 1000,
  });

  // ==========================================
  // ADMIN / HR LEAVE REQUESTS
  // ==========================================

  const leaveRequestsQuery = useQuery({
    queryKey: ["leave-requests"],
    queryFn: () =>
      attendanceApi.getLeaveRequests({
        page: 1,
        page_size: 100,
        sort_by: "created_at",
        sort_order: "desc",
      }),
    enabled: !isEmployee,
    staleTime: 60 * 1000,
  });

  // ==========================================
  // NOTICES
  // ==========================================

  const noticesQuery = useQuery({
    queryKey: ["notices", "dashboard", currentRole],
    queryFn: () =>
      noticeApi.getNotices({
        page: 1,
        page_size: 5,
        is_pinned: true,
        sort_by: "created_at",
        sort_order: "desc",
      }),
    staleTime: 60 * 1000,
    refetchInterval: 2 * 60 * 1000,
  });

  // ==========================================
  // EMPLOYEE PAYROLL
  // ==========================================

  const employeePayrollQuery = useQuery({
    queryKey: ["payroll", "employee", employeeId],
    queryFn: async () => {
      const response = await payrollApi.getEmployeePayroll(employeeId);
      return normalizeRecords(response);
    },
    enabled: isEmployee && Boolean(employeeId),
    staleTime: 2 * 60 * 1000,
  });

  // ==========================================
  // DERIVED DATA
  // ==========================================

  const employeeRecords = employeeAttendanceQuery.data ?? [];

  const todayRecord =
    employeeRecords.find((record) => record.work_date === today) ?? null;

  const employeeSummary = employeeSummaryQuery.data ?? null;

  const leaveBalances = normalizeRecords(leaveBalanceQuery.data);

  const leaveHistory = normalizeRecords(myLeavesQuery.data);

  const remainingLeaveDays = leaveBalances.reduce(
    (total, item) => total + (Number(item.remaining) || 0),
    0,
  );

  const pendingMyLeaves = leaveHistory.filter(
    (item) =>
      String(item.status || "")
        .trim()
        .toLowerCase() === "pending",
  );

  const adminAttendance = adminAttendanceQuery.data ?? null;

  const adminLeaveRequests = normalizeRecords(leaveRequestsQuery.data);

  const pendingLeaveRequests = adminLeaveRequests.filter(
    (item) =>
      String(item.status || "")
        .trim()
        .toLowerCase() === "pending",
  );

  const notices = normalizeNotices(noticesQuery.data);

  const latestNotice =
    notices.find((notice) => notice.is_pinned) ?? notices[0] ?? null;

  const employeePayrollRecords = employeePayrollQuery.data ?? [];

  const latestPayroll = [...employeePayrollRecords].sort(
    (a, b) =>
      Number(b.year) - Number(a.year) ||
      Number(b.month) - Number(a.month) ||
      Number(b.id) - Number(a.id),
  )[0];

  const presentCount = Number(adminAttendance?.present) || 0;
  const lateCount = Number(adminAttendance?.late) || 0;
  const absentCount = Number(adminAttendance?.absent) || 0;
  const onLeaveCount = Number(adminAttendance?.on_leave) || 0;

  const checkInTime = formatTime(todayRecord?.check_in_at);

  const workingMinutes =
    todayRecord?.check_in_at && !todayRecord?.check_out_at
      ? null
      : todayRecord?.total_minutes;

  const isCheckedIn = Boolean(
    todayRecord?.check_in_at && !todayRecord?.check_out_at,
  );

  const isCheckedOut = Boolean(todayRecord?.check_out_at);

  const attendanceStatus = isCheckedIn
    ? "Currently working"
    : isCheckedOut
      ? "Checked out"
      : "Not checked in";

  const nextHoliday = holidays[0];

  return (
    <>
      <PageHead title="Dashboard" actions={<DateLabel />} />

      {/* Welcome banner */}
      <section className="hero">
        <svg
          className="waves"
          viewBox="0 0 600 150"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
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
          onClick={() => onNavigate(isEmployee ? "myLeave" : "notices")}
        >
          {isEmployee ? "+ Request leave" : "View notices"}
          <ArrowRight {...ICON} size={17} />
        </button>
      </section>

      {/* ======================================
          EMPLOYEE DASHBOARD
      ====================================== */}

      {isEmployee ? (
        <>
          <div className="metrics">
            <Metric
              label="Check-in"
              value={
                employeeAttendanceQuery.isLoading
                  ? "..."
                  : todayRecord?.check_in_at
                    ? checkInTime
                    : "Not yet"
              }
              note={attendanceStatus}
              icon={Clock3}
              onClick={() => onNavigate("myAttendance")}
            />

            <Metric
              label="Leave remaining"
              value={
                leaveBalanceQuery.isLoading
                  ? "..."
                  : `${remainingLeaveDays} days`
              }
              icon={CalendarDays}
              tone={1}
              onClick={() => onNavigate("myLeave")}
            />

            <Metric
              label="Leave requests"
              value={myLeavesQuery.isLoading ? "..." : pendingMyLeaves.length}
              note="Awaiting approval"
              icon={ClipboardList}
              tone={2}
              onClick={() => onNavigate("myLeave")}
            />

            <Metric
              label="Latest net pay"
              value={
                employeePayrollQuery.isLoading
                  ? "..."
                  : formatCurrency(
                      latestPayroll?.total_net_payable ??
                        latestPayroll?.total_net_pay,
                    )
              }
              note={
                latestPayroll
                  ? formatPeriod(latestPayroll)
                  : "No payroll record"
              }
              icon={Wallet}
              tone={3}
              onClick={() => onNavigate("payslips")}
            />
          </div>

          <div className="split">
            <section className="card trend-card">
              <div className="card-head">
                <div>
                  <h2>My attendance summary</h2>
                  <p>
                    Attendance information for {month}/{year}.
                  </p>
                </div>

                <button
                  type="button"
                  className="btn-link"
                  onClick={() => onNavigate("myAttendance")}
                >
                  Details <ArrowRight {...ICON} size={16} />
                </button>
              </div>

              {employeeSummaryQuery.isLoading ? (
                <p className="muted">Loading attendance summary...</p>
              ) : employeeSummaryQuery.isError ? (
                <p className="muted">Unable to load attendance summary.</p>
              ) : (
                <div className="rules">
                  <div className="rule">
                    <span>Present days</span>
                    <b>
                      {employeeSummary?.present_days ??
                        employeeSummary?.present ??
                        0}
                    </b>
                  </div>

                  <div className="rule">
                    <span>Absent days</span>
                    <b>
                      {employeeSummary?.absent_days ??
                        employeeSummary?.absent ??
                        0}
                    </b>
                  </div>

                  <div className="rule">
                    <span>Late days</span>
                    <b>
                      {employeeSummary?.late_days ?? employeeSummary?.late ?? 0}
                    </b>
                  </div>

                  <div className="rule">
                    <span>Total working hours</span>
                    <b>
                      {employeeSummary?.total_working_hours ??
                        formatHours(employeeSummary?.total_minutes)}
                    </b>
                  </div>
                </div>
              )}
            </section>

            <section className="card">
              <div className="card-head">
                <h2>Today's attendance</h2>

                <button
                  type="button"
                  className="btn-link"
                  onClick={() => onNavigate("myAttendance")}
                >
                  My attendance <ArrowRight {...ICON} size={16} />
                </button>
              </div>

              {employeeAttendanceQuery.isLoading ? (
                <p className="muted">Loading today's attendance...</p>
              ) : employeeAttendanceQuery.isError ? (
                <p className="muted">Unable to load today's attendance.</p>
              ) : (
                <div className="rules">
                  <div className="rule">
                    <span>Status</span>
                    <b>{attendanceStatus}</b>
                  </div>

                  <div className="rule">
                    <span>Check-in</span>
                    <b>{checkInTime}</b>
                  </div>

                  <div className="rule">
                    <span>Check-out</span>
                    <b>{formatTime(todayRecord?.check_out_at)}</b>
                  </div>

                  <div className="rule">
                    <span>Working hours</span>
                    <b>
                      {isCheckedIn
                        ? "In progress"
                        : formatHours(workingMinutes)}
                    </b>
                  </div>
                </div>
              )}
            </section>
          </div>

          <div className="grid-3">
            <section className="card overview-profile">
              <div className="card-head">
                <h2>My profile</h2>
              </div>

              <Person
                name={activeUser?.fullName || "Employee"}
                detail={activeUser?.jobTitle || "Employee"}
                seed={activeUser?.id}
              />

              <div className="rules">
                <div className="rule">
                  <span>Department</span>
                  <b>{activeUser?.department || "—"}</b>
                </div>

                <div className="rule">
                  <span>Reports to</span>
                  <b>{activeUser?.reportingManager || "—"}</b>
                </div>
              </div>

              <button
                type="button"
                className="btn"
                onClick={() => onNavigate("profile")}
              >
                View profile <ArrowRight {...ICON} size={16} />
              </button>
            </section>

            <section className="card notice-card">
              <div className="card-head">
                <span className="pill info">
                  <Megaphone {...ICON} size={14} />
                  {latestNotice?.is_pinned ? "Pinned notice" : "Latest notice"}
                </span>
              </div>

              {noticesQuery.isLoading ? (
                <p className="muted">Loading notices...</p>
              ) : noticesQuery.isError ? (
                <p className="muted">Unable to load notices.</p>
              ) : latestNotice ? (
                <>
                  <h2>{latestNotice.title}</h2>

                  <small className="notice-when">
                    {formatDate(
                      latestNotice.created_at || latestNotice.scheduled_at,
                    )}
                  </small>

                  <p>{latestNotice.body}</p>
                </>
              ) : (
                <p className="muted">No pinned notices available.</p>
              )}

              <button
                type="button"
                className="btn"
                onClick={() => onNavigate("notices")}
              >
                Open notices <ArrowRight {...ICON} size={16} />
              </button>
            </section>

            <section className="card">
              <div className="card-head">
                <h2>Leave balance</h2>
              </div>

              {leaveBalanceQuery.isLoading ? (
                <p className="muted">Loading leave balance...</p>
              ) : leaveBalanceQuery.isError ? (
                <p className="muted">Unable to load leave balance.</p>
              ) : leaveBalances.length ? (
                <div className="rules">
                  {leaveBalances.slice(0, 4).map((item) => (
                    <div className="rule" key={item.leave_type}>
                      <span>{item.leave_type}</span>
                      <b>{item.remaining} days</b>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="muted">No leave balance available.</p>
              )}

              <button
                type="button"
                className="btn"
                onClick={() => onNavigate("myLeave")}
              >
                View my leave <ArrowRight {...ICON} size={16} />
              </button>
            </section>
          </div>
        </>
      ) : (
        /* ======================================
           ADMIN / HR DASHBOARD
        ====================================== */
        <>
          <div className="metrics">
            <Metric
              label="Employees"
              value={loadingEmployees ? "..." : employees.length}
              icon={Users}
              onClick={() => onNavigate("employees")}
            />

            <Metric
              label="Present today"
              value={adminAttendanceQuery.isLoading ? "..." : presentCount}
              icon={UserCheck}
              tone={1}
              onClick={() => onNavigate("attendance")}
            />

            <Metric
              label="Absent today"
              value={adminAttendanceQuery.isLoading ? "..." : absentCount}
              icon={UserX}
              tone={2}
              onClick={() => onNavigate("attendance")}
            />

            <Metric
              label="On leave"
              value={adminAttendanceQuery.isLoading ? "..." : onLeaveCount}
              icon={CalendarDays}
              tone={3}
              onClick={() => onNavigate("attendance")}
            />
          </div>

          <div className="split">
            <section className="card trend-card">
              <div className="card-head">
                <div>
                  <h2>Today's attendance overview</h2>
                  <p>Live attendance summary for {formatDate(today)}.</p>
                </div>

                <button
                  type="button"
                  className="btn-link"
                  onClick={() => onNavigate("attendance")}
                >
                  View logs <ArrowRight {...ICON} size={16} />
                </button>
              </div>

              {adminAttendanceQuery.isLoading ? (
                <p className="muted">Loading attendance data...</p>
              ) : adminAttendanceQuery.isError ? (
                <p className="muted">Unable to load attendance data.</p>
              ) : (
                <div className="rules">
                  <div className="rule">
                    <span>Total employees</span>
                    <b>{adminAttendance?.total_employees ?? 0}</b>
                  </div>

                  <div className="rule">
                    <span>Present (including late)</span>
                    <b>{presentCount}</b>
                  </div>

                  <div className="rule">
                    <span>Late arrivals</span>
                    <b>{lateCount}</b>
                  </div>

                  <div className="rule">
                    <span>Not checked in</span>
                    <b>{adminAttendance?.not_checked_in ?? 0}</b>
                  </div>
                </div>
              )}
            </section>

            <section className="card">
              <div className="card-head">
                <h2>Pending leave requests</h2>

                <button
                  type="button"
                  className="btn-link"
                  onClick={() => onNavigate("leaveRequests")}
                >
                  Review <ArrowRight {...ICON} size={16} />
                </button>
              </div>

              {leaveRequestsQuery.isLoading ? (
                <p className="muted">Loading leave requests...</p>
              ) : leaveRequestsQuery.isError ? (
                <p className="muted">Unable to load leave requests.</p>
              ) : (
                <>
                  <div className="rules">
                    <div className="rule">
                      <span>Pending applications</span>
                      <b>{pendingLeaveRequests.length}</b>
                    </div>
                  </div>

                  {pendingLeaveRequests.length ? (
                    <ul className="slots">
                      {pendingLeaveRequests.slice(0, 4).map((item) => (
                        <li className="slot" key={item.id}>
                          <time>{formatDate(item.from_date)}</time>
                          <div>
                            <b>
                              {item.employee?.first_name ||
                                item.employee_name ||
                                "Employee"}
                            </b>
                            <small>
                              {item.leave_type} · {item.total_days} days
                            </small>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="muted">No pending leave requests.</p>
                  )}
                </>
              )}
            </section>
          </div>

          <div className="grid-3">
            <section className="card overview-profile">
              <div className="card-head">
                <h2>My profile</h2>
              </div>

              <Person
                name={activeUser?.fullName || "Administrator"}
                detail={activeUser?.jobTitle || currentRole}
                seed={activeUser?.id}
              />

              <div className="rules">
                <div className="rule">
                  <span>Department</span>
                  <b>{activeUser?.department || "—"}</b>
                </div>

                <div className="rule">
                  <span>Reports to</span>
                  <b>{activeUser?.reportingManager || "—"}</b>
                </div>
              </div>

              <button
                type="button"
                className="btn"
                onClick={() => onNavigate("profile")}
              >
                View profile <ArrowRight {...ICON} size={16} />
              </button>
            </section>

            <section className="card notice-card">
              <div className="card-head">
                <span className="pill info">
                  <Megaphone {...ICON} size={14} />
                  Pinned notice
                </span>
              </div>

              {noticesQuery.isLoading ? (
                <p className="muted">Loading notices...</p>
              ) : noticesQuery.isError ? (
                <p className="muted">Unable to load notices.</p>
              ) : latestNotice ? (
                <>
                  <h2>{latestNotice.title}</h2>

                  <small className="notice-when">
                    {formatDate(
                      latestNotice.created_at || latestNotice.scheduled_at,
                    )}
                  </small>

                  <p>{latestNotice.body}</p>
                </>
              ) : (
                <p className="muted">No pinned notices available.</p>
              )}

              <button
                type="button"
                className="btn"
                onClick={() => onNavigate("notices")}
              >
                Open notices <ArrowRight {...ICON} size={16} />
              </button>
            </section>

            <section className="card">
              <div className="card-head">
                <h2>Attendance details</h2>
              </div>

              {adminAttendanceQuery.isLoading ? (
                <p className="muted">Loading attendance...</p>
              ) : adminAttendanceQuery.isError ? (
                <p className="muted">Unable to load attendance.</p>
              ) : (
                <div className="rules">
                  <div className="rule">
                    <span>Present</span>
                    <b>{presentCount}</b>
                  </div>

                  <div className="rule">
                    <span>Absent</span>
                    <b>{absentCount}</b>
                  </div>

                  <div className="rule">
                    <span>On leave</span>
                    <b>{onLeaveCount}</b>
                  </div>

                  <div className="rule">
                    <span>Average working hours</span>
                    <b>{formatHours(adminAttendance?.average_minutes)}</b>
                  </div>
                </div>
              )}

              <button
                type="button"
                className="btn"
                onClick={() => onNavigate("attendance")}
              >
                Attendance logs <ArrowRight {...ICON} size={16} />
              </button>
            </section>
          </div>
        </>
      )}

      {/* Next upcoming holiday */}
      {loadingHolidays ? (
        <div className="next-holiday">
          <span>Loading upcoming holidays...</span>
        </div>
      ) : holidayError ? (
        <div className="next-holiday">
          <span>Unable to load upcoming holidays.</span>
        </div>
      ) : nextHoliday ? (
        <button
          type="button"
          className="next-holiday"
          onClick={() => onNavigate("calendar")}
        >
          <span className="symbol tone1">
            <CalendarDays {...ICON} />
          </span>

          <div>
            <small>
              Next holiday ·{" "}
              {fromKey(nextHoliday.date).toLocaleDateString("en-GB", {
                weekday: "short",
                day: "numeric",
                month: "short",
              })}
            </small>

            <b>{nextHoliday.name}</b>
          </div>

          <ChevronRight {...ICON} className="chev" />
        </button>
      ) : null}
    </>
  );
}
