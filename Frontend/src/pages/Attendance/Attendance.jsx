
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  CalendarCheck,
  CalendarDays,
  Clock3,
  UserCheck,
  Users,
} from "lucide-react";

import { attendanceApi } from "../../api/modules/attendance.api";
import {
  DateLabel,
  Metric,
  PageHead,
  Person,
  Pill,
  TableScroll,
} from "../../components/UI/UI";

import "../../styles/module-pages.css";
import "./Attendance.css";

function getToday() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatTime(value) {
  if (!value) return "--";

  return new Date(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatHours(value) {
  if (value === null || value === undefined) return "--";

  return `${Number(value).toFixed(2)} hrs`;
}

function formatName(employee) {
  if (!employee) return "Unknown employee";

  return (
    `${employee.first_name || ""} ${employee.last_name || ""}`.trim() ||
    "Unknown employee"
  );
}

function normalizeDashboard(response) {
  return (
    response?.data?.data ??
    response?.data ??
    response?.dashboard ??
    response
  );
}

export default function Attendance() {
  const navigate = useNavigate();

  const [selectedDate, setSelectedDate] = useState(getToday());
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);

    return () => window.clearTimeout(timeoutId);
  }, [search]);

  const dashboardQuery = useQuery({
    queryKey: ["attendance", "dashboard", selectedDate],
    queryFn: async () =>
      normalizeDashboard(
        await attendanceApi.getDashboard(selectedDate)
      ),
    staleTime: 60 * 1000,
  });

  const recordsQuery = useQuery({
    queryKey: [
      "attendance",
      "records",
      selectedDate,
      debouncedSearch,
    ],
    queryFn: async () => {
      const response = await attendanceApi.getRecords({
        from_date: selectedDate,
        to_date: selectedDate,
        ...(debouncedSearch
          ? { search: debouncedSearch }
          : {}),
        sort_by: "work_date",
        sort_order: "desc",
        offset: 0,
        limit: 100,
      });

      return response?.items || [];
    },
    staleTime: 30 * 1000,
  });

  const dashboard = dashboardQuery.data ?? null;
  const records = recordsQuery.data ?? [];

  const loading =
    dashboardQuery.isLoading || recordsQuery.isLoading;

  const refreshing =
    dashboardQuery.isFetching || recordsQuery.isFetching;

  const error = dashboardQuery.error || recordsQuery.error;

  const fetchAttendance = () => {
    dashboardQuery.refetch();
    recordsQuery.refetch();
  };

  const onHome = () => navigate("/");

  return (
    <>
      <PageHead
        title="Daily Attendance Logs"
        crumb="Attendance & Leave"
        onHome={onHome}
        actions={<DateLabel />}
      />

      <section className="card" style={{ marginBottom: 20 }}>
        <div className="card-head">
          <div>
            <h2>Attendance Overview</h2>
            <p>View employee attendance for a selected date.</p>
          </div>

          <button
            type="button"
            className="btn-secondary"
            onClick={fetchAttendance}
            disabled={refreshing}
          >
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        <div
          style={{
            display: "flex",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <label>
            <span style={{ display: "block", marginBottom: 6 }}>
              Select date
            </span>

            <input
              className="attendance-date-input"
              type="date"
              value={selectedDate}
              onChange={(event) =>
                setSelectedDate(event.target.value)
              }
            />
          </label>

          <label style={{ flex: 1, minWidth: 200 }}>
            <span style={{ display: "block", marginBottom: 6 }}>
              Search employee
            </span>

            <input
              className="attendance-search-input"
              type="search"
              placeholder="Search name or employee code..."
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              style={{ width: "100%" }}
            />
          </label>
        </div>
      </section>

      {error && (
        <div
          className="card"
          style={{ padding: 16, marginBottom: 20 }}
        >
          <p style={{ color: "#dc2626", margin: 0 }}>
            {error?.response?.data?.detail ||
              error?.message ||
              "Unable to load attendance data."}
          </p>

          <button
            type="button"
            onClick={fetchAttendance}
            style={{ marginTop: 10 }}
          >
            Try again
          </button>
        </div>
      )}

      <div className="metrics three">
        <Metric
          label="Total employees"
          value={loading ? "..." : dashboard?.total_employees ?? 0}
          note="Active employees"
          icon={Users}
        />

        <Metric
          label="Present"
          value={loading ? "..." : dashboard?.present ?? 0}
          note="Employees present"
          icon={UserCheck}
          tone={1}
        />

        <Metric
          label="Late arrivals"
          value={loading ? "..." : dashboard?.late ?? 0}
          note="Late attendance records"
          icon={Clock3}
          tone={2}
        />

        <Metric
          label="Absent"
          value={loading ? "..." : dashboard?.absent ?? 0}
          note="Employees marked absent"
          icon={CalendarDays}
        />

        <Metric
          label="On leave"
          value={loading ? "..." : dashboard?.on_leave ?? 0}
          note="Employees on approved leave"
          icon={CalendarCheck}
          tone={1}
        />

        <Metric
          label="Not checked in"
          value={
            loading ? "..." : dashboard?.not_checked_in ?? 0
          }
          note="Employees without attendance"
          icon={Clock3}
          tone={2}
        />
      </div>

      <section className="card" style={{ marginTop: 24 }}>
        <div className="card-head">
          <div>
            <h2>Employee Attendance Records</h2>
            <p>
              Attendance records for {selectedDate}.
              {!loading && ` ${records.length} records displayed.`}
            </p>
          </div>
        </div>

        {loading ? (
          <div style={{ padding: 30, textAlign: "center" }}>
            Loading attendance records...
          </div>
        ) : records.length === 0 ? (
          <div style={{ padding: 30, textAlign: "center" }}>
            No attendance records found for this date.
          </div>
        ) : (
          <TableScroll label="Employee attendance records">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Employee Code</th>
                  <th>Date</th>
                  <th>Check In</th>
                  <th>Check Out</th>
                  <th>Working Hours</th>
                  <th>Work Mode</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {records.map((record) => {
                  const employee = record.employee;

                  return (
                    <tr key={record.id}>
                      <td>
                        <Person
                          name={formatName(employee)}
                          seed={record.employee_id}
                        />
                      </td>

                      <td>
                        {employee?.employee_code || "--"}
                      </td>

                      <td>{record.work_date || "--"}</td>

                      <td>{formatTime(record.check_in_at)}</td>

                      <td>{formatTime(record.check_out_at)}</td>

                      <td>{formatHours(record.total_hours)}</td>

                      <td>
                        {record.work_mode
                          ? record.work_mode.replaceAll("_", " ")
                          : "--"}
                      </td>

                      <td>
                        <Pill>
                          {record.status || "Unknown"}
                        </Pill>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableScroll>
        )}
      </section>
    </>
  );
}
