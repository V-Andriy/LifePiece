/** Pure formatting + calendar helpers. No React, no data access. */

/** `25m`, `1h 30m`, `12h 05m`, `110h 43m`. Never rounds to whole hours. */
export function formatWorkTime(hours: number): string {
  const sign = hours < 0 ? "-" : "";
  const totalMinutes = Math.round(Math.abs(hours) * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${sign}${m}m`;
  return `${sign}${h}h ${String(m).padStart(2, "0")}m`;
}

/**
 * Deterministic on both server and client. Intl output can differ between the
 * Node and browser ICU builds, which produces React hydration mismatches.
 */
export function formatMoney(amount: number, withCents = true): string {
  const abs = Math.abs(amount);
  const fixed = abs.toFixed(withCents ? 2 : 0);
  const [whole, cents] = fixed.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const body = cents ? `${grouped}.${cents}` : grouped;
  return `${amount < 0 ? "-" : ""}$${body}`;
}

/** `3:30 PM` from minutes past midnight (can exceed 1440 for overnight shifts). */
export function formatClock(minuteOfDay: number): string {
  const m = ((Math.round(minuteOfDay) % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const mins = m % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mins).padStart(2, "0")} ${suffix}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(key: string, days: number): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}

export function addMonths(key: string, months: number): string {
  const d = parseDateKey(key);
  d.setMonth(d.getMonth() + months, 1);
  return toDateKey(d);
}

/** Monday-based start of week. */
export function startOfWeek(key: string): string {
  const d = parseDateKey(key);
  const offset = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - offset);
  return toDateKey(d);
}

export function startOfMonth(key: string): string {
  const d = parseDateKey(key);
  return toDateKey(new Date(d.getFullYear(), d.getMonth(), 1));
}

export function daysInMonth(key: string): number {
  const d = parseDateKey(key);
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

export const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function formatLongDate(key: string): string {
  const d = parseDateKey(key);
  return `${WEEKDAY_NAMES[d.getDay()]}, ${MONTH_NAMES[d.getMonth()]} ${d.getDate()}`;
}

export function formatShortDate(key: string): string {
  const d = parseDateKey(key);
  return `${MONTH_NAMES[d.getMonth()].slice(0, 3)} ${d.getDate()}`;
}

export function formatMonthLabel(key: string): string {
  const d = parseDateKey(key);
  return `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
}
