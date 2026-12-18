import { useOutletContext, useNavigate } from "react-router-dom";
import { Plus, ArrowDownLeft, ArrowUpRight, ChevronDown, Download } from "lucide-react";
import { SLIPS } from "../../data/dashboardData";
import "./Home.css";
import "../../styles/module-pages.css";

export default function Home() {
  const { activeUser } = useOutletContext();
  const navigate = useNavigate();
  return (
    <div className="grid home-grid">
      <section className="card side-card">
        <div className="row"><h3>My profile</h3><button className="pill"><Plus size={12} /> Apply leave</button></div>
        <div className="stack"><i /><i /></div>
        <div className="idcard"><small>{activeUser.department} · Reports to {activeUser.reportingManager || "—"}</small><b className="idname">{activeUser.fullName}</b><div className="row"><div><small>Leave balance</small><div className="big sm">12 days</div></div><span className="up chip">CL 6 · SL 4 · EL 2</span></div></div>
        <div className="btns"><button className="ghost"><ArrowDownLeft size={14} /> Regularize</button><button className="solid"><ArrowUpRight size={14} /> Check in</button></div>
      </section>
      <section className="card promo"><small className="pin">Pinned notice</small><h2>Year-end office closure<span>25 Dec – 1 Jan</span></h2><p>Please clear pending leave requests and timesheets before 23 Dec.</p><div className="faces"><i>A</i><i>R</i><i>M</i><i className="plus">+</i></div><button className="white" onClick={() => navigate("/notices")}>Read notice</button></section>
      <section className="card pay home-pay-card"><div className="row"><div><h3>Payroll</h3><div className="big sm">₹46,000 <span className="up">↑ 1.5%</span></div></div><div className="seg"><button>Sort</button><button className="on">Month <ChevronDown size={12} /></button></div></div><div className="slips">{SLIPS.map((slip) => <div className="slip" key={slip.m}><span>{slip.m}</span><b>{slip.net}</b><button aria-label={`Download ${slip.m} payslip`}><Download size={14} /></button></div>)}</div></section>
    </div>
  );
}
