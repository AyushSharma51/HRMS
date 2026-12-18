import { ArrowRight, CalendarCheck, Wallet, WalletCards } from "lucide-react";

import { useNavigate } from "react-router-dom";

import { SLIPS } from "../../data/dashboardData";
import { Metric, PageHead } from "../../components/UI/UI";
import { ICON } from "../../utils/icons";
import { Bars } from "../../components/charts/Charts";
import "../../styles/module-pages.css";

export default function Payroll() {
  const navigate = useNavigate();
  const onHome = () => navigate("/");
  const onOpenPayslips = () => navigate("/payslips");
  return (
    <>
      <PageHead
        title="Pay runs"
        crumb="Payroll / Pay runs"
        onHome={onHome}
        actions={
          <button type="button" className="btn" onClick={onOpenPayslips}>
            View payslips <ArrowRight {...ICON} size={16} />
          </button>
        }
      />

      <div className="metrics three">
        <Metric label="Latest net pay" value="₹46,000" note={<span className="trend-up">↑ 1.5% from previous month</span>} icon={Wallet} />
        <Metric label="Latest payslip" value="Nov 2026" note="Available in recent payslips" icon={CalendarCheck} tone={1} />
        <Metric label="Previous net pay" value="₹45,000" note="Oct 2026" icon={WalletCards} tone={3} />
      </div>

      <div className="split">
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Monthly payroll</h2>
              <p>Recent monthly payroll figures.</p>
            </div>
          </div>
          <Bars />
        </section>

        <section className="card">
          <div className="card-head">
            <div>
              <h2>Recent payslips</h2>
              <p>Your latest available statements.</p>
            </div>
          </div>
          <div className="slip-list">
            {SLIPS.map((slip) => (
              <div className="slip" key={slip.m}>
                <span className="symbol">
                  <Wallet {...ICON} />
                </span>
                <div>
                  <b>{slip.m}</b>
                  <small>Net salary statement</small>
                </div>
                <strong>{slip.net}</strong>
              </div>
            ))}
          </div>
          <button type="button" className="btn-link slip-more" onClick={onOpenPayslips}>
            Open all payslips <ArrowRight {...ICON} size={16} />
          </button>
        </section>
      </div>
    </>
  );
}
