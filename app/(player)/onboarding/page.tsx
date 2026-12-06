import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import Onboarding from "@/components/Onboarding";
import { PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function Page() {
  const me = await requireRole("PLAYER");
  const sports = await db.sport.findMany({ orderBy: { id: "asc" } });
  const mine = await db.playerSport.findMany({ where: { userId: me.id } });
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Rate yourself" sub="Which sports do you play?" />
      <Onboarding sports={sports.map((s) => ({ id: s.id, name: s.name, format: s.format, active: s.active }))} already={mine.map((m) => m.sportId)} />
    </div>
  );
}
