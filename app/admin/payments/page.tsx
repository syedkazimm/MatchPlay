import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { getNow } from "@/lib/demo";
import { sweepUnfilled } from "@/lib/booking";
import { verifyPayment, markRefunded } from "@/app/actions";
import { PageHeader, Empty } from "@/components/ui";
import { rs, fmtWhen } from "@/lib/format";
import Link from "next/link";
import { paymentFor } from "@/lib/payments";

export const dynamic = "force-dynamic";

export default async function AdminPayments() {
  await requireRole("ADMIN");
  const now = await getNow();
  await sweepUnfilled(now);
  const rows = await db.payment.findMany({
    where: { status: { in: ["pending", "refund_due"] } },
    include: { user: true, game: { include: { sport: true, venue: true } } },
    orderBy: { id: "asc" },
  });
  const row = (p: (typeof rows)[number]) => (
    <div key={p.id} className="card flex flex-wrap items-center justify-between gap-4 p-4">
      <div className="min-w-0">
        <div><span className="num text-2xl">{rs(p.amount)}</span> <b>MP-{p.id}</b> · {p.method === "JAZZCASH" ? "JazzCash" : "Easypaisa"}</div>
        <div>{p.user.role === "PLAYER" ? <Link href={`/admin/players/${p.user.id}`} className="font-bold text-court underline">{p.user.name}</Link> : <b>{p.user.name}</b>} · {p.user.phone || "no phone"} · {p.user.email}</div>
        <div className="text-sm text-muted">{paymentFor(p, p.user.role, p.game)}{p.game ? `, ${fmtWhen(p.game.startsAt, now)}` : ""}</div>
      </div>
      <div className="flex gap-2">
        {p.status === "pending" ? (
          <form action={verifyPayment.bind(null, p.id, true)}><button className="btn btn-primary btn-sm">Money received</button></form>
        ) : (
          <form action={markRefunded.bind(null, p.id)}><button className="btn btn-primary btn-sm">Refund sent</button></form>
        )}
        <form action={verifyPayment.bind(null, p.id, false)}><button className="btn btn-ghost btn-sm">Nothing received</button></form>
      </div>
    </div>
  );
  const pending = rows.filter((p) => p.status === "pending");
  const refunds = rows.filter((p) => p.status === "refund_due");
  return (
    <div className="space-y-8">
      <PageHeader title="Payments" sub="Match each WhatsApp screenshot by its MP reference, and check the money is in the account before you approve." />
      <section className="space-y-3">
        <h2 className="text-2xl font-bold">To check ({pending.length})</h2>
        {pending.length ? pending.map(row) : <Empty title="Nothing to check." />}
      </section>
      <section className="space-y-3">
        <h2 className="text-2xl font-bold">Refunds to send ({refunds.length})</h2>
        {refunds.length ? refunds.map(row) : <Empty title="No refunds owed." />}
      </section>
    </div>
  );
}
