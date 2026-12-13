import { A } from "./assumptions";

export const rs = (n: number) => `Rs ${Math.round(n).toLocaleString("en-US")}`;
export const rsShort = (n: number) =>
  n >= 1e6 ? `Rs ${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `Rs ${(n / 1e3).toFixed(0)}K` : rs(n);

const tz = { timeZone: A.timezone } as const;
export const fmtTime = (d: Date) => d.toLocaleTimeString("en-US", { ...tz, hour: "numeric", minute: "2-digit", hour12: true });
export const fmtDay = (d: Date, now: Date) => {
  const key = (x: Date) => x.toLocaleDateString("en-CA", tz);
  const diff = Math.round((new Date(key(d)).getTime() - new Date(key(now)).getTime()) / 864e5);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  return d.toLocaleDateString("en-US", { ...tz, weekday: "short", day: "numeric", month: "short" });
};
export const fmtWhen = (d: Date, now: Date) => `${fmtDay(d, now)} · ${fmtTime(d)}`;
export const karachiHour = (d: Date) => Number(d.toLocaleTimeString("en-GB", { ...tz, hour: "2-digit", hour12: false }).slice(0, 2));
export const karachiWeekday = (d: Date) => d.toLocaleDateString("en-US", { ...tz, weekday: "long" });
/** Full date and time, e.g. "Sat, 12 Dec 2026, 9:00 PM". */
export const fmtDate = (d: Date) =>
  `${d.toLocaleDateString("en-GB", { ...tz, weekday: "short", day: "numeric", month: "short", year: "numeric" })}, ${fmtTime(d)}`;

// Karachi is UTC+5 all year (no daylight saving), so date inputs convert with a fixed offset.
/** For <input type="datetime-local">: the Karachi wall-clock time, e.g. "2026-12-13T14:00". */
export const toKarachiInput = (d: Date) => new Date(d.getTime() + 5 * 36e5).toISOString().slice(0, 16);
/** Reads a datetime-local value as Karachi time. Returns null if it is not a valid date. */
export function fromKarachiInput(v: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null;
  const d = new Date(`${v}:00+05:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}
