import { requireRole } from "@/lib/auth";
import Link from "next/link";
import { db } from "@/lib/db";
import { getNow } from "@/lib/demo";
import { postSlotAction } from "@/app/actions";
import { topUpSlots } from "@/lib/slots";
import { A } from "@/lib/assumptions";
import { rs, karachiHour } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Calendar({ searchParams }: { searchParams: Promise<{ court?: string }> }) {
  const sp = await searchParams;
  const me = await requireRole("VENUE");
  const now = await getNow();
  const courts = await db.court.findMany({ where: { venue: { ownerId: me.id } }, include: { sport: true, venue: true }, orderBy: { id: "asc" } });
  const court = courts.find((c) => c.id === Number(sp.court)) ?? courts[0];
  if (!court) return <p className="text-muted">No courts yet. <Link href="/venue/courts" className="font-bold text-court underline">Add a court</Link> to get a calendar.</p>;
  await topUpSlots(courts.map((c) => c.id), now);
  const slots = await db.slot.findMany({ where: { courtId: court.id, startsAt: { gte: new Date(now.getTime() - 24 * 36e5) } }, include: { games: { include: { players: true } }, bookings: true }, orderBy: { startsAt: "asc" } });
  // slots after midnight (until 2 AM) belong to the evening before, so a column runs 3 PM to 2 AM
  const dayKey = (d: Date) => new Date(d.getTime() - 6 * 36e5).toLocaleDateString("en-CA", { timeZone: A.timezone });
  const order = (h: number) => (h < 6 ? h + 24 : h);
  const days = [...new Set(slots.map((s) => dayKey(s.startsAt)))].slice(0, 7);
  const hours = [...new Set(slots.map((s) => karachiHour(s.startsAt)))].sort((a, b) => order(a) - order(b));
  const cell = (d: string, h: number) => slots.find((s) => dayKey(s.startsAt) === d && karachiHour(s.startsAt) === h);
  const hr = (h: number) => `${h % 12 || 12} ${h >= 12 ? "PM" : "AM"}`;
  const dayLabel = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl font-bold">Court calendar</h1>
        <div className="flex flex-wrap gap-2">
          {courts.map((c) => <Link key={c.id} href={`/venue/calendar?court=${c.id}`} data-on={c.id === court.id} className="chip">{c.name}</Link>)}
        </div>
      </div>
      <div className="flex flex-wrap gap-3 text-sm font-semibold">
        <Legend c="bg-court" t="MatchPlay booking" /><Legend c="bg-line" t="Walk-in" /><Legend c="bg-ball border border-ink" t="Open game" /><Legend c="border-2 border-court bg-court-tint" t="Posted, waiting for a host" /><Legend c="border border-dashed border-muted" t="Free, peak" /><Legend c="border border-dashed border-sand bg-sand-tint" t="Free, off-peak" />
      </div>
      <div className="card overflow-x-auto p-3">
        <table className="w-full min-w-[820px] border-separate border-spacing-1.5 text-center">
          <thead><tr><th className="w-16" />{days.map((d) => <th key={d} className="pb-1 text-sm font-bold text-muted">{dayLabel(d)}</th>)}</tr></thead>
          <tbody>
            {hours.map((h) => (
              <tr key={h}>
                <th className="pr-2 text-right text-sm font-bold text-muted">{hr(h)}</th>
                {days.map((d) => {
                  const s = cell(d, h);
                  if (!s) return <td key={d} />;
                  const g = s.games.find((x) => x.status === "open" || x.status === "confirmed");
                  const booking = s.bookings[0];
                  if (booking?.source === "MATCHPLAY") return <td key={d}><div className="rounded bg-court px-1 py-2 text-xs font-bold text-white">MatchPlay<br />{rs(booking.amount)}</div></td>;
                  if (g && g.status === "open") return <td key={d}><div className="rounded border border-ink bg-ball px-1 py-2 text-xs font-bold">Open {g.players.length}/{g.capacity}</div></td>;
                  if (s.status === "booked") return <td key={d}><div className="rounded bg-line px-1 py-2 text-xs font-bold">Walk-in</div></td>;
                  if (s.status === "posted") return (
                    <td key={d}>
                      <form action={postSlotAction.bind(null, s.id, false)}>
                        <button title="Take this slot back off MatchPlay" className="w-full rounded border-2 border-court bg-court-tint px-1 py-2 text-xs font-bold text-court">Posted<br /><span className="font-semibold text-muted">Unpost</span></button>
                      </form>
                    </td>
                  );
                  const past = !court.venue.approved || s.startsAt.getTime() < now.getTime() + 4 * 36e5;
                  return (
                    <td key={d}>
                      <form action={postSlotAction.bind(null, s.id, true)}>
                        <button disabled={past} title={!court.venue.approved ? "Available once your venue is approved" : s.isPeak ? "Peak slot" : "Off-peak slot"} className={`w-full rounded border border-dashed px-1 py-2 text-xs font-bold hover:bg-court-tint disabled:opacity-30 ${s.isPeak ? "border-muted text-muted" : "border-sand bg-sand-tint text-sand"}`}>
                          {s.isPeak ? "Peak" : "Off-peak"}<br /><span className="text-court">Post slot</span>
                        </button>
                      </form>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-base text-muted">Tap “Post slot” on a free slot to offer it on MatchPlay. Players see it first when they create a game; the player who hosts it collects the shares and pays you {rs(court.pricePerHour)} for the court.</p>
    </div>
  );
}
const Legend = ({ c, t }: { c: string; t: string }) => <span className="flex items-center gap-2"><span className={`h-4 w-4 rounded ${c}`} />{t}</span>;
