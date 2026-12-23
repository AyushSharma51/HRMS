import { useNavigate, useOutletContext } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { Eye, FileText, Receipt, Search, Wallet, WalletCards } from "lucide-react";

import { useAuth } from "../../components/auth/AuthContext";
import {
  getDesignations,
  getEmployeePayroll,
  getEmployees,
  getPayrolls,
} from "../../api/records";
import PayslipDialog from "../../components/Payslip/PayslipDialog";
import { Metric, PageHead, Person } from "../../components/UI/UI";
import { formatINR, monthName } from "../../utils/format";
import { ICON } from "../../utils/icons";
import "./PayslipsPage.css";

const periodKey = (r) => `${r.year}-${String(r.month).padStart(2, "0")}`;
const sum = (rows, pick) =>
  rows.reduce((total, r) => total + Number(pick(r) || 0), 0);

function toRecords(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.records)) return payload.records;
  return [];
}

function toList(payload, key) {
  if (Array.isArray(payload)) return payload;
  if (key && Array.isArray(payload?.[key])) return payload[key];
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
}

// Payslips backed by GET /api/payroll/ joined with the employee directory.
export default function PayslipsPage() {
  const navigate = useNavigate();
  const onHome = () => navigate("/");
  const { user } = useAuth();
  const outlet = useOutletContext() || {};
  const currentRole = outlet.currentRole || user?.role || "employee";
  const isEmployeeView = currentRole === "employee";

  const [records, setRecords] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState("");
  const [open, setOpen] = useState(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");

    const payrollPromise =
      isEmployeeView && user?.employee_id != null
        ? getEmployeePayroll(user.employee_id).catch(() => getPayrolls())
        : getPayrolls();

    const employeesPromise = isEmployeeView
      ? Promise.resolve([])
      : getEmployees().catch(() => []);

    const designationsPromise = getDesignations().catch(() => []);

    Promise.all([payrollPromise, employeesPromise, designationsPromise])
      .then(([pay, emps, desigs]) => {
        if (!alive) return;
        setRecords(toRecords(pay));
        setEmployees(toList(emps, "employees"));
        setDesignations(toList(desigs, "designations"));
      })
      .catch((e) => {
        if (alive) setError(e?.message || "Failed to load payroll records.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [isEmployeeView, user?.employee_id]);

  const employeeById = useMemo(
    () => Object.fromEntries(employees.map((e) => [e.id, e])),
    [employees]
  );
  const designationById = useMemo(
    () => Object.fromEntries(designations.map((d) => [d.id, d.title])),
    [designations]
  );

  const periods = useMemo(
    () => [...new Set(records.map(periodKey))].sort().reverse(),
    [records]
  );
  const activePeriod = period || periods[0] || "all";

  const nameOf = (r) => {
    const e = employeeById[r.employee_id];
    if (e) return `${e.first_name} ${e.last_name || ""}`.trim();
    if (r.employee_name) return r.employee_name;
    return `Employee #${r.employee_id ?? "—"}`;
  };

  const inPeriod = records.filter(
    (r) => activePeriod === "all" || periodKey(r) === activePeriod
  );
  const q = query.trim().toLowerCase();
  const rows = inPeriod
    .filter((r) => {
      if (!q) return true;
      const e = employeeById[r.employee_id];
      return [
        nameOf(r),
        e?.employee_code,
        r.employee_code,
        designationById[e?.designation_id],
        r.designation,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    })
    .sort(
      (a, b) =>
        periodKey(b).localeCompare(periodKey(a)) ||
        nameOf(a).localeCompare(nameOf(b))
    );

  const periodLabel = (key) => {
    if (key === "all") return "All periods";
    const [y, m] = key.split("-");
    return `${monthName(m)} ${y}`;
  };

  const openEmployee = open ? employeeById[open.employee_id] : null;

  return (
    <>
      <PageHead
        title={isEmployeeView ? "My payroll" : "Payslips"}
        crumb={isEmployeeView ? "My payroll" : "Payroll / Payslips"}
        onHome={onHome}
      />

      {loading ? (
        <div className="card state">Loading payroll records...</div>
      ) : error ? (
        <div className="card state error" role="status">
          {error}
        </div>
      ) : (
        <>
          <div className="metrics">
            <Metric
              label="Total net pay"
              value={formatINR(sum(inPeriod, (r) => r.net_salary))}
              icon={Wallet}
            />
            <Metric
              label="Payslips"
              value={inPeriod.length}
              icon={FileText}
              tone={1}
            />
            <Metric
              label="Gross earnings"
              value={formatINR(sum(inPeriod, (r) => r.gross_salary))}
              icon={WalletCards}
              tone={2}
            />
            <Metric
              label="Deductions"
              value={formatINR(
                sum(inPeriod, (r) => Number(r.pf || 0) + Number(r.esi || 0))
              )}
              icon={Receipt}
              tone={3}
            />
          </div>

          <section className="card pay-table">
            <div className="toolbar">
              <h2>{periodLabel(activePeriod)}</h2>
              {!isEmployeeView && (
                <div className="search-field">
                  <Search {...ICON} size={16} />
                  <input
                    aria-label="Search payslips"
                    placeholder="Find employee, code or role"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
              )}
              <select
                aria-label="Pay period"
                value={activePeriod}
                onChange={(e) => setPeriod(e.target.value)}
              >
                {periods.map((key) => (
                  <option key={key} value={key}>
                    {periodLabel(key)}
                  </option>
                ))}
                <option value="all">All periods</option>
              </select>
            </div>

            {rows.length ? (
              <div className="table-scroll" tabIndex={0} aria-label="Payslips table">
                <table>
                  <thead>
                    <tr>
                      <th>Employee</th>
                      <th>Period</th>
                      <th className="num">Basic</th>
                      <th className="num">Gross</th>
                      <th className="num">PF</th>
                      <th className="num">ESI</th>
                      <th className="num">Net pay</th>
                      <th className="num">Payslip</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => {
                      const e = employeeById[r.employee_id];
                      const code = e?.employee_code || r.employee_code;
                      const roleTitle =
                        designationById[e?.designation_id] || r.designation;
                      return (
                        <tr key={r.id}>
                          <td>
                            <Person
                              name={nameOf(r)}
                              detail={[code, roleTitle].filter(Boolean).join(" · ")}
                              seed={r.employee_id ?? r.id}
                            />
                          </td>
                          <td>{periodLabel(periodKey(r))}</td>
                          <td className="num">{formatINR(r.basic_salary)}</td>
                          <td className="num">{formatINR(r.gross_salary)}</td>
                          <td className="num">{formatINR(r.pf)}</td>
                          <td className="num">{formatINR(r.esi)}</td>
                          <td className="num">
                            <b>{formatINR(r.net_salary)}</b>
                          </td>
                          <td className="num">
                            <button
                              type="button"
                              className="btn-link"
                              onClick={() => setOpen(r)}
                              aria-label={`View payslip for ${nameOf(r)}, ${periodLabel(periodKey(r))}`}
                            >
                              <Eye {...ICON} size={16} /> View
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="empty">
                {records.length
                  ? "No payslips match this search."
                  : "No payroll records yet."}
              </p>
            )}
          </section>
        </>
      )}

      {open && (
        <PayslipDialog
          record={open}
          employee={openEmployee}
          designation={
            designationById[openEmployee?.designation_id] || open.designation
          }
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}