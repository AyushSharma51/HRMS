// Static dashboard figures, moved unchanged from Dashboard.jsx.
// These are temporary values used to display the UI until the backend
// exposes attendance and payroll summaries.

// Available attendance chart filters.
// The number represents how many data points to display.
export const RANGES = {
  "1 year": 48,
  "6 month": 36,
  "3 month": 24,
  "1 month": 12,
};

// Generate sample attendance percentages
export const BASE = Array.from({ length: 48 }, (_, i) =>
  Math.min(
    99,
    Math.max(62, 86 + 8 * Math.sin(i / 3) + 5 * Math.sin(i * 1.7))
  )
);

// Labels used in the charts
export const MONTHS = ["Sep", "Oct", "Nov", "Dec", "Jan", "Feb"];

// Monthly payroll figures (in thousands)
export const PAYROLL = [41, 42, 45, 46, 52, 47];

// Recent employee payslips
export const SLIPS = [
  { m: "Nov 2026", net: "₹46,000" },
  { m: "Oct 2026", net: "₹45,000" },
];
