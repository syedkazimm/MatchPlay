import { requireRole } from "@/lib/auth";
import Link from "next/link";
import { db } from "@/lib/db";
import { getNow } from "@/lib/demo";
import { gameViews, sortForYou } from "@/lib/queries";
import GameCard from "@/components/GameCard";
import { TierBadge, Scoreboard, Empty, PageHeader } from "@/components/ui";
import { reliabilityPct } from "@/lib/booking";
import { rs, fmtDate } from "@/lib/format";
import { plusStatus } from "@/lib/payments";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function Home() {
  const me = await requireRole("PLAYER");
  const now = await getNow();
  const mySports = await db.playerSport.findMany({ where: { userId: me.id }, include: { sport: true } });
  if (mySports.length === 0) redirect("/onboarding");

  const upcomingAll = await gameViews({ status: { in: ["open", "confirmed"] }, startsAt: { gte: new Date(now.getTime() - 2 * 36e5) }, players: { some: { userId: me.id } } }, me);
  const next = upcomingAll[0];
  const needsResult = await gameViews({ status: { in: ["confirmed", "disputed"] }, startsAt: { lt: new Date(now.getTime() - 36e5) }, players: { some: { userId: me.id } } }, me);
  const feed = await gameViews({ status: { in: ["open", "confirmed"] }, creator: { role: "PLAYER" }, startsAt: { gte: now, lte: new Date(now.getTime() + 7 * 864e5) } }, me);
  const forYou = sortForYou(feed).slice(0, 3);
  const ranked = mySports.filter((s) => !s.provisional);
  const plus = plusStatus(me, now);
  const endingSoon = plus.state === "active" && plus.daysLeft != null && plus.daysLeft <= 3;
  const recentlyEnded = plus.state === "ended" && now.getTime() - plus.until!.getTime() < 14 * 864e5;

  return (
    <>
      <PageHeader title={`Salaam, ${me.name.split(" ")[0]}`} sub={`${me.area}, Karachi`} right={<Link href="/games" className="btn btn-primary">Find a game</Link>} />

      {needsResult.length > 0 && (
        <Link href={`/games/${needsResult[0].id}`} className="mb-6 block rounded-lg border-2 border-ink bg-ball p-4">
          <b>How did it go?</b> Submit the score for your {needsResult[0].sport.name} game.
        </Link>
      )}

      {(endingSoon || recentlyEnded) && (
        <Link href="/plus" role="status" className={`mb-6 block rounded-lg border-2 p-4 ${endingSoon ? "border-sand bg-sand-tint" : "border-clay bg-clay-tint"}`}>
          {endingSoon
            ? <><b>Your Plus subscription ends on {fmtDate(plus.until!)}.</b> {daysText(plus.daysLeft!)} Nothing renews automatically.</>
            : <><b>Your Plus subscription ended on {fmtDate(plus.until!)}.</b> See your options on the Plus page.</>}
        </Link>
      )}

      <Scoreboard items={[
        { label: "Reliability", value: `${reliabilityPct(me)}%`, sub: "games attended" },
        { label: "Sports ranked", value: ranked.length, sub: `${mySports.length - ranked.length} still new` },
        { label: "Games coming up", value: upcomingAll.length },
      ]} />

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_18rem]">
        <div className="space-y-8">
          <section>
            <h2 className="mb-3 text-2xl font-bold">Your next game</h2>
            {next ? <GameCard g={next} now={now} /> : <Empty title="Nothing booked yet" hint="Pick a game below." />}
          </section>
          <section>
            <div className="mb-3 flex items-end justify-between">
              <h2 className="text-2xl font-bold">Games for you this week</h2>
              <Link href="/games" className="font-semibold text-court underline">All games</Link>
            </div>
            <div className="space-y-3">
              {forYou.length ? forYou.map((g) => <GameCard key={g.id} g={g} now={now} />) : <Empty title="No matching games yet" hint="Create one and others will find it." />}
            </div>
          </section>
        </div>
        <aside className="space-y-4">
          <div className="card p-4">
            <h2 className="text-xl font-bold">Your levels</h2>
            <ul className="mt-2 divide-y divide-line">
              {mySports.map((s) => (
                <li key={s.id} className="flex items-center justify-between py-2"><span>{s.sport.name}</span><TierBadge rating={s.rating} provisional={s.provisional} /></li>
              ))}
            </ul>
            <Link href="/profile" className="mt-2 inline-block font-semibold text-court underline">See profile</Link>
          </div>
          <div className="card p-4">
            <h2 className="text-xl font-bold">MatchPlay Plus</h2>
            {plus.state === "active" ? (
              <p>{plus.until ? <>Your subscription ends on <b>{fmtDate(plus.until)}</b>.</> : "You're a Plus member."}</p>
            ) : plus.state === "ended" ? (
              <p>Your subscription ended on <b>{fmtDate(plus.until!)}</b>.</p>
            ) : (
              <p className="text-muted">Priority matching and reminders, {rs(700)} a month.</p>
            )}
            <Link href="/plus" className="btn btn-ghost btn-sm mt-3">{plus.state === "never" ? "See what's included" : "Manage Plus"}</Link>
          </div>
        </aside>
      </div>
    </>
  );
}

function daysText(days: number) {
  if (days < 1) return "That's less than a day away.";
  const n = Math.floor(days);
  return `That's ${n} day${n === 1 ? "" : "s"} away.`;
}
