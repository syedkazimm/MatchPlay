"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { leave, submitResultAction, opponentAction } from "@/app/actions";
import { rs } from "@/lib/format";

export function LeaveButton({ gameId, late, amount, hours, unverified }: { gameId: number; late: boolean; amount: number; hours: number; unverified: boolean }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  if (msg) return (
    <div role="status" className={`rounded-lg border p-4 ${msg.ok ? "border-turf bg-turf-tint text-turf" : "border-clay bg-clay-tint text-clay"}`}>
      <div className="font-bold">{msg.ok ? "Spot cancelled" : "Share forfeited"}</div>
      <div className="text-base">{msg.t}</div>
      <button className="btn btn-ghost btn-sm mt-3" onClick={() => router.push("/my-games")}>OK</button>
    </div>
  );
  if (!open) return <button className="btn btn-danger w-full" onClick={() => setOpen(true)}>Cancel my spot</button>;
  return (
    <div className={`space-y-3 rounded-lg border p-4 ${late ? "border-clay bg-clay-tint" : "border-line bg-surface"}`}>
      <div className="font-bold">{late ? `Late cancellation: ${rs(amount)} will be forfeited` : unverified ? "Give up your spot?" : "Cancel for a full refund?"}</div>
      <p className="text-base text-muted">
        {late
          ? `This game starts in ${Math.max(0, hours).toFixed(1)} hours, inside the 12-hour cutoff. Your share goes to the venue so the other players are protected, and your reliability score drops.`
          : unverified ? "Your spot reopens. If you already sent the money, we will check it and send it back." : `You're outside the 12-hour cutoff, so we send ${rs(amount)} back and your spot reopens for someone else.`}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button className="btn btn-ghost" onClick={() => setOpen(false)}>Keep my spot</button>
        <button className="btn btn-danger" disabled={pending} onClick={() => start(async () => {
          const o = await leave(gameId);
          setMsg(o === "refunded"
            ? { ok: true, t: unverified ? "The spot is open again. If you sent money, we will send it back." : `We will send ${rs(amount)} back to you. The spot is open again.` }
            : { ok: false, t: `${rs(amount)} went to the venue. The other players' money is protected.` });
        })}>{late ? "Cancel anyway" : "Yes, cancel"}</button>
      </div>
    </div>
  );
}

export function ScoreForm({ gameId, scoring, mySide, mine, theirs, disputed }: {
  gameId: number; scoring: string; mySide: string;
  mine: [number, number] | null; theirs: [number, number] | null; disputed: boolean; // [you, opponents]
}) {
  const unit = scoring === "sets" ? "Sets won" : "Goals";
  const [a, setA] = useState(0);
  const [b, setB] = useState(0);
  const [pending, start] = useTransition();
  const router = useRouter();
  const done = () => router.refresh();

  if (disputed) return (
    <div role="alert" className="rounded-lg border border-clay bg-clay-tint p-4">
      <div className="text-lg font-bold text-clay">Score disputed</div>
      <p className="text-base text-muted">The two sides entered different scores. Ratings are on hold and the game is flagged for review.</p>
      {mine && theirs && <p className="mt-2 text-base">You entered {mine[0]}–{mine[1]} · Opponents entered {theirs[0]}–{theirs[1]} (you – opponents)</p>}
    </div>
  );
  if (mine) return (
    <div className="space-y-3 card p-4">
      <div className="text-lg font-bold">Score submitted: You {mine[0]} – {mine[1]} Opponents</div>
      <p className="text-base text-muted">Waiting for the other side to confirm. Ratings update only once both sides agree.</p>
      <div className="rounded-md border border-dashed border-muted p-3">
        <div className="mb-2 text-sm text-muted">Demo only: answer as the other side</div>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn btn-primary btn-sm" disabled={pending} onClick={() => start(async () => { await opponentAction(gameId, true); done(); })}>They agree</button>
          <button className="btn btn-danger btn-sm" disabled={pending} onClick={() => start(async () => { await opponentAction(gameId, false); done(); })}>They disagree</button>
        </div>
      </div>
    </div>
  );
  const num = (v: number, set: (n: number) => void, label: string) => (
    <div key={label} className="flex-1 text-center">
      <div className="mb-1 text-sm font-bold text-muted">{label}</div>
      <div className="flex items-center justify-center gap-2">
        <button className="btn btn-ghost !min-h-12 !w-12 !p-0 text-2xl" aria-label={`${label} minus`} onClick={() => set(Math.max(0, v - 1))}>−</button>
        <div className="w-12 num text-4xl" aria-live="polite">{v}</div>
        <button className="btn btn-ghost !min-h-12 !w-12 !p-0 text-2xl" aria-label={`${label} plus`} onClick={() => set(v + 1)}>+</button>
      </div>
    </div>
  );
  return (
    <div className="space-y-4 rounded-lg border-2 border-ink bg-surface p-4">
      <div className="text-lg font-bold">Final score, {unit.toLowerCase()}</div>
      <div className="flex gap-2">{num(a, setA, "Your team")}{num(b, setB, "Opponents")}</div>
      <p className="text-sm text-muted">You are on Team {mySide}. Enter the score from your side.</p>
      <button className="btn btn-primary w-full" disabled={pending} onClick={() => start(async () => { await submitResultAction(gameId, a, b); done(); })}>Submit score</button>
    </div>
  );
}
