"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import TransferDetails, { type Method } from "./TransferDetails";
import { rs } from "@/lib/format";

const WALLETS: { id: Method; name: string }[] = [
  { id: "JAZZCASH", name: "JazzCash" },
  { id: "EASYPAISA", name: "Easypaisa" },
];

/**
 * Manual transfer checkout. `start` records a pending payment first (so no one sends money for a spot
 * that is already gone) and returns its reference; then the account details are shown.
 */
export default function PaymentSheet({
  amount, title, detail, what, start, startLabel, doneHref, doneLabel = "Done", extra,
}: {
  amount: number; title: string; detail: string; what: string; start: (m: Method) => Promise<number>;
  startLabel: string; doneHref: string; doneLabel?: string; extra?: React.ReactNode;
}) {
  const [method, setMethod] = useState<Method>("JAZZCASH");
  const [reference, setReference] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const [pending, run] = useTransition();

  const submit = () => run(async () => {
    try {
      setErr("");
      setReference(await start(method));
    } catch {
      setErr("That didn't work. The game may have just filled or closed. Go back and check, and don't send money yet.");
    }
  });

  return (
    <div className="card overflow-hidden">
      <div className="bg-court-tint p-4">
        <div className="text-sm font-semibold text-muted">{title}</div>
        <div className="num text-4xl">{rs(amount)}</div>
        <div className="text-sm text-muted">{detail}</div>
      </div>
      {reference === null ? (
        <div className="space-y-3 p-4">
          <div className="text-base font-bold">Pay with</div>
          <div role="group" aria-label="Wallet" className="grid grid-cols-2 gap-3">
            {WALLETS.map((x) => (
              <button key={x.id} type="button" onClick={() => setMethod(x.id)} aria-pressed={method === x.id} data-on={method === x.id} className="chip justify-center">{x.name}</button>
            ))}
          </div>
          <p className="text-sm text-muted">Next you get our account details. You send the money from your own wallet app and WhatsApp us the screenshot.</p>
          {extra}
          {err && <p role="alert" className="rounded-md bg-clay-tint p-3 text-sm font-semibold text-clay">{err}</p>}
          <button className="btn btn-primary w-full" disabled={pending} onClick={submit}>{pending ? "One moment" : startLabel}</button>
        </div>
      ) : (
        <div className="space-y-4 p-4">
          <TransferDetails amount={amount} method={method} reference={reference} what={what} />
          <Link href={doneHref} className="btn btn-ghost w-full">{doneLabel}</Link>
        </div>
      )}
    </div>
  );
}
