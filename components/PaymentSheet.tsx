"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Icon from "./Icon";
import { rs } from "@/lib/format";

type Method = "JAZZCASH" | "EASYPAISA";
const WALLETS: { id: Method; name: string; color: string; tag: string }[] = [
  { id: "JAZZCASH", name: "JazzCash", color: "#e30613", tag: "JC" },
  { id: "EASYPAISA", name: "Easypaisa", color: "#3ab44a", tag: "EP" },
];

/** Fake JazzCash / Easypaisa checkout. No real payment API is called. */
export default function PaymentSheet({
  amount, title, detail, pay, doneHref, doneLabel = "Done", phone = "0300-1234567", extra,
}: {
  amount: number; title: string; detail: string; pay: (m: Method) => Promise<unknown>;
  doneHref: string; doneLabel?: string; phone?: string; extra?: React.ReactNode;
}) {
  const router = useRouter();
  const [step, setStep] = useState<"wallet" | "pin" | "busy" | "done" | "error">("wallet");
  const [method, setMethod] = useState<Method>("JAZZCASH");
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");
  const [, start] = useTransition();
  const w = WALLETS.find((x) => x.id === method)!;

  function confirm() {
    setStep("busy");
    start(async () => {
      try {
        await new Promise((r) => setTimeout(r, 1100)); // feel of a real wallet round-trip
        await pay(method);
        setStep("done");
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Payment failed");
        setStep("error");
      }
    });
  }

  return (
    <div>
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between p-4" style={{ background: step === "wallet" ? "var(--color-court-tint)" : w.color + "1f" }}>
          <div>
            <div className="text-sm font-semibold text-muted">{title}</div>
            <div className="num text-4xl">{rs(amount)}</div>
            <div className="text-sm text-muted">{detail}</div>
          </div>
          <div className="grid h-14 w-14 place-items-center rounded-md text-xl font-bold text-white" style={{ background: w.color }}>{w.tag}</div>
        </div>

        {step === "wallet" && (
          <div className="space-y-3 p-4">
            <div className="text-base font-bold">Pay with</div>
            <div className="grid grid-cols-2 gap-3">
              {WALLETS.map((x) => (
                <button key={x.id} onClick={() => setMethod(x.id)} aria-pressed={method === x.id}
                  className={`flex min-h-[64px] items-center gap-3 rounded-md border-2 p-3 text-left font-bold ${method === x.id ? "border-court bg-court-tint" : "border-line bg-surface"}`}>
                  <span className="grid h-9 w-9 place-items-center rounded text-sm font-bold text-white" style={{ background: x.color }}>{x.tag}</span>
                  {x.name}
                </button>
              ))}
            </div>
            <label className="block text-sm font-semibold text-muted" htmlFor="wallet-no">Mobile account number</label>
            <input id="wallet-no" className="input" defaultValue={phone} inputMode="tel" />
            <div className="flex items-start gap-2 rounded-md bg-turf-tint p-3 text-sm text-turf">
              <Icon name="shield" size={20} className="mt-0.5 shrink-0" />
              <span><b>Your money is protected.</b> Cancel early for a full refund. If the game never fills, you get it all back.</span>
            </div>
            {extra}
            <button className="btn btn-primary w-full" onClick={() => setStep("pin")}>Continue with {w.name}</button>
          </div>
        )}

        {step === "pin" && (
          <div className="space-y-3 p-4">
            <div className="text-base font-bold">Enter your {w.name} PIN</div>
            <p className="text-sm text-muted">Demo mode: any 4 digits work. No real payment is made.</p>
            <input aria-label="4 digit PIN" className="input text-center text-2xl tracking-[0.6em]" type="password" inputMode="numeric" maxLength={4}
              value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} autoFocus />
            <div className="grid grid-cols-3 gap-2" aria-hidden>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <button key={n} type="button" className="btn btn-ghost" onClick={() => setPin((p) => (p + n).slice(0, 4))}>{n}</button>
              ))}
              <button type="button" className="btn btn-ghost" onClick={() => setPin("")}>Clear</button>
              <button type="button" className="btn btn-ghost" onClick={() => setPin((p) => (p + "0").slice(0, 4))}>0</button>
              <button type="button" className="btn btn-ghost" onClick={() => setPin((p) => p.slice(0, -1))}>⌫</button>
            </div>
            <button className="btn btn-primary w-full" disabled={pin.length !== 4} onClick={confirm}>Pay {rs(amount)}</button>
            <button className="btn btn-ghost w-full" onClick={() => setStep("wallet")}>Back</button>
          </div>
        )}

        {step === "busy" && (
          <div className="grid place-items-center gap-3 p-10" role="status" aria-live="polite">
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-line border-t-court" />
            <div className="font-bold">Confirming with {w.name}…</div>
          </div>
        )}

        {step === "done" && (
          <div className="grid place-items-center gap-3 p-8 text-center" role="status">
            <div className="grid h-20 w-20 place-items-center rounded-full bg-turf text-white"><Icon name="check" size={44} /></div>
            <div className="text-2xl font-bold">Payment successful</div>
            <p className="text-muted">{rs(amount)} paid via {w.name}. Ref MP-{Math.floor(100000 + Math.random() * 899999)}</p>
            <button className="btn btn-primary w-full" onClick={() => { router.push(doneHref); router.refresh(); }}>{doneLabel}</button>
          </div>
        )}

        {step === "error" && (
          <div className="space-y-3 p-6 text-center" role="alert">
            <div className="text-xl font-bold text-clay">Couldn&apos;t complete payment</div>
            <p className="text-muted">{err}</p>
            <button className="btn btn-ghost w-full" onClick={() => router.push(doneHref)}>Back to game</button>
          </div>
        )}
      </div>
    </div>
  );
}
