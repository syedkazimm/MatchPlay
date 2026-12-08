import { requireRole } from "@/lib/auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import PaymentSheet from "@/components/PaymentSheet";
import { buyPlus } from "@/app/actions";
import { A, PLUS_MONTH_OPEN } from "@/lib/assumptions";

export const dynamic = "force-dynamic";

export default async function PlusPay({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const me = await requireRole("PLAYER");
  const plan = (await searchParams).plan === "trial" ? "trial" : "month";
  const trial = plan === "trial";
  if (!trial && !PLUS_MONTH_OPEN) redirect("/plus");
  return (
    <div className="mx-auto max-w-md">
      <Link href="/plus" className="font-semibold text-court underline">Back</Link>
      <h1 className="my-3 text-4xl font-bold">Checkout</h1>
      <PaymentSheet
        amount={trial ? A.plusTrialPrice : A.playerSubscription}
        title="MatchPlay Plus"
        detail={trial ? `${A.plusTrialDays}-day trial` : "1 month"}
        what={`MatchPlay Plus ${trial ? "trial" : "month"} (${me.name})`}
        start={buyPlus.bind(null, plan)}
        startLabel="Show account details"
        doneHref="/plus"
        doneLabel="Done"
      />
    </div>
  );
}
