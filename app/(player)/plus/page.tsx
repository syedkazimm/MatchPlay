import { requireRole } from "@/lib/auth";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { db } from "@/lib/db";
import TransferDetails from "@/components/TransferDetails";
import { A } from "@/lib/assumptions";
import { rs } from "@/lib/format";

export const dynamic = "force-dynamic";

const PERKS = ["Priority matching into near-full games", "Skill-verified opponents only", "Smart reminders before cutoff", "Detailed rating history & stats", "Same fixed price, every month"];

export default async function Plus() {
  const me = await requireRole("PLAYER");
  const waiting = await db.payment.findFirst({ where: { userId: me.id, gameId: null, status: "pending" } });
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="MatchPlay Plus" sub="The matchmaking subscription" />
      <div className="card p-6">
        <div className="num text-6xl">{rs(A.playerSubscription)}<span className="text-xl text-muted"> a month</span></div>
        <p className="text-muted">Fixed price. Cancel any time.</p>
        <ul className="my-5 divide-y divide-line border-y border-line">
          {PERKS.map((p) => <li key={p} className="py-3">{p}</li>)}
        </ul>
        {me.plusActive ? <p className="rounded-md bg-turf-tint p-4 font-bold text-turf">You&apos;re a Plus member.</p>
          : waiting ? <TransferDetails amount={waiting.amount} method={waiting.method as "JAZZCASH" | "EASYPAISA"} reference={waiting.id} what={`MatchPlay Plus (${me.name})`} />
          : <Link href="/plus/pay" className="btn btn-primary w-full">Subscribe with JazzCash or Easypaisa</Link>}
      </div>
    </div>
  );
}
