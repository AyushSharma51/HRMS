// Small presentation helpers shared by several screens.

// Two-letter initials for avatar fallbacks ("Priya Sharma" -> "PS").
export function initials(name = "") {
  return (
    String(name)
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?"
  );
}

// Stable avatar tone (0-3) derived from any string or number.
export function toneFor(seed = "") {
  const text = String(seed);
  let sum = 0;
  for (let i = 0; i < text.length; i += 1) sum += text.charCodeAt(i);
  return sum % 4;
}

// Indian-rupee formatting with up to two decimals ("69712.5" -> "₹69,712.50").
export function formatINR(value) {
  const amount = Number(value);
  if (value === null || value === undefined || Number.isNaN(amount)) return "—";
  return amount.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

// Today's date as local YYYY-MM-DD (avoids UTC date shifts).
export function todayKey(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

// Parse a YYYY-MM-DD key as a local date.
export function fromKey(key) {
  const [y, m, d] = String(key).split("-").map(Number);
  return new Date(y, m - 1, d);
}

// "Friday, 18 Dec 2026"
export function longDate(date = new Date()) {
  const weekday = date.toLocaleDateString("en-GB", { weekday: "long" });
  const rest = date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  return `${weekday}, ${rest}`;
}

// "Fri 25 Dec"
export function shortDate(key) {
  return fromKey(key).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

export function monthName(month, style = "long") {
  return new Date(2000, Number(month) - 1, 1).toLocaleDateString("en-GB", { month: style });
}

// Greeting based on the real local time.
export function greeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

// Map a status label to a pill tone.
export function statusTone(status = "") {
  const s = String(status).toLowerCase();
  if (["active", "approved", "present", "resolved", "published", "generated"].includes(s)) return "ok";
  if (["rejected", "absent", "urgent", "important"].includes(s)) return "bad";
  if (["pending", "late", "open", "scheduled", "draft"].some((k) => s.includes(k))) return "warn";
  if (["inactive", "exited"].includes(s)) return "off";
  return "info";
}

// "2023-01-15" -> "15 Jan 2023" (returns the input unchanged if it is not a date key).
export function displayDate(value) {
  if (!value || !/^\d{4}-\d{2}-\d{2}/.test(value)) return value || "";
  return fromKey(value.slice(0, 10)).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
