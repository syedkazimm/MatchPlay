import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import AddCourtForm from "@/components/AddCourtForm";
import { rs } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Courts() {
  const me = await requireRole("VENUE");
  const [courts, sports] = await Promise.all([
    db.court.findMany({ where: { venue: { ownerId: me.id } }, include: { sport: true }, orderBy: { id: "asc" } }),
    db.sport.findMany({ where: { active: true }, orderBy: { id: "asc" } }),
  ]);
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="Courts" sub="Hourly slots from 3 PM to 11 PM are created for the next 7 days." />
      <div className="card divide-y divide-line">
        {courts.length === 0 && <p className="p-5 text-muted">No courts yet. Add your first one below.</p>}
        {courts.map((c) => (
          <div key={c.id} className="flex items-center justify-between gap-3 p-4">
            <div><b>{c.name}</b><div className="text-sm text-muted">{c.sport.name}</div></div>
            <span className="num">{rs(c.pricePerHour)}<span className="text-sm text-muted"> / hour</span></span>
          </div>
        ))}
      </div>
      <div className="card p-5">
        <h2 className="mb-3 text-xl font-bold">Add a court</h2>
        <AddCourtForm sports={sports.map((s) => ({ id: s.id, name: s.name }))} />
      </div>
    </div>
  );
}
