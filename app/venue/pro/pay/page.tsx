import { requireRole } from "@/lib/auth";
import PaymentSheet from "@/components/PaymentSheet";
import { buyPro } from "@/app/actions";
import { A } from "@/lib/assumptions";

export const dynamic = "force-dynamic";

export default async function ProPay() {
  const me = await requireRole("VENUE");
  return (
    <div className="mx-auto max-w-md">
      <PaymentSheet amount={A.venuePro} title="Venue Pro" detail="Monthly subscription" pay={buyPro} doneHref="/venue/pro" doneLabel="Done" phone={me?.phone} />
    </div>
  );
}
