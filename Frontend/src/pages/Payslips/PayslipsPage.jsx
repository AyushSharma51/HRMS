import { useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { Eye, FileText, Receipt, Search, Wallet, WalletCards } from "lucide-react";

import { getDesignations, getEmployees, getPayrolls } from "../../api/records";
import PayslipDialog from "../../components/Payslip/PayslipDialog";
import { Metric, PageHead, Person } from "../../components/UI/UI";
import { formatINR, monthName } from "../../utils/format";
import { ICON } from "../../utils/icons";
import "./PayslipsPage.css";

const periodKey = (r) => `${r.year}-${String(r.month).padStart(2, "0")}`;
const sum = (rows, pick) => rows.reduce((total, r) => total + Number(pick(r) || 0), 0);

// Payslips backed by GET /api/payroll/ joined with the employee directory.
export default function PayslipsPage() {
  const navigate = useNavigate();
  const onHome = () => navigate("/");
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
    Promise.all([getPayrolls(), getEmployees(), getDesignations()])
      .then(([pay, emps, desigs]) => {
        if (!alive) return;
        setRecords(pay);
        setEmployees(emps);
        setDesignations(desigs);
      })
      .catch((e) => alive && setError(e.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const employeeById = useMemo(() => Object.fromEntries(employees.map((e) => [e.id, e])), [employees]);
  const designationById = useMemo(() => Object.fromEntries(designations.map((d) => [d.id, d.title])), [designations]);

  const periods = useMemo(() => [...new Set(records.map(periodKey))].sort().reverse(), [records]);
  const activePeriod = period || periods[0] || "all";

  const nameOf = (r) => {
    const e = employeeById[r.employee_id];
    return e ? `${e.first_name} ${e.last_name}` : `Employee #${r.employee_id}`;
  };

  const inPeriod = records.filter((r) => activePeriod === "all" || periodKey(r) === activePeriod);
  const q = query.trim().toLowerCase();
  const rows = inPeriod
    .filter((r) => {
      if (!q) return true;
      const e = employeeById[r.employee_id];
      return [nameOf(r), e?.employee_code, designationById[e?.designation_id]].join(" ").toLowerCase().includes(q);
    })
    .sort((a, b) => periodKey(b).localeCompare(periodKey(a)) || nameOf(a).localeCompare(nameOf(b)));

  const periodLabel = (key) => {
    if (key === "all") return "All periods";
    const [y, m] = key.split("-");
    return `${monthName(m)} ${y}`;
  };

  const openEmployee = open ? employeeById[open.employee_id] : null;

  return (
    <>
      <PageHead title="Payslips" crumb="Payroll / Payslips" onHome={onHome} />

      {loading ? (
        <div className="card state">Loading payroll records...</div>
      ) : error ? (
        <div className="card state error" role="status">
          {error}
        </div>
      ) : (
        <>
          <div className="metrics">
            <Metric label="Total net pay" value={formatINR(sum(inPeriod, (r) => r.net_salary))} icon={Wallet} />
            <Metric label="Payslips" value={inPeriod.length} icon={FileText} tone={1} />
            <Metric label="Gross earnings" value={formatINR(sum(inPeriod, (r) => r.gross_salary))} icon={WalletCards} tone={2} />
            <Metric label="Deductions" value={formatINR(sum(inPeriod, (r) => Number(r.pf || 0) + Number(r.esi || 0)))} icon={Receipt} tone={3} />
          </div>

          <section className="card pay-table">
            <div className="toolbar">
              <h2>{periodLabel(activePeriod)}</h2>
              <div className="search-field">
                <Search {...ICON} size={16} />
                <input
                  aria-label="Search payslips"
                  placeholder="Find employee, code or role"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <select aria-label="Pay period" value={activePeriod} onChange={(e) => setPeriod(e.target.value)}>
                {periods.map((key) => (
                  <option key={key} value={key}>
                    {periodLabel(key)}
                  </option>
                ))}
                <option value="all">All periods</option>
              </select>
            </div>

            {rows.length ? (
              <div className="table-scroll">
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
                      return (
                        <tr key={r.id}>
                          <td>
                            <Person
                              name={nameOf(r)}
                              detail={[e?.employee_code, designationById[e?.designation_id]].filter(Boolean).join(" · ")}
                              seed={r.employee_id}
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
                            <button type="button" className="btn-link" onClick={() => setOpen(r)} aria-label={`View payslip for ${nameOf(r)}, ${periodLabel(periodKey(r))}`}>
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
              <p className="empty">{records.length ? "No payslips match this search." : "No payroll records yet."}</p>
            )}
          </section>
        </>
      )}

      {open && (
        <PayslipDialog
          record={open}
          employee={openEmployee}
          designation={designationById[openEmployee?.designation_id]}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}
