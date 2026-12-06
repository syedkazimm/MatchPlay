import { requireRole } from "@/lib/auth";
import Link from "next/link";
import { db } from "@/lib/db";
import { getNow } from "@/lib/demo";
import { Scoreboard, Progress, PageHeader, Empty } from "@/components/ui";
import Court from "@/components/Court";
import { rs, fmtWhen } from "@/lib/format";
import { A } from "@/lib/assumptions";

export const dynamic = "force-dynamic";

export default async function VenueDashboard() {
  const me = await requireRole("VENUE");
  const now = await getNow();
  const venues = await db.venue.findMany({ where: { ownerId: me.id } });
  const vids = venues.map((v) => v.id);
  const venue = venues[0];
  const bookings = await db.booking.findMany({
    where: { slot: { court: { venueId: { in: vids } }, startsAt: { gte: new Date(now.getTime() - 36e5) } } },
    include: { slot: { include: { court: { include: { sport: true } } } } },
    orderBy: { slot: { startsAt: "asc" } },
  });
  const mp = bookings.filter((b) => b.source === "MATCHPLAY");
  const walk = bookings.filter((b) => b.source === "WALKIN");
  const pays = await db.payment.findMany({ where: { game: { venueId: { in: vids } } } });
  const prepaid = pays.filter((p) => p.status === "paid" || p.status === "forfeited").reduce((s, p) => s + p.amount, 0);
  const prevented = pays.filter((p) => p.status === "forfeited").reduce((s, p) => s + p.amount, 0);
  const preventedN = pays.filter((p) => p.status === "forfeited").length;
  const fees = await db.fee.findMany({ where: { venueId: { in: vids }, type: "OFFPEAK_10" } });
  const feeTotal = fees.reduce((s, f) => s + f.amount, 0);
  const openGames = await db.game.findMany({ where: { venueId: { in: vids }, status: "open", startsAt: { gte: now } }, include: { sport: true, court: true, players: true }, orderBy: { startsAt: "asc" } });
  const upcoming = bookings.slice(0, 10);
  const mpPct = bookings.length ? Math.round((mp.length / bookings.length) * 100) : 0;
  const breakeven = Math.ceil(A.venuePro / A.offPeakHourMargin);

  return (
    <>
      <PageHeader title={venue?.name ?? "Your venue"} sub={<>{venue?.address} · {venue?.proActive ? <b className="text-ink">Venue Pro</b> : "Free plan"}</>} right={<Link href="/venue/calendar" className="btn btn-primary">Post an empty slot</Link>} />
      <Scoreboard items={[
        { label: "Prepaid by players", value: rs(prepaid), sub: "paid before they arrive" },
        { label: "MatchPlay off-peak fee (10%)", value: rs(feeTotal), sub: `${fees.length} off-peak bookings` },
        { label: "No-shows prevented", value: rs(prevented), sub: `${preventedN} forfeited shares you kept` },
        { label: "Filled by MatchPlay", value: `${mpPct}%`, sub: `${mp.length} MatchPlay, ${walk.length} walk-in upcoming` },
      ]} />

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_22rem]">
        <section>
          <h2 className="mb-3 text-2xl font-bold">Upcoming bookings</h2>
          <div className="card overflow-x-auto">
            <table className="w-full text-left">
              <thead><tr className="border-b-2 border-ink text-sm text-muted"><th className="p-3">When</th><th className="p-3">Court</th><th className="p-3">Source</th><th className="p-3 text-right">Amount</th></tr></thead>
              <tbody className="divide-y divide-line">
                {upcoming.map((b) => (
                  <tr key={b.id}>
                    <td className="p-3">{fmtWhen(b.slot.startsAt, now)}<div className="text-sm text-muted">{b.slot.isPeak ? "Peak" : "Off-peak"}</div></td>
                    <td className="p-3 font-semibold">{b.slot.court.name}</td>
                    <td className="p-3"><span className={`tag ${b.source === "MATCHPLAY" ? "bg-court text-white" : "border border-line text-muted"}`}>{b.source === "MATCHPLAY" ? "MatchPlay" : "Walk-in"}</span></td>
                    <td className="num p-3 text-right">{rs(b.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3"><div className="mb-1 flex justify-between text-sm text-muted"><span>MatchPlay share of upcoming bookings</span><span>{mpPct}%</span></div><Progress value={mp.length} max={Math.max(1, bookings.length)} label="MatchPlay share" /></div>
        </section>

        <div className="space-y-6">
          {!venue?.proActive && (
            <section className="rounded-lg border-2 border-ink bg-ball p-4">
              <h2 className="text-2xl font-bold">Venue Pro, {rs(A.venuePro)} a month</h2>
              <p>Pays for itself after about <b>{breakeven} filled off-peak hours</b>.</p>
              <p className="text-sm">Assumption: one filled off-peak hour adds about {rs(A.offPeakHourMargin)} margin (placeholder).</p>
              <Link href="/venue/pro" className="btn mt-3 bg-ink text-white">See Pro</Link>
            </section>
          )}
          <section>
            <h2 className="mb-3 text-2xl font-bold">Waiting for players</h2>
            <div className="space-y-3">
              {openGames.length === 0 && <Empty title="No open games" />}
              {openGames.map((g) => (
                <div key={g.id} className="card flex items-center justify-between gap-3 p-3">
                  <div><b>{g.court.name}</b><div className="text-sm text-muted">{fmtWhen(g.startsAt, now)}</div><div className="num">{rs(g.pricePerPlayer)} per player</div></div>
                  <div className="text-center"><Court filled={g.players.length} capacity={g.capacity} /><div className="text-sm">{g.players.length} of {g.capacity}</div></div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
