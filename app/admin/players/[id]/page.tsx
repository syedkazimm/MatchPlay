import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { getNow } from "@/lib/demo";
import { PageHeader, Scoreboard, Empty } from "@/components/ui";
import { plusStatus, paymentFor, PAYMENT_STATUS } from "@/lib/payments";
import { reliabilityPct } from "@/lib/booking";
import { rs, fmtDate, fmtWhen } from "@/lib/format";

export const dynamic = "force-dynamic";

const STATUS_TONE: Record<string, string> = {
  paid: "text-turf", refunded: "text-turf", pending: "text-sand", refund_due: "text-sand",
  rejected: "text-clay", forfeited: "text-clay", withdrawn: "text-muted",
};

/** One player's Plus subscriptions and every payment they have made. */
export default async function AdminPlayer({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("ADMIN");
  const now = await getNow();
  const id = Number((await params).id);
  const u = Number.isInteger(id) ? await db.user.findFirst({ where: { id, role: "PLAYER" } }) : null;
  if (!u) notFound();
  const payments = await db.payment.findMany({
    where: { userId: u.id },
    include: { game: { include: { sport: true, venue: true } } },
    orderBy: { id: "desc" },
  });
  const subs = payments.filter((p) => !p.gameId);
  const games = payments.filter((p) => p.gameId);
  // totals count subscriptions only: game pre-payments are from before players paid at the court
  const sum = (s: string) => subs.filter((p) => p.status === s).reduce((t, p) => t + p.amount, 0);
  const paidCount = subs.filter((p) => p.status === "paid").length;
  const plus = plusStatus(u, now);
  const status = (s: string) => <span className={`font-semibold ${STATUS_TONE[s] ?? ""}`}>{PAYMENT_STATUS[s] ?? s}</span>;
  const decided = (d: Date | null) => (d ? fmtDate(d) : "—");

  return (
    <>
      <Link href="/admin/players" className="font-semibold text-court underline">All players</Link>
      <PageHeader
        title={u.name}
        sub={<>{u.email ?? "no email"} · {u.phone || "no phone"} · {u.area} · joined {fmtDate(u.createdAt)}</>}
      />
      <div className="mb-8 rounded-lg border-2 border-ink p-4">
        <div className="text-sm text-muted">MatchPlay Plus</div>
        <div className="text-xl font-bold">
          {plus.state === "active" ? (plus.until ? `Active, ends ${fmtDate(plus.until)}` : "Active, no end date (demo member)") : plus.state === "ended" ? `Ended ${fmtDate(plus.until!)}` : "Never subscribed"}
        </div>
      </div>
      <Scoreboard items={[
        { label: "Total paid", value: rs(sum("paid")), sub: `${paidCount} approved Plus ${paidCount === 1 ? "payment" : "payments"}` },
        { label: "Waiting for check", value: rs(sum("pending")), sub: sum("pending") ? "approve it under Payments" : "nothing waiting" },
        { label: "Reliability", value: `${reliabilityPct(u)}%`, sub: `${u.relAttended} of ${u.relJoined} games` },
      ]} />

      <section className="card mt-8 overflow-x-auto">
        <h2 className="p-4 pb-2 text-2xl font-bold">Subscription history</h2>
        {subs.length === 0 ? <div className="p-4 pt-0"><Empty title="No Plus payments yet." /></div> : (
          <table className="w-full text-left">
            <thead><tr className="border-b-2 border-ink text-sm text-muted"><th className="p-3">Plan</th><th className="p-3">Amount</th><th className="p-3">Status</th><th className="hidden p-3 sm:table-cell">Requested</th><th className="hidden p-3 sm:table-cell">Decided</th><th className="p-3">Plus until</th></tr></thead>
            <tbody className="divide-y divide-line">
              {subs.map((p) => (
                <tr key={p.id}>
                  <td className="p-3">{paymentFor(p, u.role)}<div className="text-sm text-muted">MP-{p.id}</div></td>
                  <td className="num p-3">{rs(p.amount)}</td>
                  <td className="p-3">{status(p.status)}</td>
                  <td className="hidden p-3 sm:table-cell">{fmtDate(p.createdAt)}</td>
                  <td className="hidden p-3 sm:table-cell">{decided(p.decidedAt)}</td>
                  <td className="p-3">{p.coversUntil ? fmtDate(p.coversUntil) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {games.length > 0 && (
        <section className="card mt-8 overflow-x-auto">
          <h2 className="p-4 pb-2 text-2xl font-bold">Old game pre-payments</h2>
          <p className="px-4 pb-2 text-sm text-muted">From before players paid at the court. Not counted in Total paid.</p>
          <table className="w-full text-left">
            <thead><tr className="border-b-2 border-ink text-sm text-muted"><th className="p-3">Game</th><th className="p-3">Amount</th><th className="p-3">Status</th><th className="hidden p-3 sm:table-cell">Requested</th><th className="hidden p-3 sm:table-cell">Decided</th></tr></thead>
            <tbody className="divide-y divide-line">
              {games.map((p) => (
                <tr key={p.id}>
                  <td className="p-3">{paymentFor(p, u.role, p.game)}<div className="text-sm text-muted">MP-{p.id}{p.game ? ` · ${fmtWhen(p.game.startsAt, now)}` : ""}</div></td>
                  <td className="num p-3">{rs(p.amount)}</td>
                  <td className="p-3">{status(p.status)}</td>
                  <td className="hidden p-3 sm:table-cell">{fmtDate(p.createdAt)}</td>
                  <td className="hidden p-3 sm:table-cell">{decided(p.decidedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}
