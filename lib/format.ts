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
