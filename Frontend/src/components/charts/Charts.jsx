import { useId } from "react";
import { BASE, MONTHS } from "../../data/dashboardData";
import "./Charts.css";

// Attendance trend drawn with SVG (same data and scale as before, restyled).
export function AreaChart({ data }) {
  const gradientId = useId();
  const W = 640;
  const H = 170;
  const lo = 60;
  const hi = 100;

  // Convert attendance values into SVG coordinates
  const pts = data.map((v, i) => [(i * W) / (data.length - 1), H - ((v - lo) / (hi - lo)) * H]);

  // Smooth line through the points
  const line = pts
    .map((p, i) => {
      if (!i) return `M${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
      const prev = pts[i - 1];
      const mid = ((prev[0] + p[0]) / 2).toFixed(1);
      return `C${mid} ${prev[1].toFixed(1)} ${mid} ${p[1].toFixed(1)} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
    })
    .join(" ");

  // Highlighted point and its tooltip
  const tip = pts[Math.floor(pts.length * 0.62)];

  return (
    <div className="area-chart">
      <div className="yaxis" aria-hidden="true">
        <span>100%</span>
        <span>90%</span>
        <span>80%</span>
        <span>70%</span>
        <span>60%</span>
      </div>
      <div className="plot">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Attendance percentage trend">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#3d9ffb" stopOpacity=".28" />
              <stop offset="1" stopColor="#3d9ffb" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 1, 2, 3, 4].map((i) => (
            <line key={i} className="gridline" x1="0" x2={W} y1={(H / 4) * i} y2={(H / 4) * i} vectorEffect="non-scaling-stroke" />
          ))}
          <path d={`${line} L${W} ${H} L0 ${H} Z`} fill={`url(#${gradientId})`} />
          <path d={line} className="trend-line" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="dot" style={{ left: `${(tip[0] / W) * 100}%`, top: `${(tip[1] / H) * 100}%` }} />
        <div className="tip" style={{ left: `${(tip[0] / W) * 100}%`, top: `${(tip[1] / H) * 100}%` }}>
          <small>09 Dec, 2026</small>
          <b>{BASE[30].toFixed(1)}% present</b>
        </div>
      </div>
      <div className="xaxis" aria-hidden="true">
        {MONTHS.map((m) => (
          <span key={m}>{m}</span>
        ))}
      </div>
    </div>
  );
}

// Monthly payroll figures as vertical bars.

// Monthly payroll figures as vertical bars.
export function Bars({ data = [] }) {
  const series = Array.isArray(data) ? data : [];
  const max = Math.max(...series.map((d) => Number(d.value) || 0), 1);

  if (!series.length) {
    return (
      <div className="bars-empty">
        No payroll data available for this period.
      </div>
    );
  }

  return (
    <div className="bars" role="img" aria-label="Monthly payroll in rupees">
      {series.map((item, i) => {
        const value = Number(item.value) || 0;
        const kLabel =
          value >= 1000 ? `₹${Math.round(value / 1000)}k` : `₹${value}`;

        return (
          <div
            key={`${item.label}-${i}`}
            className={i === series.length - 1 ? "barcol hot" : "barcol"}
          >
            <span className="bl">{kLabel}</span>
            <div className="bar-track">
              <i style={{ height: `${(value / max) * 100}%` }} />
            </div>
            <small>{item.label}</small>
          </div>
        );
      })}
    </div>
  );
}
