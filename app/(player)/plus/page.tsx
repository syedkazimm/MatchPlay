import { requireRole } from "@/lib/auth";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { db } from "@/lib/db";
import TransferDetails from "@/components/TransferDetails";
import { A, PLUS_MONTH_OPEN } from "@/lib/assumptions";
import { getNow } from "@/lib/demo";
import { cancelPlusRequest } from "@/app/actions";
import { plusIsActive, paymentFor, PAYMENT_STATUS } from "@/lib/payments";
import { rs, fmtDate } from "@/lib/format";

export const dynamic = "force-dynamic";

const PERKS = ["Priority matching into near-full games", "Skill-verified opponents only", "Smart reminders before cutoff", "Detailed rating history & stats"];

export default async function Plus() {
  const me = await requireRole("PLAYER");
  const now = await getNow();
  const active = plusIsActive(me, now);
  const history = await db.payment.findMany({ where: { userId: me.id, gameId: null }, orderBy: { id: "desc" } });
  const subs = history.filter((p) => p.status === "pending" || p.status === "paid");
  // while the monthly plan is closed, an old unpaid request for it is not shown
  const waiting = subs.find((p) => p.status === "pending" && (PLUS_MONTH_OPEN || p.amount === A.plusTrialPrice));
  const trialUsed = subs.some((p) => p.status === "paid");
  const plans = [
    { id: "trial", price: A.plusTrialPrice, name: `${A.plusTrialDays}-day trial`, note: "Try it once before you commit.", button: "Start the trial", closed: trialUsed ? "Already used" : "" },
    { id: "month", price: A.playerSubscription, name: "1 month", note: `${A.plusDays} days of Plus.`, button: "Get a month", closed: PLUS_MONTH_OPEN ? "" : "Coming soon" },
  ];
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="MatchPlay Plus" sub="The matchmaking subscription" />
      <div className="card p-6">
        <ul className="mb-5 divide-y divide-line border-b border-line">
          {PERKS.map((p) => <li key={p} className="py-3">{p}</li>)}
        </ul>
        {active ? (
          <p className="rounded-md bg-turf-tint p-4 font-bold text-turf">{me.plusUntil ? `Your subscription ends on ${fmtDate(me.plusUntil)}.` : "You're a Plus member."} Nothing renews automatically.</p>
        ) : waiting ? (
          <div className="space-y-4">
            <TransferDetails amount={waiting.amount} reference={waiting.id} what={`MatchPlay Plus (${me.name})`} />
            <form action={cancelPlusRequest} className="border-t border-line pt-4">
              <p className="mb-2 text-sm text-muted">Haven&apos;t sent the money yet? You can pick a different plan.</p>
              <button className="btn btn-ghost w-full">Change plan</button>
            </form>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              {plans.map((p) => (
                <section key={p.id} className="flex flex-col rounded-md border border-line p-3 sm:p-4">
                  <h2 className="text-xl font-bold">{p.name}</h2>
                  <div className="num text-4xl sm:text-5xl">{rs(p.price)}</div>
                  <p className="mb-4 mt-1 text-muted">{p.note}</p>
                  {p.closed ? (
                    <button disabled className="btn btn-ghost mt-auto w-full opacity-50">{p.closed}</button>
                  ) : (
                    <Link href={`/plus/pay?plan=${p.id}`} className="btn btn-primary mt-auto w-full">{p.button}</Link>
                  )}
                </section>
              ))}
            </div>
            <p className="mt-4 text-sm text-muted">Pay by JazzCash. Nothing renews automatically.</p>
          </>
        )}
        {!active && me.plusUntil && !waiting && <p className="mt-4 text-sm text-muted">Your last subscription ended on {fmtDate(me.plusUntil)}.</p>}
      </div>
      {history.length > 0 && (
        <section className="card mt-6 overflow-x-auto">
          <h2 className="p-4 pb-2 text-2xl font-bold">Your Plus payments</h2>
          <table className="w-full text-left">
            <thead><tr className="border-b-2 border-ink text-sm text-muted"><th className="p-3">Plan</th><th className="p-3">Amount</th><th className="p-3">Status</th><th className="p-3">Plus until</th></tr></thead>
            <tbody className="divide-y divide-line">
              {history.map((p) => (
                <tr key={p.id}>
                  <td className="p-3">{paymentFor(p, me.role)}<div className="text-sm text-muted">MP-{p.id} · {fmtDate(p.createdAt)}</div></td>
                  <td className="num p-3">{rs(p.amount)}</td>
                  <td className="p-3">{PAYMENT_STATUS[p.status] ?? p.status}</td>
                  <td className="p-3">{p.coversUntil ? fmtDate(p.coversUntil) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
