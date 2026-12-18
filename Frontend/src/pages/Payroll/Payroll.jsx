import { Wallet, Download } from "lucide-react";
import { SLIPS } from "../../data/dashboardData";
import "../../styles/module-pages.css";
import "./Payroll.css";

export default function Payroll() {
 return <section className="module-page"><div className="module-heading"><div><span className="eyebrow">COMPENSATION</span><h1>Payroll</h1><p>Review monthly payroll figures and recent payslips.</p></div><span className="module-heading-meta"><Wallet size={18} />Payroll overview</span></div><div className="metric-grid"><article className="metric-card"><span>Latest net pay</span><strong>₹46,000</strong><small className="metric-positive">↑ 1.5% from previous month</small></article><article className="metric-card"><span>Latest payslip</span><strong>Nov 2026</strong><small>Available in recent payslips</small></article><article className="metric-card"><span>Previous net pay</span><strong>₹45,000</strong><small>Oct 2026</small></article></div><section className="module-panel"><div className="panel-heading"><div><h2>Recent payslips</h2><p>Your latest available statements.</p></div></div><div className="page-slip-list">{SLIPS.map((slip) => <div className="page-slip" key={slip.m}><div><b>{slip.m}</b><small>Net salary statement</small></div><strong>{slip.net}</strong><button type="button" aria-label={`Download ${slip.m} payslip`}><Download size={16} /></button></div>)}</div></section></section>;
}
