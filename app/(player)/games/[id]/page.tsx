import { requireRole } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getNow } from "@/lib/demo";
import { gameViews, parseBands } from "@/lib/queries";
import { Status, TierBadge, PageHeader } from "@/components/ui";
import Court from "@/components/Court";
import { HostPlayerActions, JoinButton, LeaveButton, ScoreForm } from "@/components/GameActions";
import { WALLETS, fmtMobile, whatsappLink, type Wallet } from "@/lib/wallet";
import { rs, fmtWhen, fmtDate } from "@/lib/format";
import { avg } from "@/lib/rating";
import { hoursUntil, isLateCancel } from "@/lib/payments";
import { canSubmitResult } from "@/lib/booking";

export const dynamic = "force-dynamic";

export default async function GameDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireRole("PLAYER");
  const now = await getNow();
  const [g] = await gameViews({ id: Number(id) }, me);
  if (!g) notFound();
  const bands = parseBands(g.sport.tierBands);
  const left = g.capacity - g.players.length;
  const courtTotal = g.pricePerPlayer * g.capacity;
  const full = left === 0;
  const hasTeams = full && g.players.every((p) => p.team);
  const mePlayer = g.players.find((p) => p.userId === me.id);
  const hrs = hoursUntil(g.startsAt, now);
  const late = isLateCancel(g.startsAt, now);
  const over = canSubmitResult(g.startsAt, now);
  const past = g.startsAt.getTime() < now.getTime();
  const rh = g.status === "completed" ? await db.ratingHistory.findFirst({ where: { gameId: g.id, userId: me.id } }) : null;
  const r = g.result;
  const mySide = mePlayer?.team ?? "A";
  // scores shown from the player's side: [you, opponents]
  const flip = (a: number | null | undefined, b: number | null | undefined): [number, number] | null =>
    a == null || b == null ? null : mySide === "A" ? [a, b] : [b, a];
  const mine = r ? (mySide === "A" ? flip(r.scoreAForA, r.scoreBForA) : flip(r.scoreAForB, r.scoreBForB)) : null;
  const theirs = r ? (mySide === "A" ? flip(r.scoreAForB, r.scoreBForB) : flip(r.scoreAForA, r.scoreBForA)) : null;
  const myFinal = r?.confirmed ? flip(r.scoreA, r.scoreB) : null;
  const teamAvg = (t: string) => avg(g.players.filter((p) => p.team === t).map((p) => p.rating));
  const canJoin = !mePlayer && left > 0 && (g.status === "open" || g.status === "confirmed") && !past;
  // games hosted by a player: joiners send their share to the host's wallet
  const hosted = !!(g.hostAccount && g.hostWhatsapp && g.hostWallet);
  const isHost = g.creatorId === me.id;
  const running = (g.status === "open" || g.status === "confirmed") && !past;
  const wallet = WALLETS[g.hostWallet as Wallet] ?? g.hostWallet;
  const others = g.players.filter((p) => p.userId !== g.creatorId);
  const paidN = others.filter((p) => p.paymentStatus === "paid").length;

  return (
    <>
      <Link href="/games" className="font-semibold text-court underline">Back to games</Link>
      <div className="mt-3">
        <PageHeader
          title={`${g.sport.name} ${g.sport.format}`}
          sub={<><b className="text-ink">{fmtWhen(g.startsAt, now)}</b> at {g.venue.name}, {g.court.name}, {g.venue.area}{!g.isPeak && " · off-peak"}{g.creator.role === "PLAYER" && <> · hosted by <b className="text-ink">{isHost ? "you" : g.creator.name}</b></>}</>}
          right={<Status s={g.status} />}
        />
      </div>

      {hosted && !isHost && mePlayer?.paymentStatus === "pending" && running && (
        <section className="card mb-6 max-w-xl space-y-3 border-2 border-ink p-4">
          <h2 className="text-xl font-bold">Pay the host to keep your spot</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <dt className="text-muted">Amount</dt><dd className="num text-2xl">{rs(g.pricePerPlayer)}</dd>
            <dt className="text-muted">{wallet}</dt><dd className="num text-xl">{fmtMobile(g.hostAccount!)}</dd>
            <dt className="text-muted">Account name</dt><dd className="font-semibold">{g.creator.name}</dd>
          </dl>
          <p>Then send the screenshot on WhatsApp to <b className="num">{fmtMobile(g.hostWhatsapp!)}</b>. The host confirms your payment here, and can remove players who have not paid.</p>
          <a href={whatsappLink(g.hostWhatsapp!, `MatchPlay: I've sent ${rs(g.pricePerPlayer)} for ${g.sport.name} at ${g.venue.name}, ${fmtDate(g.startsAt)}. Screenshot attached. (${me.name})`)} target="_blank" rel="noopener noreferrer" className="btn btn-primary w-full">Send the screenshot on WhatsApp</a>
        </section>
      )}

      {hosted && isHost && running && (
        <section className="card mb-6 p-4">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-bold">Payments from your players</h2>
            <span className="text-muted"><b className="num text-ink">{rs(paidN * g.pricePerPlayer)}</b> received from {paidN} of {others.length}</span>
          </div>
          <p className="mb-3 text-sm text-muted">Players send {rs(g.pricePerPlayer)} to your {wallet} {fmtMobile(g.hostAccount!)} and WhatsApp the screenshot to {fmtMobile(g.hostWhatsapp!)}. Mark each one when the money is in your account. You pay the venue {rs(courtTotal)} for the court.</p>
          {others.length === 0 ? <p className="text-muted">Nobody has joined yet.</p> : (
            <ul className="divide-y divide-line">
              {others.map((p) => (
                <li key={p.userId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <div className="font-semibold">{p.name}</div>
                    <div className={`text-sm font-semibold ${p.paymentStatus === "paid" ? "text-turf" : "text-sand"}`}>{p.paymentStatus === "paid" ? "Paid" : p.paymentStatus === "pending" ? "Not received yet" : "Pays at the court"}</div>
                  </div>
                  <HostPlayerActions gameId={g.id} userId={p.userId} name={p.name} paid={p.paymentStatus !== "pending"} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <div className="grid items-start gap-8 lg:grid-cols-[1fr_22rem]">
        <section>
          <div className="card flex flex-wrap items-center gap-6 p-4">
            <Court filled={g.players.length} capacity={g.capacity} size="lg" />
            <div className="space-y-2">
              <div className="num text-3xl">{full ? "Game full" : `${left} ${left === 1 ? "spot" : "spots"} left`}</div>
              <div className="text-muted">Level {g.minRating.toFixed(1)} to {g.maxRating.toFixed(1)}</div>
              <div className="flex flex-wrap items-center gap-2">
                {g.players.length > 0 && <><span className="text-sm text-muted">Average</span><TierBadge rating={Math.round(g.avgRating * 10) / 10} bands={bands} /></>}
                {g.fits && <span className="tag bg-ball text-ink">Fits your level</span>}
                {!g.fits && !mePlayer && g.myRating && <span className="tag bg-sand-tint text-sand">Outside your level ({g.myRating.toFixed(1)})</span>}
              </div>
            </div>
          </div>

          <h2 className="mb-3 mt-6 text-2xl font-bold">Players ({g.players.length} of {g.capacity})</h2>
          {hasTeams ? (
            <>
              <p className="mb-3 text-muted">Teams were balanced automatically. Average gap: <b className="num text-ink">{Math.abs(teamAvg("A") - teamAvg("B")).toFixed(2)}</b></p>
              <div className="grid gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-2">
                {["A", "B"].map((t) => (
                  <div key={t} className="bg-surface p-4">
                    <div className="mb-3 flex items-baseline justify-between border-b-2 border-ink pb-1"><h3 className="text-xl font-bold">Team {t}</h3><span className="num">avg {teamAvg(t).toFixed(2)}</span></div>
                    <ul className="space-y-3">{g.players.filter((p) => p.team === t).map((p) => <li key={p.userId}><PlayerRow p={p} bands={bands} me={me.id} /></li>)}</ul>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <ul className="card divide-y divide-line">
              {g.players.map((p) => <li key={p.userId} className="p-3"><PlayerRow p={p} bands={bands} me={me.id} /></li>)}
              {Array.from({ length: left }).map((_, i) => <li key={i} className="p-3 text-muted">Open spot</li>)}
            </ul>
          )}
        </section>

        <aside className="space-y-3">
          <div className="card p-4">
            <div className="text-sm text-muted">{hosted ? (isHost ? "Each player sends you" : "Your share, sent to the host") : "Your share, paid at the court"}</div>
            <div className="num text-5xl">{rs(g.pricePerPlayer)}</div>
            <div className="text-sm text-muted">Court {rs(courtTotal)} split between {g.capacity} players.{hosted ? " The host pays the venue." : " Pay the venue when you arrive."}</div>
          </div>
          {canJoin && (
            <>
              {g.status === "confirmed" && <p className="rounded-md bg-sand-tint p-3 text-sm font-semibold text-sand">A player dropped out. The court is already booked; we just need a replacement.</p>}
              <JoinButton gameId={g.id} />
              <p className="text-sm text-muted">{hosted
                ? `After you join, send ${rs(g.pricePerPlayer)} to the host's ${wallet} and WhatsApp them the screenshot. The host can remove players who don't pay.`
                : "Nothing to pay now. The court books itself when every spot is taken, and you pay the venue at the court."}</p>
            </>
          )}

          {mePlayer && !past && (
            <>
              <div className="rounded-lg bg-turf-tint p-4">
                <div className="font-bold text-turf">{isHost ? "You're hosting this game." : !hosted || mePlayer.paymentStatus === "at_court" ? `You're in. Bring ${rs(g.pricePerPlayer)} to pay at the court.` : mePlayer.paymentStatus === "paid" ? "You're in. The host confirmed your payment." : "You're in. Waiting for the host to confirm your payment."}</div>
                <div>{g.status === "confirmed" ? "The court is booked. See you there." : `Waiting for ${left} more. The court books itself when every spot is taken.`}</div>
              </div>
              {isHost
                ? <p className="text-sm text-muted">As the host you can&apos;t leave your own game.</p>
                : <LeaveButton gameId={g.id} late={late} hours={hrs} paidHost={hosted && mePlayer.paymentStatus === "paid"} />}
            </>
          )}

          {mePlayer && past && (g.status === "confirmed" || g.status === "disputed") && (
            over
              ? <ScoreForm gameId={g.id} scoring={g.sport.scoring} mySide={mySide} mine={mine} theirs={theirs} disputed={g.status === "disputed"} />
              : <div className="card p-4 text-muted">Game in progress. Score entry opens one hour after the start time.</div>
          )}

          {g.status === "completed" && (
            <div className="card p-4">
              <div className="text-sm text-muted">Final score, confirmed by both sides</div>
              <div className="num text-5xl">{myFinal ? `${myFinal[0]} – ${myFinal[1]}` : `${r?.scoreA} – ${r?.scoreB}`}</div>
              {myFinal && <div className="font-bold">{myFinal[0] > myFinal[1] ? "You won" : myFinal[0] < myFinal[1] ? "You lost" : "Draw"}</div>}
              {rh && (
                <div className={`mt-3 rounded-md p-3 ${rh.newRating >= rh.oldRating ? "bg-turf-tint text-turf" : "bg-clay-tint text-clay"}`}>
                  <b>Rating {rh.oldRating.toFixed(2)} to {rh.newRating.toFixed(2)} ({rh.newRating >= rh.oldRating ? "+" : ""}{(rh.newRating - rh.oldRating).toFixed(2)})</b><br />
                  <Link href={`/leaderboard?sport=${g.sport.slug}`} className="underline">See the leaderboard</Link>
                </div>
              )}
            </div>
          )}

          {g.status === "cancelled" && <p className="rounded-lg bg-clay-tint p-4"><b className="text-clay">Game cancelled.</b> It did not fill in time, so the slot was released.</p>}
        </aside>
      </div>
    </>
  );
}

function PlayerRow({ p, bands, me }: { p: { userId: number; name: string; rating: number; provisional: boolean; reliability: number }; bands: { name: string; min: number; max: number }[]; me: number }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <div className="truncate font-semibold">{p.name}{p.userId === me && " (you)"}</div>
        <div className="text-sm text-muted">{p.reliability}% reliable</div>
      </div>
      <TierBadge rating={p.rating} bands={bands} provisional={p.provisional} />
    </div>
  );
}
