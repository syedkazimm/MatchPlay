import { requireRole } from "@/lib/auth";
import Link from "next/link";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import TransferDetails from "@/components/TransferDetails";
import { A } from "@/lib/assumptions";
import { rs } from "@/lib/format";

export const dynamic = "force-dynamic";
const PERKS = ["Top placement in the game feed", "Auto-post empty off-peak slots", "Booking & payout analytics", "No-show forfeit reports", "Priority support"];

export default async function Pro() {
  const me = await requireRole("VENUE");
  const venues = await db.venue.findMany({ where: { ownerId: me.id } });
  const pro = venues.every((v) => v.proActive);
  const waiting = await db.payment.findFirst({ where: { userId: me.id, gameId: null, status: "pending" } });
  const be = Math.ceil(A.venuePro / A.offPeakHourMargin);
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Venue Pro" sub="For courts that want their quiet hours filled" />
      <div className="card p-6">
        <div className="num text-6xl">{rs(A.venuePro)}<span className="text-xl text-muted"> a month</span></div>
        <p className="text-sm text-muted">Placeholder price (assumption)</p>
        <p className="mt-4 rounded-md bg-ball p-4 text-lg font-bold">Pays for itself after about {be} filled off-peak hours.</p>
        <ul className="my-5 divide-y divide-line border-y border-line">{PERKS.map((p) => <li key={p} className="py-3">{p}</li>)}</ul>
        {pro ? <p className="rounded-md bg-turf-tint p-4 font-bold text-turf">Venue Pro is active.</p>
          : waiting ? <TransferDetails amount={waiting.amount} method={waiting.method as "JAZZCASH" | "EASYPAISA"} reference={waiting.id} what={`Venue Pro (${me.name})`} />
          : <Link href="/venue/pro/pay" className="btn btn-primary w-full">Upgrade with JazzCash or Easypaisa</Link>}
      </div>
    </div>
  );
}
