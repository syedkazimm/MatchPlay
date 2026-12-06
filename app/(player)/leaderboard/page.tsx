import { requireRole } from "@/lib/auth";
import Link from "next/link";
import { db } from "@/lib/db";
import { parseBands } from "@/lib/queries";
import { TierBadge, PageHeader } from "@/components/ui";
import { reliabilityPct } from "@/lib/booking";

export const dynamic = "force-dynamic";

export default async function Leaderboard({ searchParams }: { searchParams: Promise<{ sport?: string }> }) {
  const sp = await searchParams;
  const me = await requireRole("PLAYER");
  const sports = await db.sport.findMany({ where: { active: true }, orderBy: { id: "asc" } });
  const sport = sports.find((s) => s.slug === sp.sport) ?? sports[0];
  const rows = await db.playerSport.findMany({ where: { sportId: sport.id, provisional: false }, include: { user: true }, orderBy: { rating: "desc" } });
  const bands = parseBands(sport.tierBands);
  const myIdx = rows.findIndex((r) => r.userId === me.id);
  return (
    <>
      <PageHeader title="Karachi leaderboard" sub={myIdx >= 0 ? `You're number ${myIdx + 1} in ${sport.name}` : sport.name} />
      <div className="mb-4 flex flex-wrap gap-2">
        {sports.map((s) => <Link key={s.id} href={`/leaderboard?sport=${s.slug}`} data-on={s.id === sport.id} className="chip">{s.name}</Link>)}
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-left">
          <thead><tr className="border-b-2 border-ink text-sm text-muted"><th className="p-3">Rank</th><th className="p-3">Player</th><th className="hidden p-3 sm:table-cell">Area</th><th className="hidden p-3 sm:table-cell">Reliability</th><th className="p-3 text-right">Level</th></tr></thead>
          <tbody className="divide-y divide-line">
            {rows.slice(0, 25).map((r, i) => {
              const mine = r.userId === me.id;
              return (
                <tr key={r.id} className={mine ? "bg-ball/40" : ""}>
                  <td className="num p-3 text-2xl">{i + 1}</td>
                  <td className="p-3 font-semibold">{r.user.name}{mine && " (you)"}</td>
                  <td className="hidden p-3 text-muted sm:table-cell">{r.user.area}</td>
                  <td className="num hidden p-3 sm:table-cell">{reliabilityPct(r.user)}%</td>
                  <td className="p-3 text-right"><TierBadge rating={r.rating} bands={bands} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-muted">New players appear after 2 confirmed games.</p>
    </>
  );
}
