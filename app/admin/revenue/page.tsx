import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { Scoreboard, Progress, PageHeader } from "@/components/ui";
import { Donut } from "@/components/charts";
import RevenueCalculator from "@/components/RevenueCalculator";
import { rs, rsShort } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminRevenue() {
  await requireRole("ADMIN");
  const [players, venues, games, pays, fees, sports, signups] = await Promise.all([
    db.user.count({ where: { role: "PLAYER" } }),
    db.venue.count(),
    db.game.count({ where: { status: { not: "cancelled" } } }),
    db.payment.findMany({ where: { gameId: { not: null }, status: { in: ["paid", "forfeited"] } } }),
    db.fee.findMany(),
    db.sport.findMany({ where: { active: false }, orderBy: { id: "asc" } }),
    db.sportSignup.findMany(),
  ]);
  const gmv = pays.reduce((s, p) => s + p.amount, 0);
  const by = (t: string) => fees.filter((f) => f.type === t).reduce((s, f) => s + f.amount, 0);
  const streams = [
    { name: "10% off-peak fee", value: by("OFFPEAK_10"), color: "#1b55b8" },
    { name: "Venue Pro", value: by("PRO"), color: "#c08a00" },
    { name: "Player Plus", value: by("PLUS"), color: "#1d7047" },
  ];
  const total = streams.reduce((s, x) => s + x.value, 0);
  return (
    <div className="space-y-8">
      <div>
        <PageHeader title="Revenue" sub="Live from the database, Karachi" />
        <Scoreboard items={[
          { label: "Players", value: players.toLocaleString() },
          { label: "Partner venues", value: venues },
          { label: "Games", value: games, sub: "excluding cancelled" },
          { label: "Gross bookings (GMV)", value: rs(gmv), sub: "prepaid by players" },
        ]} />
      </div>

      <section className="grid items-start gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="text-2xl font-bold">By stream, so far</h2>
          <div className="num text-4xl">{rs(total)}</div>
          <Donut data={streams} />
          <ul className="divide-y divide-line">{streams.map((s) => <li key={s.name} className="flex items-center justify-between py-2"><span className="flex items-center gap-2"><span className="h-3.5 w-3.5 rounded-sm" style={{ background: s.color }} />{s.name}</span><b className="num">{rs(s.value)}</b></li>)}</ul>
        </div>
        <div className="card p-5">
          <h2 className="text-2xl font-bold">Community unlocks</h2>
          <p className="text-muted">A sport turns on in an area once enough players sign up.</p>
          <div className="mt-4 space-y-5">
            {sports.map((s) => {
              const rows = signups.filter((x) => x.sportId === s.id).sort((a, b) => b.count - a.count);
              return (
                <div key={s.id}>
                  <h3 className="mb-2 text-lg font-bold">{s.name} {s.format}</h3>
                  {rows.length === 0 && <p className="text-muted">No sign-ups yet.</p>}
                  {rows.map((r) => (
                    <div key={r.id} className="mb-2">
                      <div className="flex justify-between"><span>{r.area}</span><b className="num">{r.count} of {s.minPlayersToActivate}</b></div>
                      <Progress value={r.count} max={s.minPlayersToActivate} label={`${r.area} sign-ups`} />
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="text-2xl font-bold">Revenue model calculator</h2>
        <p className="mb-4 text-muted">Year-1 projection at our placeholder assumptions is about {rsShort(25_000_000)}. Change a number to see what moves.</p>
        <RevenueCalculator />
      </section>
    </div>
  );
}
