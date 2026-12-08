import { requireRole } from "@/lib/auth";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { db } from "@/lib/db";
import TransferDetails from "@/components/TransferDetails";
import { A, PLUS_MONTH_OPEN } from "@/lib/assumptions";
import { getNow } from "@/lib/demo";
import { cancelPlusRequest } from "@/app/actions";
import { plusIsActive } from "@/lib/payments";
import { rs, fmtDay } from "@/lib/format";

export const dynamic = "force-dynamic";

const PERKS = ["Priority matching into near-full games", "Skill-verified opponents only", "Smart reminders before cutoff", "Detailed rating history & stats"];

export default async function Plus() {
  const me = await requireRole("PLAYER");
  const now = await getNow();
  const active = plusIsActive(me, now);
  const subs = await db.payment.findMany({ where: { userId: me.id, gameId: null, status: { in: ["pending", "paid"] } } });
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
          <p className="rounded-md bg-turf-tint p-4 font-bold text-turf">You&apos;re a Plus member{me.plusUntil ? ` until ${fmtDay(me.plusUntil, now)}` : ""}.</p>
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
      </div>
    </div>
  );
}
