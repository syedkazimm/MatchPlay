import { requireRole } from "@/lib/auth";
import Link from "next/link";
import { db } from "@/lib/db";
import { getNow } from "@/lib/demo";
import { gameViews } from "@/lib/queries";
import GameCard from "@/components/GameCard";
import { PageHeader, Empty } from "@/components/ui";
import { rs } from "@/lib/format";
import { canSubmitResult } from "@/lib/booking";

export const dynamic = "force-dynamic";

export default async function MyGames() {
  const me = await requireRole("PLAYER");
  const now = await getNow();
  const mine = await gameViews({ players: { some: { userId: me.id } } }, me, { startsAt: "desc" });
  const upcoming = mine.filter((g) => ["open", "confirmed"].includes(g.status) && g.startsAt.getTime() > now.getTime() - 36e5).reverse();
  const awaiting = mine.filter((g) => ["confirmed", "disputed"].includes(g.status) && canSubmitResult(g.startsAt, now));
  const past = mine.filter((g) => ["completed", "cancelled"].includes(g.status));
  const lost = await db.payment.findMany({ where: { userId: me.id, status: { in: ["forfeited", "refunded", "refund_due"] }, gameId: { not: null } }, include: { game: { include: { sport: true, venue: true } } }, orderBy: { id: "desc" }, take: 5 });
  return (
    <>
      <PageHeader title="My games" right={<Link href="/games" className="btn btn-primary">Find a game</Link>} />
      <div className="space-y-8">
        {awaiting.length > 0 && (
          <section>
            <h2 className="mb-3 text-2xl font-bold">Confirm the result</h2>
            <div className="space-y-3">{awaiting.map((g) => <GameCard key={g.id} g={g} now={now} />)}</div>
          </section>
        )}
        <section>
          <h2 className="mb-3 text-2xl font-bold">Upcoming</h2>
          <div className="space-y-3">{upcoming.length ? upcoming.map((g) => <GameCard key={g.id} g={g} now={now} />) : <Empty title="No upcoming games" hint="Find one that fits your level." />}</div>
        </section>
        {lost.length > 0 && (
          <section>
            <h2 className="mb-3 text-2xl font-bold">Refunds and forfeits</h2>
            <ul className="card divide-y divide-line">
              {lost.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 p-3">
                  <span>{p.game?.sport.name} at {p.game?.venue.name}</span>
                  <span className={`font-bold ${p.status === "forfeited" ? "text-clay" : "text-turf"}`}>{rs(p.amount)} {p.status === "refund_due" ? "refund on its way" : p.status}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section>
          <h2 className="mb-3 text-2xl font-bold">Past</h2>
          <div className="space-y-3">{past.length ? past.map((g) => <GameCard key={g.id} g={g} now={now} />) : <Empty title="No past games yet" />}</div>
        </section>
      </div>
    </>
  );
}
