import { db } from "./db";
import { A } from "./assumptions";
import { DEMO_MODE } from "./env";

/** The demo clock: a fixed base time plus an offset the presenter can advance. */
export async function getNow(): Promise<Date> {
  if (!DEMO_MODE) return new Date();
  const s = await db.demoState.findUnique({ where: { id: 1 } });
  if (!s) return new Date();
  return new Date(s.baseTime.getTime() + s.offsetHrs * 36e5);
}

export const SPORT_ORDER = ["padel", "futsal", "badminton", "box-cricket"];

/** Capacity options for a sport, e.g. "1v1 or 2v2" -> [2, 4]. */
export function capacityOptions(format: string): number[] {
  const m = [...format.matchAll(/(\d+)v(\d+)/g)].map((x) => Number(x[1]) + Number(x[2]));
  return m.length ? [...new Set(m)].sort((a, b) => a - b) : [4];
}

export { A };
