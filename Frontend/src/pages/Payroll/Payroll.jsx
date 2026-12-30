
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  CalendarCheck,
  Download,
  Wallet,
  WalletCards,
} from "lucide-react";
import { useNavigate, useOutletContext } from "react-router-dom";

import { payrollApi } from "../../api/modules/payroll.api";
import { Metric, PageHead } from "../../components/UI/UI";
import { formatINR, monthName } from "../../utils/format";
import { ICON } from "../../utils/icons";
import { Bars } from "../../components/charts/Charts";
import "../../styles/module-pages.css";

function toRecords(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
}

export default function Payroll() {
  const { currentRole } = useOutletContext();
  const navigate = useNavigate();

  const {
    data: records = [],
    isLoading: loading,
    error,
  } = useQuery({
    queryKey: ["payroll", "all"],
    queryFn: async () => {
      const data = await payrollApi.getPayrolls();
      return toRecords(data);
    },
    staleTime: 2 * 60 * 1000,
  });

  // Keep the shared payroll cache in its original API order. Sort only for this view
  // so other pages using ["payroll", "all"] receive consistent cached data.
  const sortedRecords = useMemo(
    () =>
      [...records].sort(
        (a, b) => b.year - a.year || b.month - a.month || b.id - a.id
      ),
    [records]
  );

  const summary = useMemo(() => {
    if (!records.length) {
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

    for (const r of records) {
      const key = `${r.year}-${String(r.month).padStart(2, "0")}`;

      const existing = byPeriod.get(key) || {
        key,
        year: r.year,
        month: r.month,
        net: 0,
        gross: 0,
      };

      existing.net += Number(r.total_net_payable ?? r.total_net_pay ?? 0);
      existing.gross += Number(r.gross_earnings ?? 0);

      byPeriod.set(key, existing);
    }

    const periods = Array.from(byPeriod.values()).sort((a, b) =>
      b.key.localeCompare(a.key)
    );

    const latest = periods[0];
    const previous = periods[1];

    let trendNote = "Based on latest pay run";

    if (latest && previous && previous.net > 0) {
      const pct = (((latest.net - previous.net) / previous.net) * 100).toFixed(1);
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
      slips: periods.slice(0, 6).map((p) => ({
        id: p.key,
        m: `${monthName(p.month, "short")} ${p.year}`,
        net: formatINR(p.net),
      })),
      bars: periods
        .slice(0, 6)
        .reverse()
        .map((p) => ({
          label: monthName(p.month, "short"),
          value: p.net,
        })),
    };
  }, [sortedRecords]);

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
      ...sortedRecords.map((r) =>
        headers.map((h) => JSON.stringify(r[h] ?? "")).join(",")
      ),
    ];

    const blob = new Blob([csvRows.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");

    a.href = url;
    a.download = "pay-runs.csv";
    a.click();

    URL.revokeObjectURL(url);
  }

  const canExport = currentRole === "admin" || currentRole === "hr";
  const onHome = () => navigate("/");
  const onOpenPayslips = () => navigate("/payslips");

  return (
    <>
      <PageHead
        title="Pay runs"
        crumb="Payroll / Pay runs"
        onHome={onHome}
        actions={
          <div className="row wrap">
            {canExport && (
              <button
                type="button"
                className="btn"
                onClick={exportCsv}
                disabled={!sortedRecords.length}
              >
                <Download {...ICON} size={16} /> Export CSV
              </button>
            )}

            <button type="button" className="btn" onClick={onOpenPayslips}>
              View payslips <ArrowRight {...ICON} size={16} />
            </button>
          </div>
        }
      />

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
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Monthly payroll</h2>
              <p>Recent monthly payroll figures.</p>
            </div>
          </div>

          <Bars data={summary.bars} />
        </section>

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
    </>
  );
}
