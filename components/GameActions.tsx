"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { join, leave, submitResultAction, hostMarkPaidAction, hostRemoveAction } from "@/app/actions";

export function JoinButton({ gameId }: { gameId: number }) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <>
      <button className="btn btn-primary w-full" disabled={pending} onClick={() => start(async () => {
        setError("");
        try { await join(gameId); router.refresh(); } catch (e) { setError(e instanceof Error ? e.message : "Could not join this game"); }
      })}>{pending ? "Joining…" : "Join game"}</button>
      {error && <p role="alert" className="rounded-md bg-clay-tint p-3 text-sm font-semibold text-clay">{error}</p>}
    </>
  );
}

/** Host's buttons for one player: confirm their payment arrived, or remove them (asks first). */
export function HostPlayerActions({ gameId, userId, name, paid }: { gameId: number; userId: number; name: string; paid: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<void>) => start(async () => {
    setError("");
    try { await fn(); setConfirming(false); } catch (e) { setError(e instanceof Error ? e.message : "That did not work"); }
  });
  if (confirming) return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold">Remove {name}?</span>
      <button className="btn btn-danger btn-sm" disabled={pending} onClick={() => run(() => hostRemoveAction(gameId, userId))}>Yes, remove</button>
      <button className="btn btn-ghost btn-sm" disabled={pending} onClick={() => setConfirming(false)}>Keep</button>
      {error && <span role="alert" className="text-sm text-clay">{error}</span>}
    </div>
  );
  return (
    <div className="flex flex-wrap items-center gap-2">
      {!paid && <button className="btn btn-primary btn-sm" disabled={pending} onClick={() => run(() => hostMarkPaidAction(gameId, userId))}>Payment received</button>}
      <button className="btn btn-ghost btn-sm" disabled={pending} onClick={() => setConfirming(true)}>Remove</button>
      {error && <span role="alert" className="text-sm text-clay">{error}</span>}
    </div>
  );
}

export function LeaveButton({ gameId, late, hours, paidHost }: { gameId: number; late: boolean; hours: number; paidHost?: boolean }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  if (msg) return (
    <div role="status" className={`rounded-lg border p-4 ${msg.ok ? "border-turf bg-turf-tint text-turf" : "border-clay bg-clay-tint text-clay"}`}>
      <div className="font-bold">{msg.ok ? "Spot cancelled" : "Late cancellation"}</div>
      <div className="text-base">{msg.t}</div>
      <button className="btn btn-ghost btn-sm mt-3" onClick={() => router.push("/my-games")}>OK</button>
    </div>
  );
  if (!open) return <button className="btn btn-danger w-full" onClick={() => setOpen(true)}>Cancel my spot</button>;
  return (
    <div className={`space-y-3 rounded-lg border p-4 ${late ? "border-clay bg-clay-tint" : "border-line bg-surface"}`}>
      <div className="font-bold">{late ? "Late cancellation: your reliability score drops" : "Give up your spot?"}</div>
      <p className="text-base text-muted">
        {late
          ? `This game starts in ${Math.max(0, hours).toFixed(1)} hours, inside the 12-hour cutoff. The other players were counting on you, so this counts against your reliability score.`
          : "You're outside the 12-hour cutoff, so your spot reopens for someone else and your reliability score is not affected."}
        {paidHost && " You already paid the host: ask them directly for your money back. MatchPlay does not hold it."}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button className="btn btn-ghost" onClick={() => setOpen(false)}>Keep my spot</button>
        <button className="btn btn-danger" disabled={pending} onClick={() => start(async () => {
          const o = await leave(gameId);
          setMsg(o === "early"
            ? { ok: true, t: "The spot is open again for someone else." }
            : { ok: false, t: "The spot is open again. This late cancellation lowers your reliability score." });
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
