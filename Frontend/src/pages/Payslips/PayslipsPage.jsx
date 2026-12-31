
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useOutletContext } from "react-router-dom";
import {
  Download,
  FileText,
  Receipt,
  Search,
  Wallet,
  WalletCards,
} from "lucide-react";

import { useAuth } from "../../components/auth/AuthContext";
import { payrollApi } from "../../api/modules/payroll.api";
import { employeeApi } from "../../api/modules/employee.api";
import { designationApi } from "../../api/modules/designation.api";
import { Metric, PageHead, Person, TableScroll } from "../../components/UI/UI";
import { formatINR, monthName } from "../../utils/format";
import { ICON } from "../../utils/icons";
import "./PayslipsPage.css";

const periodKey = (r) =>
  `${r.year}-${String(r.month).padStart(2, "0")}`;

const sum = (rows, pick) =>
  rows.reduce((total, r) => total + Number(pick(r) || 0), 0);

function toRecords(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
}

function toList(payload, key) {
  if (Array.isArray(payload)) return payload;
  if (key && Array.isArray(payload?.[key])) return payload[key];
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
}

// Download the PDF Blob returned by the backend.
function savePdf(blob, filename) {
  const pdfBlob = new Blob([blob], {
    type: "application/pdf",
  });

  const url = window.URL.createObjectURL(pdfBlob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  window.URL.revokeObjectURL(url);
}

export default function PayslipsPage() {
  const navigate = useNavigate();
  const onHome = () => navigate("/");

  const { user } = useAuth();
  const outlet = useOutletContext() || {};

  const currentRole = outlet.currentRole || user?.role || "employee";
  const isEmployeeView = currentRole === "employee";
  const employeeId = user?.employee_id;

  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState("");
  const [downloadingId, setDownloadingId] = useState(null);
  const [downloadError, setDownloadError] = useState("");

  // Payroll records
  const payrollQuery = useQuery({
    queryKey: isEmployeeView
      ? ["payroll", "employee", employeeId]
      : ["payroll", "all"],
    queryFn: async () => {
      const data = isEmployeeView
        ? await payrollApi.getEmployeePayroll(employeeId)
        : await payrollApi.getPayrolls();

      return toRecords(data);
    },
    enabled: !isEmployeeView || Boolean(employeeId),
    staleTime: 2 * 60 * 1000,
  });

  // Employee directory: HR/Admin only
  const employeesQuery = useQuery({
    queryKey: ["employees", "directory", 1],
    queryFn: async () => {
      try {
        const data = await employeeApi.getEmployees(1);
        return toList(data, "employees");
      } catch {
        return [];
      }
    },
    enabled: !isEmployeeView,
    staleTime: 2 * 60 * 1000,
  });

  // Designations
  const designationsQuery = useQuery({
    queryKey: ["designations", 1],
    queryFn: async () => {
      try {
        const data = await designationApi.getDesignations(1);
        return toList(data, "designations");
      } catch {
        return [];
      }
    },
    staleTime: 15 * 60 * 1000,
  });

  const records = payrollQuery.data || [];
  const employees = employeesQuery.data || [];
  const designations = designationsQuery.data || [];

  const loading =
    payrollQuery.isLoading ||
    employeesQuery.isLoading ||
    designationsQuery.isLoading;

  const missingEmployeeId = isEmployeeView && !employeeId;

  const error = payrollQuery.error;

  // Lookup maps
  const employeeById = useMemo(
    () => Object.fromEntries(employees.map((e) => [e.id, e])),
    [employees]
  );

  const designationById = useMemo(
    () => Object.fromEntries(designations.map((d) => [d.id, d.title])),
    [designations]
  );

  // Available payroll periods
  const periods = useMemo(
    () => [...new Set(records.map(periodKey))].sort().reverse(),
    [records]
  );

  const activePeriod = period || periods[0] || "all";

  const nameOf = (r) => {
    if (r.employee_name) return r.employee_name;

    const employee = employeeById[r.employee_id];

    if (employee) {
      return `${employee.first_name} ${employee.last_name || ""}`.trim();
    }

    return `Employee #${r.employee_id ?? "—"}`;
  };

  const inPeriod = records.filter(
    (r) => activePeriod === "all" || periodKey(r) === activePeriod
  );

  const q = query.trim().toLowerCase();

  const rows = inPeriod
    .filter((r) => {
      if (!q) return true;

      const employee = employeeById[r.employee_id];

      return [
        nameOf(r),
        r.employee_code,
        employee?.employee_code,
        r.designation,
        designationById[employee?.designation_id],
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

    const [year, month] = key.split("-");
    return `${monthName(month)} ${year}`;
  };

  // Download the original payslip PDF from the backend.
  const handleDownload = async (record) => {
    const downloadKey = record.id;

    try {
      setDownloadError("");
      setDownloadingId(downloadKey);

      const year = record.year;
      const month = record.month;

      let pdfBlob;

      if (isEmployeeView) {
        // Employee downloads their own payslip.
        pdfBlob = await payrollApi.downloadMyPayslip(year, month);
      } else {
        // Admin/HR downloads the selected employee's payslip.
        pdfBlob = await payrollApi.downloadEmployeePayslip(
          record.employee_id,
          year,
          month
        );
      }

      const employee = employeeById[record.employee_id];
      const employeeCode =
        record.employee_code || employee?.employee_code || record.employee_id;

      const filename =
        `payslip-${employeeCode}-${year}-${String(month).padStart(2, "0")}.pdf`;

      savePdf(pdfBlob, filename);
    } catch (err) {
      console.error("Payslip download failed:", err);

      setDownloadError(
        err.message || "Unable to download payslip. Please try again."
      );
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <>
      <PageHead
        title={isEmployeeView ? "My payroll" : "Payslips"}
        crumb={isEmployeeView ? "My payroll" : "Payroll / Payslips"}
        onHome={onHome}
      />

      {missingEmployeeId ? (
        <div className="card state error" role="status">
          Your employee profile is not linked to this account.
          Please contact HR.
        </div>
      ) : loading ? (
        <div className="card state">
          Loading payroll records...
        </div>
      ) : error ? (
        <div className="card state error" role="status">
          {error.message || "Failed to load payroll records."}
        </div>
      ) : (
        <>
          <div className="metrics">
            <Metric
              label="Total net payable"
              value={formatINR(sum(inPeriod, (r) => r.total_net_payable))}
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
              value={formatINR(sum(inPeriod, (r) => r.gross_earnings))}
              icon={WalletCards}
              tone={2}
            />

            <Metric
              label="Total deductions"
              value={formatINR(sum(inPeriod, (r) => r.total_deductions))}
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

            {downloadError && (
              <div className="card state error" role="alert">
                {downloadError}
              </div>
            )}

            {rows.length ? (
              <TableScroll label="Payslips table">
                <table>
                  <thead>
                    <tr>
                      <th>Employee</th>
                      <th>Period</th>
                      <th className="num">Basic</th>
                      <th className="num">Gross</th>
                      <th className="num">PF</th>
                      <th className="num">ESI</th>
                      <th className="num">Deductions</th>
                      <th className="num">Net payable</th>
                      <th className="num">Payslip</th>
                    </tr>
                  </thead>

                  <tbody>
                    {rows.map((r) => {
                      const employee = employeeById[r.employee_id];
                      const code = r.employee_code || employee?.employee_code;

                      const roleTitle =
                        r.designation ||
                        designationById[employee?.designation_id];

                      const isDownloading = downloadingId === r.id;
                      const canDownload = ["approved", "paid"].includes(
                        String(r.status || "").toLowerCase()
                      );

                      return (
                        <tr key={r.id}>
                          <td>
                            <Person
                              name={nameOf(r)}
                              detail={[code, roleTitle]
                                .filter(Boolean)
                                .join(" · ")}
                              seed={r.employee_id ?? r.id}
                            />
                          </td>

                          <td>{periodLabel(periodKey(r))}</td>

                          <td className="num">
                            {formatINR(r.basic)}
                          </td>

                          <td className="num">
                            {formatINR(r.gross_earnings)}
                          </td>

                          <td className="num">
                            {formatINR(r.provident_fund)}
                          </td>

                          <td className="num">
                            {formatINR(r.employee_esi)}
                          </td>

                          <td className="num">
                            {formatINR(r.total_deductions)}
                          </td>

                          <td className="num">
                            <b>{formatINR(r.total_net_payable)}</b>
                          </td>

                          <td className="num">
                            {canDownload ? (
                              <button
                                type="button"
                                className="btn-link"
                                onClick={() => handleDownload(r)}
                                disabled={downloadingId !== null}
                                aria-label={`Download payslip for ${nameOf(r)}, ${periodLabel(periodKey(r))}`}
                              >
                                <Download {...ICON} size={16} />
                                {isDownloading ? "Downloading..." : "Download"}
                              </button>
                            ) : (
                              <span
                                className={`payslip-status payslip-status-${String(
                                  r.status || "draft"
                                ).toLowerCase()}`}
                                title="Payslip becomes available after approval"
                              >
                                {String(r.status || "draft").toLowerCase() === "draft"
                                  ? "Not approved"
                                  : r.status}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </TableScroll>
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
    </>
  );
}
