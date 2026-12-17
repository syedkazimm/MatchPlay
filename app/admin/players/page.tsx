import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { getNow } from "@/lib/demo";
import { PageHeader, Empty } from "@/components/ui";
import { plusStatus } from "@/lib/payments";
import { rs, fmtDate } from "@/lib/format";

export const dynamic = "force-dynamic";

/** Every player, with their Plus state and what they have paid. Opens each player's full payment history. */
export default async function AdminPlayers({ searchParams }: { searchParams: Promise<{ q?: string; plus?: string }> }) {
  await requireRole("ADMIN");
  const now = await getNow();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const players = await db.user.findMany({
    where: {
      role: "PLAYER",
      ...(q && { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] }),
    },
    include: { payments: { where: { gameId: null }, select: { amount: true, status: true } } }, // subscriptions only: old game pre-payments are not counted
    orderBy: { createdAt: "desc" },
  });
  const rows = players
    .map((u) => {
      const total = (s: string) => u.payments.filter((p) => p.status === s).reduce((t, p) => t + p.amount, 0);
      return { u, plus: plusStatus(u, now), paid: total("paid"), waiting: total("pending") };
    })
    .filter((r) => !sp.plus || r.plus.state === sp.plus);
  const filter = (v: string | undefined, label: string) => {
    const params = new URLSearchParams({ ...(q && { q }), ...(v && { plus: v }) });
    return <Link href={`/admin/players${params.size ? `?${params}` : ""}`} className={`tag ${sp.plus === v ? "bg-ink text-surface" : "border border-line bg-surface"}`}>{label}</Link>;
  };

  return (
    <>
      <PageHeader title="Players" sub="Open a player to see their subscription and payment history." />
      <form className="mb-3 flex gap-2" action="/admin/players">
        <input name="q" defaultValue={q} placeholder="Name, email or phone" aria-label="Search players" className="input flex-1" />
        {sp.plus && <input type="hidden" name="plus" value={sp.plus} />}
        <button className="btn btn-primary">Search</button>
      </form>
      <div className="mb-4 flex flex-wrap gap-2">
        {filter(undefined, "All")}{filter("active", "On Plus")}{filter("ended", "Plus ended")}{filter("never", "Never had Plus")}
      </div>
      {rows.length === 0 ? <Empty title="No players found." /> : (
        <section className="card overflow-x-auto">
          <table className="w-full text-left">
            <thead><tr className="border-b-2 border-ink text-sm text-muted"><th className="p-3">Player</th><th className="hidden p-3 md:table-cell">Phone</th><th className="p-3">Plus</th><th className="p-3 text-right">Total paid</th></tr></thead>
            <tbody className="divide-y divide-line">
              {rows.map(({ u, plus, paid, waiting }) => (
                <tr key={u.id}>
                  <td className="p-3"><Link href={`/admin/players/${u.id}`} className="font-semibold text-court underline">{u.name}</Link><div className="text-sm text-muted">{u.email ?? "no email"} · {u.area}</div></td>
                  <td className="hidden p-3 md:table-cell">{u.phone || "—"}</td>
                  <td className="p-3">{plus.state === "active" ? (plus.until ? `Until ${fmtDate(plus.until)}` : "Active, no end date") : plus.state === "ended" ? <span className="text-muted">Ended {fmtDate(plus.until!)}</span> : <span className="text-muted">Never</span>}</td>
                  <td className="p-3 text-right"><span className="num">{rs(paid)}</span>{waiting > 0 && <div className="text-sm font-semibold text-sand">+ {rs(waiting)} waiting for check</div>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}
