import { requireRole } from "@/lib/auth";
import Link from "next/link";
import { db } from "@/lib/db";
import { getNow } from "@/lib/demo";
import { gameViews } from "@/lib/queries";
import GameCard from "@/components/GameCard";
import { PageHeader, Empty } from "@/components/ui";
import { A } from "@/lib/assumptions";
import { karachiHour } from "@/lib/format";

export const dynamic = "force-dynamic";

type SP = { sport?: string; area?: string; when?: string; fit?: string };

export default async function Games({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const me = await requireRole("PLAYER");
  const now = await getNow();
  const sports = await db.sport.findMany({ where: { active: true }, orderBy: { id: "asc" } });
  // only games a player hosts; venues offer slots through Create a game instead
  const all = await gameViews({ status: { in: ["open", "confirmed"] }, creator: { role: "PLAYER" }, startsAt: { gte: now, lte: new Date(now.getTime() + 8 * 864e5) } }, me);
  const fitOn = sp.fit !== "0";
  const kd = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: A.timezone });
  let list = all.filter((g) => g.players.length < g.capacity || g.joined);
  if (sp.sport) list = list.filter((g) => g.sport.slug === sp.sport);
  if (sp.area) list = list.filter((g) => g.venue.area === sp.area);
  if (sp.when === "today") list = list.filter((g) => kd(g.startsAt) === kd(now));
  if (sp.when === "evening") list = list.filter((g) => karachiHour(g.startsAt) >= 18);
  if (sp.when === "weekend") list = list.filter((g) => ["Fri", "Sat", "Sun"].includes(g.startsAt.toLocaleDateString("en-US", { timeZone: A.timezone, weekday: "short" })));
  if (fitOn) list = list.filter((g) => g.fits || g.joined);

  const q = (patch: Partial<SP>) => {
    const next = { ...sp, ...patch } as Record<string, string | undefined>;
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/games?${s}` : "/games";
  };
  const Chip = ({ href, on, children }: { href: string; on: boolean; children: React.ReactNode }) => (
    <Link href={href} data-on={on} className="chip">{children}</Link>
  );

  const Group = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <fieldset><legend className="mb-1 text-sm font-semibold text-muted">{label}</legend><div className="flex flex-wrap gap-2">{children}</div></fieldset>
  );
  return (
    <>
      <PageHeader title="Find a game" sub={`${list.length} ${list.length === 1 ? "game" : "games"} in the next week`} />
      <div className="grid gap-6 lg:grid-cols-[16rem_1fr]">
        <aside className="card h-fit space-y-4 p-4">
          <Group label="Sport">
            <Chip href={q({ sport: undefined })} on={!sp.sport}>All</Chip>
            {sports.map((s) => <Chip key={s.id} href={q({ sport: s.slug })} on={sp.sport === s.slug}>{s.name}</Chip>)}
          </Group>
          <Group label="When">
            {([["", "Any time"], ["today", "Today"], ["evening", "Evenings"], ["weekend", "Fri to Sun"]] as const).map(([v, l]) => (
              <Chip key={v} href={q({ when: v || undefined })} on={(sp.when ?? "") === v}>{l}</Chip>
            ))}
          </Group>
          <Group label="Area">
            <Chip href={q({ area: undefined })} on={!sp.area}>All</Chip>
            {A.areas.map((a) => <Chip key={a} href={q({ area: a })} on={sp.area === a}>{a}</Chip>)}
          </Group>
          <Group label="Skill">
            <Chip href={q({ fit: fitOn ? "0" : undefined })} on={fitOn}>{fitOn ? "Only my level" : "Any level"}</Chip>
          </Group>
        </aside>
        <div className="space-y-3">
          {list.length ? list.map((g) => <GameCard key={g.id} g={g} now={now} />) : <Empty title="No games match" hint="Try another sport, or switch skill to any level." />}
        </div>
      </div>
    </>
  );
}
