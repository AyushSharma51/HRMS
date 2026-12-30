
import { useId } from "react";
import "./Charts.css";

// Attendance trend based on real API data.
export function AreaChart({ data = [], labels = [] }) {
  const gradientId = useId();

  const W = 640;
  const H = 170;
  const lo = 0;
  const hi = 100;

  const values = Array.isArray(data)
    ? data.map((value) => Number(value)).filter(Number.isFinite)
    : [];

  if (!values.length) {
    return (
      <div className="bars-empty">
        No attendance data available for this period.
      </div>
    );
  }

  const pts = values.map((value, i) => [
    values.length === 1 ? W / 2 : (i * W) / (values.length - 1),
    H - (Math.min(100, Math.max(0, value)) / 100) * H,
  ]);

  const line = pts
    .map((point, i) => {
      if (i === 0) {
        return `M${point[0].toFixed(1)} ${point[1].toFixed(1)}`;
      }

      const previous = pts[i - 1];
      const mid = ((previous[0] + point[0]) / 2).toFixed(1);

      return `C${mid} ${previous[1].toFixed(1)} ${mid} ${point[1].toFixed(1)} ${point[0].toFixed(1)} ${point[1].toFixed(1)}`;
    })
    .join(" ");

  const tipIndex = Math.floor((pts.length - 1) * 0.62);
  const tip = pts[tipIndex];

  return (
    <div className="area-chart">
      <div className="yaxis" aria-hidden="true">
        <span>100%</span>
        <span>75%</span>
        <span>50%</span>
        <span>25%</span>
        <span>0%</span>
      </div>

      <div className="plot">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          role="img"
          aria-label="Attendance percentage trend"
        >
          <defs>
            <linearGradient
              id={gradientId}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0" stopColor="#3d9ffb" stopOpacity=".28" />
              <stop offset="1" stopColor="#3d9ffb" stopOpacity="0" />
            </linearGradient>
          </defs>

          {[0, 1, 2, 3, 4].map((i) => (
            <line
              key={i}
              className="gridline"
              x1="0"
              x2={W}
              y1={(H / 4) * i}
              y2={(H / 4) * i}
              vectorEffect="non-scaling-stroke"
            />
          ))}

          <path
            d={`${line} L${pts[pts.length - 1][0]} ${H} L${pts[0][0]} ${H} Z`}
            fill={`url(#${gradientId})`}
          />

          <path
            d={line}
            className="trend-line"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        <span
          className="dot"
          style={{
            left: `${(tip[0] / W) * 100}%`,
            top: `${(tip[1] / H) * 100}%`,
          }}
        />

        <div
          className="tip"
          style={{
            left: `${(tip[0] / W) * 100}%`,
            top: `${(tip[1] / H) * 100}%`,
          }}
        >
          <small>{labels[tipIndex] || "Attendance"}</small>
          <b>{values[tipIndex].toFixed(1)}% present</b>
        </div>
      </div>

      <div className="xaxis" aria-hidden="true">
        {labels.length
          ? labels.map((label, index) => (
              <span key={`${label}-${index}`}>{label}</span>
            ))
          : values.map((_, index) => (
              <span key={index}>{index + 1}</span>
            ))}
      </div>
    </div>
  );
}

// Monthly payroll figures as vertical bars.
export function Bars({ data = [] }) {
  const series = Array.isArray(data) ? data : [];

  const max = Math.max(
    ...series.map((item) => Number(item.value) || 0),
    1
  );

  if (!series.length) {
    return (
      <div className="bars-empty">
        No payroll data available for this period.
      </div>
    );
  }

  return (
    <div className="bars" role="img" aria-label="Monthly payroll in rupees">
      {series.map((item, index) => {
        const value = Number(item.value) || 0;

        const label =
          value >= 1000
            ? `₹${Math.round(value / 1000)}k`
            : `₹${value}`;

        return (
          <div
            key={`${item.label}-${index}`}
            className={
              index === series.length - 1 ? "barcol hot" : "barcol"
            }
          >
            <span className="bl">{label}</span>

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
