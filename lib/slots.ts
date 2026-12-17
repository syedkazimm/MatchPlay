import { db } from "./db";
import { isPeakHour } from "./booking";

const DAY = 864e5;
export const FIRST_HOUR = 15; // 3 PM start
export const LAST_HOUR = 25; // 1 AM start the next morning, so the last slot ends at 2 AM
const DAYS_AHEAD = 7;

/** Midnight (Asia/Karachi, UTC+5) of the day containing `now`, as a Date. */
function karachiMidnight(now: Date) {
  return new Date(Math.floor((now.getTime() + 5 * 36e5) / DAY) * DAY - 5 * 36e5);
}

/** Makes sure the court has bookable hourly slots (3 PM until 2 AM, Karachi) for the next 7 days. Safe to repeat. */
export async function topUpSlots(courtIds: number[], now: Date) {
  if (!courtIds.length) return;
  const today = karachiMidnight(now);
  // the last day's slots run past midnight (until LAST_HOUR), so look that far for existing ones
  const end = new Date(today.getTime() + (DAYS_AHEAD - 1) * DAY + (LAST_HOUR + 1) * 36e5);
  const existing = await db.slot.findMany({ where: { courtId: { in: courtIds }, startsAt: { gte: today, lt: end } }, select: { courtId: true, startsAt: true } });
  const have = new Set(existing.map((s) => `${s.courtId}:${s.startsAt.getTime()}`));
  const rows = [];
  for (const courtId of courtIds) {
    for (let d = 0; d < DAYS_AHEAD; d++) {
      for (let h = FIRST_HOUR; h <= LAST_HOUR; h++) {
        const startsAt = new Date(today.getTime() + d * DAY + h * 36e5);
        if (startsAt.getTime() <= now.getTime() || have.has(`${courtId}:${startsAt.getTime()}`)) continue;
        rows.push({ courtId, startsAt, endsAt: new Date(startsAt.getTime() + 36e5), isPeak: isPeakHour(startsAt), status: "free" });
      }
    }
  }
  if (rows.length) await db.slot.createMany({ data: rows });
}
