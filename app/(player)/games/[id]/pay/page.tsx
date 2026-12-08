import { requireRole } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import PaymentSheet from "@/components/PaymentSheet";
import { holdSpot } from "@/app/actions";
import { fmtWhen } from "@/lib/format";
import { getNow } from "@/lib/demo";

export const dynamic = "force-dynamic";

export default async function Pay({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireRole("PLAYER");
  const g = await db.game.findUnique({ where: { id: Number(id) }, include: { sport: true, venue: true, players: true } });
  if (!me || !g) redirect("/games");
  if (g.players.some((p) => p.userId === me.id) || g.players.length >= g.capacity) redirect(`/games/${g.id}`);
  const now = await getNow();
  const last = g.players.length === g.capacity - 1;
  return (
    <div className="mx-auto max-w-md">
      <Link href={`/games/${g.id}`} className="font-semibold text-court underline">Back</Link>
      <h1 className="my-3 text-4xl font-bold">Checkout</h1>
      <PaymentSheet
        amount={g.pricePerPlayer}
        title={`${g.sport.name} · your share`}
        detail={`${g.venue.name} · ${fmtWhen(g.startsAt, now)}`}
        what={`${g.sport.name} at ${g.venue.name}, ${fmtWhen(g.startsAt, now)}`}
        start={holdSpot.bind(null, g.id)}
        startLabel="Hold my spot and show account details"
        doneHref={`/games/${g.id}`}
        doneLabel="View game"
        extra={last ? <div className="rounded-md bg-sand-tint p-3 text-sm font-semibold text-sand">You&apos;re the last spot. The court is booked once every payment has been checked.</div> : null}
      />
    </div>
  );
}
