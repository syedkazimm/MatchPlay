import { requireRole } from "@/lib/auth";
import Link from "next/link";
import PaymentSheet from "@/components/PaymentSheet";
import { buyPlus } from "@/app/actions";
import { A } from "@/lib/assumptions";

export const dynamic = "force-dynamic";

export default async function PlusPay() {
  const me = await requireRole("PLAYER");
  return (
    <div className="mx-auto max-w-md">
      <Link href={`/plus`} className="font-semibold text-court underline">Back</Link>
      <h1 className="my-3 text-4xl font-bold">Checkout</h1>
      <PaymentSheet amount={A.playerSubscription} title="MatchPlay Plus" detail="Monthly subscription" what={`MatchPlay Plus (${me.name})`} start={buyPlus} startLabel="Show account details" doneHref="/plus" doneLabel="Done" />
    </div>
  );
}
