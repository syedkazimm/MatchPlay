import { PAY_TO } from "@/lib/assumptions";
import { rs } from "@/lib/format";

const NAMES = { JAZZCASH: "JazzCash", EASYPAISA: "Easypaisa" } as const;
export type Method = keyof typeof NAMES;

/** Where to send the money, and where to send the proof. */
export default function TransferDetails({ amount, method, reference, what }: { amount: number; method: Method; reference: number; what: string }) {
  const number = method === "JAZZCASH" ? PAY_TO.jazzcash : PAY_TO.easypaisa;
  const text = `MatchPlay payment MP-${reference}: ${rs(amount)} by ${NAMES[method]} for ${what}. Screenshot attached.`;
  const wa = `https://wa.me/92${PAY_TO.whatsapp.replace(/^0/, "")}?text=${encodeURIComponent(text)}`;
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold">1. Send {rs(amount)} by {NAMES[method]}</h2>
        <dl className="mt-2 divide-y divide-line rounded-md border border-line">
          <div className="flex justify-between gap-3 p-3"><dt className="text-muted">Account number</dt><dd className="num select-all text-2xl">{number}</dd></div>
          <div className="flex justify-between gap-3 p-3"><dt className="text-muted">Account name</dt><dd className="font-bold">{PAY_TO.accountName}</dd></div>
          <div className="flex justify-between gap-3 p-3"><dt className="text-muted">Your reference</dt><dd className="num select-all text-xl">MP-{reference}</dd></div>
        </dl>
      </div>
      <div>
        <h2 className="text-xl font-bold">2. WhatsApp the screenshot</h2>
        <p className="mt-1 text-muted">Send your payment screenshot to <b className="select-all text-ink">{PAY_TO.whatsapp}</b> and include the reference.</p>
        <a href={wa} target="_blank" rel="noreferrer" className="btn btn-primary mt-3 w-full">Open WhatsApp</a>
      </div>
      <p className="rounded-md bg-sand-tint p-3 text-sm font-semibold text-sand">It counts as paid once we have checked your screenshot.</p>
    </div>
  );
}
