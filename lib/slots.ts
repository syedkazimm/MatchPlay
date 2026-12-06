import { db } from "./db";
import { isPeakHour } from "./booking";

const DAY = 864e5;
const FIRST_HOUR = 15; // 3 PM start
const LAST_HOUR = 22; // 10 PM start
const DAYS_AHEAD = 7;

/** Midnight (Asia/Karachi, UTC+5) of the day containing `now`, as a Date. */
function karachiMidnight(now: Date) {
  return new Date(Math.floor((now.getTime() + 5 * 36e5) / DAY) * DAY - 5 * 36e5);
}

/** Makes sure the court has bookable hourly slots (starting 3 PM to 10 PM, Karachi) for the next 7 days. Safe to repeat. */
export async function topUpSlots(courtIds: number[], now: Date) {
  if (!courtIds.length) return;
  const today = karachiMidnight(now);
  const end = new Date(today.getTime() + DAYS_AHEAD * DAY);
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
