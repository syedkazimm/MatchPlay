import { plusIsActive } from "@/lib/payments";
import { requireRole } from "@/lib/auth";
import Link from "next/link";
import { db } from "@/lib/db";
import { getNow } from "@/lib/demo";
import { parseBands, gameViews } from "@/lib/queries";
import RatingCard from "@/components/RatingCard";
import { RatingChart } from "@/components/charts";
import { PageHeader, Scoreboard } from "@/components/ui";
import { reliabilityPct } from "@/lib/booking";
import { fmtWhen, fmtDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Profile({ searchParams }: { searchParams: Promise<{ sport?: string }> }) {
  const sp = await searchParams;
  const me = await requireRole("PLAYER");
  const now = await getNow();
  const ps = await db.playerSport.findMany({ where: { userId: me.id }, include: { sport: true }, orderBy: { sportId: "asc" } });
  const activeSlug = sp.sport ?? ps.find((p) => !p.provisional)?.sport.slug ?? ps[0]?.sport.slug;
  const active = ps.find((p) => p.sport.slug === activeSlug);
  const hist = active ? await db.ratingHistory.findMany({ where: { userId: me.id, sportId: active.sportId }, orderBy: { createdAt: "asc" } }) : [];
  const data = active ? [...hist.map((h) => ({ label: h.createdAt.toLocaleDateString("en-US", { timeZone: "Asia/Karachi", day: "numeric", month: "short" }), rating: h.newRating }))] : [];
  const games = (await gameViews({ status: "completed", players: { some: { userId: me.id } } }, me, { startsAt: "desc" })).slice(0, 6);
  const rel = reliabilityPct(me);
  const total = me.relJoined;
  return (
    <>
      <PageHeader title={me.name} sub={`${me.age}, ${me.area}, Karachi`} right={plusIsActive(me, await getNow()) ? <span className="tag bg-ball text-ink">{me.plusUntil ? `Plus until ${fmtDate(me.plusUntil)}` : "Plus member"}</span> : <Link href="/plus" className="btn btn-ghost">Get Plus</Link>} />
      <Scoreboard items={[
        { label: "Reliability", value: `${rel}% reliable`, sub: `${me.relAttended} of ${total} games attended` },
        { label: "Games played", value: ps.reduce((s, p) => s + p.gamesPlayed, 0), sub: `${ps.length} sports` },
      ]} />

      <section className="mt-8">
        <div className="mb-3 flex items-end justify-between"><h2 className="text-2xl font-bold">Your ratings</h2><Link href="/onboarding" className="font-semibold text-court underline">Add a sport</Link></div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ps.map((p) => (
            <Link key={p.id} href={`/profile?sport=${p.sport.slug}`} className="block" aria-label={`${p.sport.name} rating history`} aria-current={p.sport.slug === activeSlug ? "true" : undefined}>
              <RatingCard sport={p.sport.name} rating={p.rating} provisional={p.provisional} gamesPlayed={p.gamesPlayed} bands={parseBands(p.sport.tierBands)} />
            </Link>
          ))}
        </div>
      </section>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-2">
        {active && data.length > 1 && (
          <section>
            <h2 className="mb-3 text-2xl font-bold">{active.sport.name} rating over time</h2>
            <div className="card p-3"><RatingChart data={data} /></div>
          </section>
        )}
        <section>
          <h2 className="mb-3 text-2xl font-bold">Match history</h2>
          <ul className="card divide-y divide-line">
            {games.length === 0 && <li className="p-4 text-muted">No completed games yet.</li>}
            {games.map((g) => {
              const t = g.players.find((p) => p.userId === me.id)?.team;
              const r = g.result;
              const mine = r && t ? (t === "A" ? [r.scoreA!, r.scoreB!] : [r.scoreB!, r.scoreA!]) : null;
              return (
                <li key={g.id}>
                  <Link href={`/games/${g.id}`} className="flex items-center justify-between gap-3 p-3 hover:bg-court-tint">
                    <span><b>{g.sport.name}</b><br /><span className="text-sm text-muted">{g.venue.name}, {fmtWhen(g.startsAt, now)}</span></span>
                    {mine && <span className={`num text-xl ${mine[0] > mine[1] ? "text-turf" : mine[0] < mine[1] ? "text-clay" : "text-muted"}`}>{mine[0] > mine[1] ? "Won" : mine[0] < mine[1] ? "Lost" : "Drew"} {mine[0]}–{mine[1]}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </>
  );
}
