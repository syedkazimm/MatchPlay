import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { getNow, capacityOptions } from "@/lib/demo";
import { PageHeader } from "@/components/ui";
import CreateGameForm from "@/components/CreateGameForm";
import { fmtWhen } from "@/lib/format";
import { topUpSlots } from "@/lib/slots";

export const dynamic = "force-dynamic";

export default async function Create() {
  const me = await requireRole("PLAYER");
  const now = await getNow();
  const sports = await db.sport.findMany({ where: { active: true }, orderBy: { id: "asc" } });
  const courts = await db.court.findMany({ where: { sportId: { in: sports.map((s) => s.id) }, venue: { approved: true } }, include: { venue: true } });
  await topUpSlots(courts.map((c) => c.id), now);
  const slots = await db.slot.findMany({ where: { courtId: { in: courts.map((c) => c.id) }, status: "free", startsAt: { gt: new Date(now.getTime() + 4 * 36e5) } }, orderBy: { startsAt: "asc" } });
  const ps = await db.playerSport.findMany({ where: { userId: me.id } });
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Create a game" sub="Pick a slot. Others who fit your level can join. Everyone pays at the court." />
      <CreateGameForm
        sports={sports.map((s) => ({ id: s.id, name: s.name, caps: capacityOptions(s.format) }))}
        courts={courts.map((c) => ({ id: c.id, name: c.name, venue: c.venue.name, area: c.venue.area, sportId: c.sportId, price: c.pricePerHour }))}
        slots={slots.map((s) => ({ courtId: s.courtId, iso: s.startsAt.toISOString(), label: fmtWhen(s.startsAt, now), peak: s.isPeak }))}
        myRatings={Object.fromEntries(ps.map((p) => [p.sportId, p.rating]))}
      />
    </div>
  );
}
