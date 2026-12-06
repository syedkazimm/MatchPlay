import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHeader, Empty } from "@/components/ui";
import { setVenueApproval, rejectVenue } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function AdminVenues() {
  await requireRole("ADMIN");
  const venues = await db.venue.findMany({ include: { owner: true, courts: { include: { sport: true } } }, orderBy: { id: "desc" } });
  const pending = venues.filter((v) => !v.approved);
  const approved = venues.filter((v) => v.approved);
  const Card = ({ v }: { v: (typeof venues)[number] }) => (
    <div className="card flex flex-wrap items-start justify-between gap-4 p-5">
      <div className="min-w-0">
        <h3 className="text-xl font-bold">{v.name}</h3>
        <p className="text-muted">{v.address}, {v.area}</p>
        <p className="mt-2 text-sm">Owner: <b>{v.owner.name}</b> · {v.owner.email} · {v.owner.phone || "no phone"}</p>
        <p className="mt-1 text-sm text-muted">{v.courts.length ? v.courts.map((c) => `${c.name} (${c.sport.name})`).join(", ") : "No courts added yet"}</p>
      </div>
      <div className="flex gap-2">
        {v.approved ? (
          <form action={setVenueApproval.bind(null, v.id, false)}><button className="btn btn-ghost btn-sm">Suspend</button></form>
        ) : (
          <>
            <form action={setVenueApproval.bind(null, v.id, true)}><button className="btn btn-primary btn-sm">Approve</button></form>
            <form action={rejectVenue.bind(null, v.id)}><button className="btn btn-ghost btn-sm">Reject</button></form>
          </>
        )}
      </div>
    </div>
  );
  return (
    <div className="space-y-8">
      <PageHeader title="Venues" sub="Approve venues before players can see and book them. Rejecting removes the venue and its owner's account." />
      <section className="space-y-3">
        <h2 className="text-2xl font-bold">Waiting for approval ({pending.length})</h2>
        {pending.length ? pending.map((v) => <Card key={v.id} v={v} />) : <Empty title="No venues are waiting." />}
      </section>
      <section className="space-y-3">
        <h2 className="text-2xl font-bold">Approved ({approved.length})</h2>
        {approved.length ? approved.map((v) => <Card key={v.id} v={v} />) : <Empty title="No approved venues yet." />}
      </section>
    </div>
  );
}
