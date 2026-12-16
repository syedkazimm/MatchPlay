import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHeader, Empty } from "@/components/ui";
import { editDate } from "@/app/actions";
import { paymentFor, PAYMENT_STATUS } from "@/lib/payments";
import { rs, fmtDate, toKarachiInput } from "@/lib/format";

export const dynamic = "force-dynamic";
// Hidden: not in the admin navigation and not linked from anywhere. Open /admin/edit-dates directly.
export const metadata = { robots: { index: false, follow: false } };

const MAX = () => toKarachiInput(new Date());

function DateForm({ playerId, model, recordId, field, value, label }: { playerId: number; model: string; recordId: number; field: string; value: Date | null; label: string }) {
  return (
    <form action={editDate} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="playerId" value={playerId} />
      <input type="hidden" name="model" value={model} />
      <input type="hidden" name="recordId" value={recordId} />
      <input type="hidden" name="field" value={field} />
      <label className="text-sm text-muted">{label}
        <input type="datetime-local" name="value" required defaultValue={value ? toKarachiInput(value) : ""} max={MAX()} className="input mt-1 block" />
      </label>
      <button className="btn btn-ghost btn-sm">Save</button>
    </form>
  );
}

export default async function EditDates({ searchParams }: { searchParams: Promise<{ q?: string; player?: string; saved?: string; error?: string }> }) {
  await requireRole("ADMIN");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const playerId = Number(sp.player);
  const player = Number.isInteger(playerId) && playerId > 0
    ? await db.user.findFirst({ where: { id: playerId, role: { in: ["PLAYER", "VENUE"] } }, include: { venues: true } })
    : null;
  // every player and venue owner, or only those matching the optional filter
  const matches = player ? [] : await db.user.findMany({
    where: {
      role: { in: ["PLAYER", "VENUE"] },
      ...(q && { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }, { venues: { some: { name: { contains: q, mode: "insensitive" } } } }] }),
    },
    include: { _count: { select: { payments: true } }, venues: { select: { name: true } } },
    orderBy: { name: "asc" },
  });
  const groups = [
    { title: "Venue owners", rows: matches.filter((u) => u.role === "VENUE") },
    { title: "Players", rows: matches.filter((u) => u.role === "PLAYER") },
  ];
  const payments = player ? await db.payment.findMany({ where: { userId: player.id }, include: { game: { include: { sport: true, venue: true } } }, orderBy: { id: "desc" } }) : [];
  const log = player
    ? await db.dateEdit.findMany({ where: { OR: [{ model: "User", recordId: player.id }, { model: "Payment", recordId: { in: payments.map((p) => p.id) } }] }, orderBy: { id: "desc" }, take: 30 })
    : [];

  return (
    <>
      <PageHeader title="Edit dates" sub="Change when a player or venue owner signed up and when their payments were made or decided. Times are Karachi time. Every change is logged below." />
      {sp.saved && <p role="status" className="mb-4 rounded-md bg-turf-tint p-3 font-semibold text-turf">{sp.saved}</p>}
      {sp.error && <p role="alert" className="mb-4 rounded-md bg-clay-tint p-3 font-semibold text-clay">{sp.error}</p>}

      {!player ? (
        <>
          <form className="mb-4 flex gap-2" action="/admin/edit-dates">
            <input name="q" defaultValue={q} placeholder="Filter by name, email, phone or venue (optional)" aria-label="Filter accounts" className="input flex-1" />
            <button className="btn btn-ghost">Filter</button>
            {q && <Link href="/admin/edit-dates" className="btn btn-ghost">Clear</Link>}
          </form>
          {q && <p className="mb-4 text-muted">Showing accounts matching &quot;{q}&quot;.</p>}
          <div className="space-y-6">
            {groups.map((g) => (
              <section key={g.title}>
                <h2 className="mb-2 text-2xl font-bold">{g.title} ({g.rows.length})</h2>
                {g.rows.length === 0 ? <Empty title={`No ${g.title.toLowerCase()} found.`} /> : (
                  <ul className="card divide-y divide-line">
                    {g.rows.map((u) => (
                      <li key={u.id}>
                        <Link href={`/admin/edit-dates?player=${u.id}`} className="flex flex-wrap items-center justify-between gap-x-4 p-3 hover:bg-court-tint">
                          <span><b>{u.name}</b> <span className="text-muted">· {u.venues.length ? `${u.venues.map((v) => v.name).join(", ")} · ` : ""}{u.email ?? "no email"}</span></span>
                          <span className="text-sm text-muted">joined {fmtDate(u.createdAt)} · {u._count.payments} payment{u._count.payments === 1 ? "" : "s"}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        </>
      ) : (
        <div className="space-y-6">
          <Link href="/admin/edit-dates" className="font-semibold text-court underline">Pick another account</Link>
          <section className="card p-4">
            <h2 className="text-2xl font-bold">{player.name}</h2>
            <p className="mb-3 text-muted">{player.email ?? "no email"} · {player.phone || "no phone"} · {player.role === "VENUE" ? <>Venue owner: {player.venues.map((v) => v.name).join(", ") || "no venue"}</> : <Link href={`/admin/players/${player.id}`} className="underline">payment history</Link>}</p>
            <DateForm playerId={player.id} model="User" recordId={player.id} field="createdAt" value={player.createdAt} label="Account created" />
          </section>

          <section className="card overflow-x-auto">
            <h2 className="p-4 pb-2 text-2xl font-bold">Payments</h2>
            {payments.length === 0 ? <div className="p-4 pt-0"><Empty title="No payments." /></div> : (
              <ul className="divide-y divide-line">
                {payments.map((p) => (
                  <li key={p.id} className="space-y-3 p-4">
                    <div><b>MP-{p.id}</b> · {paymentFor(p, player.role, p.game)} · <span className="num">{rs(p.amount)}</span> · {PAYMENT_STATUS[p.status] ?? p.status}</div>
                    <div className="flex flex-wrap gap-6">
                      <DateForm playerId={player.id} model="Payment" recordId={p.id} field="createdAt" value={p.createdAt} label="Payment made" />
                      {p.decidedAt
                        ? <DateForm playerId={player.id} model="Payment" recordId={p.id} field="decidedAt" value={p.decidedAt} label="Decided by admin" />
                        : <p className="self-end pb-2 text-sm text-muted">Not decided yet</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card overflow-x-auto">
            <h2 className="p-4 pb-2 text-2xl font-bold">Change log</h2>
            {log.length === 0 ? <div className="p-4 pt-0"><Empty title="No dates changed for this account yet." /></div> : (
              <table className="w-full text-left">
                <thead><tr className="border-b-2 border-ink text-sm text-muted"><th className="p-3">What</th><th className="p-3">Was</th><th className="p-3">Now</th><th className="hidden p-3 sm:table-cell">Changed</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {log.map((e) => (
                    <tr key={e.id}>
                      <td className="p-3">{e.model === "User" ? "Account created" : `MP-${e.recordId} ${e.field === "decidedAt" ? "decided" : "made"}`}</td>
                      <td className="p-3">{e.oldValue ? fmtDate(e.oldValue) : "—"}</td>
                      <td className="p-3">{fmtDate(e.newValue)}</td>
                      <td className="hidden p-3 text-muted sm:table-cell">{fmtDate(e.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      )}
    </>
  );
}
