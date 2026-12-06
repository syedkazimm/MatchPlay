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
      <PaymentSheet amount={A.playerSubscription} title="MatchPlay Plus" detail="Monthly subscription" pay={buyPlus} doneHref="/plus" doneLabel="Done" phone={me?.phone} />
    </div>
  );
}
