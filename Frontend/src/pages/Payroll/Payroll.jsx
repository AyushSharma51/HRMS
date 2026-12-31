
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Download,
  RefreshCw,
  Wallet,
  WalletCards,
  XCircle,
  AlertCircle,
} from "lucide-react";
import { useNavigate, useOutletContext } from "react-router-dom";

import { payrollApi } from "../../api/modules/payroll.api";
import { useAuth } from "../../components/auth/AuthContext";
import { Metric, Modal, PageHead } from "../../components/UI/UI";
import { formatINR, monthName } from "../../utils/format";
import { ICON } from "../../utils/icons";
import { Bars } from "../../components/charts/Charts";
import SalaryProfiles from "./SalaryProfiles";

import "../../styles/module-pages.css";
import "./Payroll.css";

function toRecords(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
}

export default function Payroll() {
  const outlet = useOutletContext() || {};
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [showGenerateModal, setShowGenerateModal] = useState(false);

  const [generateMonth, setGenerateMonth] = useState(
    String(new Date().getMonth() + 1),
  );

  const [generateYear, setGenerateYear] = useState(
    String(new Date().getFullYear()),
  );

  const [generatePayDate, setGeneratePayDate] = useState(
    new Date().toISOString().slice(0, 10),
  );

  const [generationResult, setGenerationResult] = useState(null);
  const [generationError, setGenerationError] = useState("");
  const [statusError, setStatusError] = useState("");

  const updatePayrollStatusMutation = useMutation({
    mutationFn: async ({ payrollId, status }) => {
      return payrollApi.updatePayrollStatus(payrollId, status);
    },

    onSuccess: () => {
      setStatusError("");

      queryClient.invalidateQueries({
        queryKey: ["payroll"],
      });
    },

    onError: (error) => {
      setStatusError(
        error?.message || "Unable to update payroll status. Please try again.",
      );
    },
  });

  const generatePayrollMutation = useMutation({
    mutationFn: async (payload) => {
      console.log("[PAYROLL DEBUG] Mutation started:", payload);

      try {
        const result = await payrollApi.generateBulkPayroll(payload);
        console.log("[PAYROLL DEBUG] API response received:", result);
        return result;
      } catch (error) {
        console.error("[PAYROLL DEBUG] API request failed:", error);
        console.error("[PAYROLL DEBUG] Original error:", error.cause);
        throw error;
      }
    },

    onSuccess: (result) => {
      setGenerationResult(result);
      setGenerationError("");

      queryClient.invalidateQueries({
        queryKey: ["payroll", "all"],
      });
    },

    onError: (error) => {
      setGenerationError(
        error?.message || "Unable to generate payroll. Please try again.",
      );
    },
  });

  const currentRole = String(
    outlet.currentRole || user?.role || "employee",
  ).toLowerCase();

  const [activeTab, setActiveTab] = useState("pay-runs");

  const employeeId = user?.employee_id;
  const isEmployee = currentRole === "employee";

  // ============================================================
  // FETCH PAYROLL RECORDS
  // ============================================================

  const {
    data: records = [],
    isLoading: loading,
    error,
  } = useQuery({
    queryKey: isEmployee
      ? ["payroll", "employee", employeeId]
      : ["payroll", "all"],

    queryFn: async () => {
      const data = isEmployee
        ? await payrollApi.getEmployeePayroll(employeeId)
        : await payrollApi.getPayrolls();

      return toRecords(data);
    },

    enabled: !isEmployee || Boolean(employeeId),
    staleTime: 2 * 60 * 1000,
  });

  // Sort locally without changing the shared query cache.
  const sortedRecords = useMemo(
    () =>
      [...records].sort(
        (a, b) => b.year - a.year || b.month - a.month || b.id - a.id,
      ),
    [records],
  );

  // ============================================================
  // PAYROLL SUMMARY
  // ============================================================

  const summary = useMemo(() => {
    if (!sortedRecords.length) {
      return {
        latestNet: "—",
        latestPeriod: "—",
        prevNet: "—",
        prevPeriod: "No prior run",
        trendNote: "No payroll records available",
        slips: [],
        bars: [],
      };
    }

    const byPeriod = new Map();

    for (const record of sortedRecords) {
      const key = `${record.year}-${String(record.month).padStart(2, "0")}`;

      const existing = byPeriod.get(key) || {
        key,
        year: record.year,
        month: record.month,
        net: 0,
        gross: 0,
      };

      existing.net += Number(
        record.total_net_payable ?? record.total_net_pay ?? 0,
      );

      existing.gross += Number(record.gross_earnings ?? 0);

      byPeriod.set(key, existing);
    }

    const periods = Array.from(byPeriod.values()).sort((a, b) =>
      b.key.localeCompare(a.key),
    );

    const latest = periods[0];
    const previous = periods[1];

    let trendNote = "Based on latest pay run";

    if (latest && previous && previous.net > 0) {
      const pct = (
        ((latest.net - previous.net) / previous.net) *
        100
      ).toFixed(1);

      const up = Number(pct) >= 0;

      trendNote = (
        <span className={up ? "trend-up" : "trend-down"}>
          {up ? "↑" : "↓"} {Math.abs(Number(pct))}% from previous month
        </span>
      );
    }

    return {
      latestNet: formatINR(latest.net),
      latestPeriod: `${monthName(latest.month, "short")} ${latest.year}`,

      prevNet: previous ? formatINR(previous.net) : "—",

      prevPeriod: previous
        ? `${monthName(previous.month, "short")} ${previous.year}`
        : "No prior run",

      trendNote,

      slips: periods.slice(0, 6).map((period) => ({
        id: period.key,
        m: `${monthName(period.month, "short")} ${period.year}`,
        net: formatINR(period.net),
      })),

      bars: periods
        .slice(0, 6)
        .reverse()
        .map((period) => ({
          label: monthName(period.month, "short"),
          value: period.net,
        })),
    };
  }, [sortedRecords]);

  // ============================================================
  // EXPORT PAYROLL CSV
  // ============================================================

  function exportCsv() {
    if (!sortedRecords.length) return;

    const headers = [
      "id",
      "employee_id",
      "employee_code",
      "employee_name",
      "designation",
      "month",
      "year",
      "pay_date",
      "paid_days",
      "lop_days",
      "basic",
      "house_rent_allowance",
      "special_allowance",
      "gross_earnings",
      "income_tax",
      "provident_fund",
      "employee_esi",
      "professional_tax",
      "other_deductions",
      "total_deductions",
      "total_net_pay",
      "reimbursements",
      "total_net_payable",
      "employer_pf",
      "employer_esi",
    ];

    const csvRows = [
      headers.join(","),

      ...sortedRecords.map((record) =>
        headers
          .map((header) => JSON.stringify(record[header] ?? ""))
          .join(","),
      ),
    ];

    const blob = new Blob([csvRows.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "pay-runs.csv";
    link.click();

    URL.revokeObjectURL(url);
  }

  // ============================================================
  // PERMISSIONS AND NAVIGATION
  // ============================================================

  const canExport = ["admin", "hr"].includes(currentRole);
  const canManagePayroll = ["admin", "hr"].includes(currentRole);

  const onHome = () => navigate("/");
  const onOpenPayslips = () => navigate("/payslips");

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <>
      <PageHead
        title="Payroll"
        crumb={`Payroll / ${
          activeTab === "pay-runs" ? "Pay Runs" : "Salary Profiles"
        }`}
        onHome={onHome}
        actions={
          activeTab === "pay-runs" ? (
            <div className="row wrap">
              {canManagePayroll && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setGenerationResult(null);
                    setGenerationError("");
                    setShowGenerateModal(true);
                  }}
                >
                  <RefreshCw {...ICON} size={16} />
                  Generate Payroll
                </button>
              )}

              {canExport && (
                <button
                  type="button"
                  className="btn"
                  onClick={exportCsv}
                  disabled={!sortedRecords.length}
                >
                  <Download {...ICON} size={16} />
                  Export CSV
                </button>
              )}

              <button
                type="button"
                className="btn"
                onClick={onOpenPayslips}
              >
                View payslips <ArrowRight {...ICON} size={16} />
              </button>
            </div>
          ) : null
        }
      />

      {/* ========================================================
          PAYROLL TABS
      ======================================================== */}

      <div
        className="payroll-tabs"
        role="tablist"
        aria-label="Payroll sections"
      >
        <button
          type="button"
          role="tab"
          id="payroll-tab-runs"
          aria-selected={activeTab === "pay-runs"}
          aria-controls="payroll-panel-runs"
          className={`payroll-tab ${
            activeTab === "pay-runs" ? "active" : ""
          }`}
          onClick={() => setActiveTab("pay-runs")}
        >
          Pay Runs
        </button>

        <button
          type="button"
          role="tab"
          id="payroll-tab-profiles"
          aria-selected={activeTab === "salary-profiles"}
          aria-controls="payroll-panel-profiles"
          className={`payroll-tab ${
            activeTab === "salary-profiles" ? "active" : ""
          }`}
          onClick={() => setActiveTab("salary-profiles")}
        >
          Salary Profiles
        </button>
      </div>

      {/* ========================================================
          PAY RUNS PANEL
      ======================================================== */}

      {activeTab === "pay-runs" ? (
        <section
          id="payroll-panel-runs"
          role="tabpanel"
          aria-labelledby="payroll-tab-runs"
        >
          {error && (
            <div className="card state error" role="status">
              {error.message || "Failed to load payroll records."}
            </div>
          )}

          <div className="metrics three">
            <Metric
              label="Latest net pay"
              value={loading ? "—" : summary.latestNet}
              note={summary.trendNote}
              icon={Wallet}
            />

            <Metric
              label="Latest payslip"
              value={loading ? "—" : summary.latestPeriod}
              note="Available in recent payslips"
              icon={CalendarCheck}
              tone={1}
            />

            <Metric
              label="Previous net pay"
              value={loading ? "—" : summary.prevNet}
              note={summary.prevPeriod}
              icon={WalletCards}
              tone={3}
            />
          </div>

          <div className="split">
            {/* Monthly Payroll Chart */}

            <section className="card">
              <div className="card-head">
                <div>
                  <h2>Monthly payroll</h2>
                  <p>Recent monthly payroll figures.</p>
                </div>
              </div>

              <Bars data={summary.bars} />
            </section>

            {/* Recent Payslips */}

            <section className="card">
              <div className="card-head">
                <div>
                  <h2>Recent payslips</h2>
                  <p>Your latest available statements.</p>
                </div>
              </div>

              <div className="slip-list">
                {summary.slips.length ? (
                  summary.slips.map((slip) => (
                    <div className="slip" key={slip.id}>
                      <span className="symbol">
                        <Wallet {...ICON} />
                      </span>

                      <div>
                        <b>{slip.m}</b>
                        <small>Net salary statement</small>
                      </div>

                      <strong>{slip.net}</strong>
                    </div>
                  ))
                ) : (
                  <p className="muted">No payslips available yet.</p>
                )}
              </div>

              <button
                type="button"
                className="btn-link slip-more"
                onClick={onOpenPayslips}
              >
                Open all payslips <ArrowRight {...ICON} size={16} />
              </button>
            </section>
          </div>
          {/* ========================================================
                  PAYROLL RECORDS TABLE
              ======================================================== */}

              <section className="card payroll-records-card">
                <div className="card-head">
                  <div>
                    <h2>Payroll Records</h2>
                    <p>Review, approve and track employee payroll payments.</p>
                  </div>
                </div>

                {statusError && (
                  <div className="sp-alert sp-alert-error" role="alert">
                    {statusError}
                  </div>
                )}

                {loading ? (
                  <p className="muted">Loading payroll records...</p>
                ) : sortedRecords.length === 0 ? (
                  <p className="muted">No payroll records available.</p>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Employee</th>
                          <th>Pay period</th>
                          <th>Gross earnings</th>
                          <th>Deductions</th>
                          <th>Net payable</th>
                          <th>Status</th>
                          {canManagePayroll && <th>Actions</th>}
                        </tr>
                      </thead>

                      <tbody>
                        {sortedRecords.map((record) => {
                          const isUpdating =
                            updatePayrollStatusMutation.isPending &&
                            updatePayrollStatusMutation.variables?.payrollId === record.id;

                          return (
                            <tr key={record.id}>
                              <td>
                                <strong>{record.employee_name || "—"}</strong>
                                <small className="muted">
                                  {record.employee_code || "—"}
                                </small>
                              </td>

                              <td>
                                {monthName(record.month, "short")} {record.year}
                              </td>

                              <td>{formatINR(record.gross_earnings)}</td>

                              <td>{formatINR(record.total_deductions)}</td>

                              <td>
                                <strong>
                                  {formatINR(
                                    record.total_net_payable ??
                                      record.total_net_pay ??
                                      0,
                                  )}
                                </strong>
                              </td>

                              <td>
                                <span
                                  className={`payroll-status payroll-status-${String(
                                    record.status || "draft",
                                  ).toLowerCase()}`}
                                >
                                  {record.status || "draft"}
                                </span>
                              </td>

                              {canManagePayroll && (
                                <td>
                                  {record.status === "draft" ? (
                                    <button
                                      type="button"
                                      className="btn btn-primary"
                                      disabled={updatePayrollStatusMutation.isPending}
                                      onClick={() =>
                                        updatePayrollStatusMutation.mutate({
                                          payrollId: record.id,
                                          status: "approved",
                                        })
                                      }
                                    >
                                      {isUpdating ? "Approving..." : "Approve"}
                                    </button>
                                  ) : record.status === "approved" ? (
                                    <button
                                      type="button"
                                      className="btn btn-primary"
                                      disabled={updatePayrollStatusMutation.isPending}
                                      onClick={() =>
                                        updatePayrollStatusMutation.mutate({
                                          payrollId: record.id,
                                          status: "paid",
                                        })
                                      }
                                    >
                                      {isUpdating ? "Processing..." : "Mark as Paid"}
                                    </button>
                                  ) : (
                                    <span className="muted">Completed</span>
                                  )}
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
        </section>
      ) : (
        /* ========================================================
           SALARY PROFILES PANEL
        ======================================================== */

        <section
          id="payroll-panel-profiles"
          role="tabpanel"
          aria-labelledby="payroll-tab-profiles"
        >
          <SalaryProfiles currentRole={currentRole} />
        </section>
      )}

      {/* ========================================================
          GENERATE PAYROLL MODAL
      ======================================================== */}

      {showGenerateModal && (
        <Modal
          title="Generate Monthly Payroll"
          wide
          onClose={() => {
            if (!generatePayrollMutation.isPending) {
              setShowGenerateModal(false);
            }
          }}
        >
          {!generationResult ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                setGenerationError("");

                generatePayrollMutation.mutate({
                  month: Number(generateMonth),
                  year: Number(generateYear),
                  pay_date: generatePayDate,
                });
              }}
            >
              <div className="form-grid">
                <label>
                  Payroll Month

                  <select
                    value={generateMonth}
                    onChange={(event) =>
                      setGenerateMonth(event.target.value)
                    }
                    required
                  >
                    {Array.from({ length: 12 }, (_, index) => {
                      const month = index + 1;

                      return (
                        <option key={month} value={month}>
                          {new Date(2000, index).toLocaleString("en", {
                            month: "long",
                          })}
                        </option>
                      );
                    })}
                  </select>
                </label>

                <label>
                  Payroll Year

                  <input
                    type="number"
                    min="2000"
                    max="9999"
                    value={generateYear}
                    onChange={(event) =>
                      setGenerateYear(event.target.value)
                    }
                    required
                  />
                </label>

                <label className="full">
                  Pay Date

                  <input
                    type="date"
                    value={generatePayDate}
                    onChange={(event) =>
                      setGeneratePayDate(event.target.value)
                    }
                    required
                  />
                </label>
              </div>

              <div className="payroll-generation-notice">
                <AlertCircle {...ICON} size={18} />

                <p>
                  This action generates{" "}
                  <strong>draft payroll records</strong> for eligible active
                  employees. Existing payroll records for the selected month
                  will be skipped. Generated records will not be approved or
                  marked as paid automatically.
                </p>
              </div>

              {generationError && (
                <div className="sp-alert sp-alert-error" role="alert">
                  {generationError}
                </div>
              )}

              <div className="modal-foot">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setShowGenerateModal(false)}
                  disabled={generatePayrollMutation.isPending}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={
                    generatePayrollMutation.isPending ||
                    !generateMonth ||
                    !generateYear ||
                    !generatePayDate
                  }
                >
                  <RefreshCw {...ICON} size={16} />

                  {generatePayrollMutation.isPending
                    ? "Generating..."
                    : "Generate Payroll"}
                </button>
              </div>
            </form>
          ) : (
            /* ====================================================
               GENERATION RESULTS
            ==================================================== */

            <div className="payroll-generation-results">
              <h3>Payroll Generation Summary</h3>

              <p>
                Processing completed for{" "}
                <strong>{generationResult.total_eligible}</strong> eligible
                employees.
              </p>

              <div className="payroll-generation-stats">
                <div>
                  <strong>{generationResult.created}</strong>
                  <span>Created</span>
                </div>

                <div>
                  <strong>{generationResult.skipped}</strong>
                  <span>Skipped</span>
                </div>

                <div>
                  <strong>{generationResult.failed}</strong>
                  <span>Failed</span>
                </div>
              </div>

              {generationResult.results?.length > 0 && (
                <div className="payroll-generation-list">
                  <h4>Employee Details</h4>

                  {generationResult.results.map((result) => (
                    <div
                      className={`payroll-generation-item payroll-result-${result.status}`}
                      key={result.employee_id}
                    >
                      <span className="payroll-generation-status">
                        {result.status === "created" ? (
                          <CheckCircle2 {...ICON} size={18} />
                        ) : result.status === "skipped" ? (
                          <AlertCircle {...ICON} size={18} />
                        ) : (
                          <XCircle {...ICON} size={18} />
                        )}
                      </span>

                      <div>
                        <strong>{result.employee_name}</strong>

                        {result.employee_code && (
                          <small>{result.employee_code}</small>
                        )}

                        <p>{result.message}</p>
                      </div>

                      <span className="payroll-generation-label">
                        {result.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="modal-foot">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setShowGenerateModal(false)}
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
