import { CalendarCheck, CalendarDays, UserCheck } from "lucide-react";

import { useNavigate, useOutletContext } from "react-router-dom";

import { BASE, RANGES } from "../../data/dashboardData";
import { DateLabel, Metric, PageHead } from "../../components/UI/UI";
import { AreaChart } from "../../components/charts/Charts";
import "../../styles/module-pages.css";

// Leave allocation shown in the breakdown card (same figures as before).
const LEAVE = [
  { label: "Casual leave", days: 6, share: 60 },
  { label: "Sick leave", days: 4, share: 40 },
  { label: "Earned leave", days: 2, share: 20 },
];

export default function Attendance() {
  const { range, setRange: onRangeChange } = useOutletContext();
  const navigate = useNavigate();
  const onHome = () => navigate("/");
  const data = BASE.slice(-RANGES[range]);

  return (
    <>
      <PageHead title="Attendance & Leave" crumb="Attendance & Leave" onHome={onHome} actions={<DateLabel />} />

      <div className="metrics three">
        <Metric label="Attendance rate" value="94.2%" note={<span className="trend-up">↑ 2.1% from last period</span>} icon={UserCheck} tone={1} />
        <Metric label="Working days this month" value="22" note="Based on current calendar" icon={CalendarCheck} />
        <Metric label="Leave balance" value="12 days" note="CL 6 · SL 4 · EL 2" icon={CalendarDays} tone={2} />
      </div>


      <section className="card">
        <div className="card-head">
          <div>
            <h2>Attendance trend</h2>
            <p>Attendance percentage over the selected period.</p>
          </div>
          <div className="seg" role="group" aria-label="Chart range">
            {Object.keys(RANGES).map((r) => (
              <button type="button" key={r} className={r === range ? "on" : ""} aria-pressed={r === range} onClick={() => onRangeChange(r)}>
                {r}
              </button>
            ))}
          </div>
        </div>
        <AreaChart data={data} />
        <div className="chart-legend">
          <span>
            <i />
            Present
          </span>
          <span>
            <i className="alt" />
            Approved leave
          </span>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <h2>Leave balance breakdown</h2>
            <p>Your available leave allocation.</p>
          </div>
        </div>
        <div className="leave-rows">
          {LEAVE.map((row) => (
            <div className="leave-row" key={row.label}>
              <span>{row.label}</span>
              <div className="leave-track">
                <i style={{ width: `${row.share}%` }} />
              </div>
              <b>{row.days} days</b>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
