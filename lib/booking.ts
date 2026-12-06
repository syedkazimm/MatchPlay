import { db } from "./db";
import { A } from "./assumptions";
import { balanceTeams } from "./balance";
import { cancellationOutcome, offPeakFee, sharePrice } from "./payments";
import { updateRatings } from "./rating";
import { karachiHour } from "./format";

export const isPeakHour = (d: Date) => karachiHour(d) >= 18;

export async function ensureSlot(courtId: number, startsAt: Date) {
  const found = await db.slot.findFirst({ where: { courtId, startsAt } });
  if (found) return found;
  return db.slot.create({
    data: { courtId, startsAt, endsAt: new Date(startsAt.getTime() + 36e5), isPeak: isPeakHour(startsAt), status: "free" },
  });
}

export async function createGame(o: {
  courtId: number;
  startsAt: Date;
  creatorId: number;
  minRating: number;
  maxRating: number;
  capacity: number;
}) {
  const court = await db.court.findUniqueOrThrow({ where: { id: o.courtId }, include: { venue: true } });
  if (!court.venue.approved) throw new Error("This venue has not been approved yet");
  const slot = await ensureSlot(o.courtId, o.startsAt);
  if (slot.status !== "free") throw new Error("That slot is already taken");
  await db.slot.update({ where: { id: slot.id }, data: { status: "held" } });
  return db.game.create({
    data: {
      sportId: court.sportId,
      venueId: court.venueId,
      courtId: court.id,
      slotId: slot.id,
      creatorId: o.creatorId,
      startsAt: o.startsAt,
      minRating: o.minRating,
      maxRating: o.maxRating,
      capacity: o.capacity,
      pricePerPlayer: sharePrice(court.pricePerHour, o.capacity),
      status: "open",
    },
  });
}

/** Take a player's prepayment and seat them. Auto-books the court when the last spot is paid. */
export async function joinAndPay(gameId: number, userId: number, method: "JAZZCASH" | "EASYPAISA") {
  // Serializable so two people paying for the last spot at once cannot both get it.
  for (let attempt = 0; ; attempt++) {
    try {
      await db.$transaction(
        async (tx) => {
          const game = await tx.game.findUniqueOrThrow({ where: { id: gameId }, include: { players: true } });
          if (game.status !== "open" && game.status !== "confirmed") throw new Error("This game is no longer open");
          if (game.players.some((p) => p.userId === userId)) throw new Error("You already joined this game");
          if (game.players.length >= game.capacity) throw new Error("This game is full");
          await tx.payment.create({ data: { gameId, userId, amount: game.pricePerPlayer, method, status: "paid" } });
          await tx.gamePlayer.create({ data: { gameId, userId, paymentStatus: "paid" } });
          await tx.user.update({ where: { id: userId }, data: { relJoined: { increment: 1 } } });
        },
        { isolationLevel: "Serializable" },
      );
      break;
    } catch (e) {
      const code = (e as { code?: string }).code;
      if ((code === "P2034" || code === "P2002") && attempt < 3) continue; // write conflict: retry, the re-check reports "full"
      throw e;
    }
  }
  return confirmIfFull(gameId);
}

export async function confirmIfFull(gameId: number) {
  const game = await db.game.findUniqueOrThrow({
    where: { id: gameId },
    include: { players: true, slot: true, sport: true },
  });
  const paid = game.players.filter((p) => p.paymentStatus === "paid");
  if (paid.length < game.capacity) return game;
  // fair teams for any team game (2v2, 5v5…)
  const ps = await db.playerSport.findMany({ where: { sportId: game.sportId, userId: { in: paid.map((p) => p.userId) } } });
  const rating = new Map(ps.map((p) => [p.userId, p.rating]));
  const teams = balanceTeams(paid.map((p) => ({ id: p.userId, rating: rating.get(p.userId) ?? 2.5 })));
  for (const p of teams.teamA) await db.gamePlayer.updateMany({ where: { gameId, userId: p.id }, data: { team: "A" } });
  for (const p of teams.teamB) await db.gamePlayer.updateMany({ where: { gameId, userId: p.id }, data: { team: "B" } });
  // only one caller may flip open -> confirmed, so the booking and fee are created exactly once
  const flipped = game.status === "open" ? await db.game.updateMany({ where: { id: gameId, status: "open" }, data: { status: "confirmed" } }) : { count: 0 };
  if (flipped.count === 1) {
    // auto-book: slot booked, booking record, MatchPlay fee on off-peak
    await db.slot.update({ where: { id: game.slotId }, data: { status: "booked" } });
    const total = game.pricePerPlayer * game.capacity;
    await db.booking.create({ data: { slotId: game.slotId, gameId, source: "MATCHPLAY", amount: total } });
    const fee = offPeakFee(total, game.slot.isPeak);
    if (fee > 0) await db.fee.create({ data: { venueId: game.venueId, gameId, amount: fee, type: "OFFPEAK_10" } });
  }
  return db.game.findUniqueOrThrow({ where: { id: gameId }, include: { players: true, slot: true, sport: true } });
}

/** Leave a game. Early = full refund & spot reopens. Late = share forfeited to the venue. */
export async function leaveGame(gameId: number, userId: number, now: Date) {
  const game = await db.game.findUniqueOrThrow({ where: { id: gameId } });
  const gp = await db.gamePlayer.findUnique({ where: { gameId_userId: { gameId, userId } } });
  if (!gp) throw new Error("You are not in this game");
  const outcome = cancellationOutcome(game.startsAt, now);
  await db.payment.updateMany({ where: { gameId, userId, status: "paid" }, data: { status: outcome } });
  await db.gamePlayer.delete({ where: { id: gp.id } });
  // reopen: clear teams until the game fills again
  await db.gamePlayer.updateMany({ where: { gameId }, data: { team: null } });
  if (outcome === "refunded") {
    await db.user.update({ where: { id: userId }, data: { relJoined: { decrement: 1 } } });
  }
  return outcome;
}

/** Cancel an unfilled game: refund everyone, release the slot. */
export async function cancelGame(gameId: number) {
  const game = await db.game.findUniqueOrThrow({ where: { id: gameId }, include: { players: true } });
  await db.payment.updateMany({ where: { gameId, status: "paid" }, data: { status: "refunded" } });
  for (const p of game.players) await db.user.update({ where: { id: p.userId }, data: { relJoined: { decrement: 1 } } });
  await db.gamePlayer.deleteMany({ where: { gameId } });
  await db.slot.update({ where: { id: game.slotId }, data: { status: "free" } });
  await db.game.update({ where: { id: gameId }, data: { status: "cancelled" } });
}

/** Cancel and refund games that are still not full inside the fill cutoff. Safe to run repeatedly. */
export async function sweepUnfilled(now: Date) {
  const stale = await db.game.findMany({ where: { status: "open", startsAt: { lt: new Date(now.getTime() + A.fillCutoffHours * 36e5) } } });
  for (const g of stale) await cancelGame(g.id);
  return stale.length;
}

/** Demo only: move the demo clock forward and run the time-based rules. */
export async function advanceTime(hours: number) {
  await db.demoState.update({ where: { id: 1 }, data: { offsetHrs: { increment: hours } } });
  const s = await db.demoState.findUniqueOrThrow({ where: { id: 1 } });
  return sweepUnfilled(new Date(s.baseTime.getTime() + s.offsetHrs * 36e5));
}

export const canSubmitResult = (startsAt: Date, now: Date) => now.getTime() >= startsAt.getTime() + 36e5;

/** One side submits the score. Returns the resulting state. */
export async function submitScore(gameId: number, userId: number, myScore: number, oppScore: number) {
  const gp = await db.gamePlayer.findUniqueOrThrow({ where: { gameId_userId: { gameId, userId } } });
  const side = gp.team ?? "A";
  // stored as Team A score / Team B score
  const [scoreA, scoreB] = side === "A" ? [myScore, oppScore] : [oppScore, myScore];
  const data = side === "A" ? { scoreAForA: scoreA, scoreBForA: scoreB } : { scoreAForB: scoreA, scoreBForB: scoreB };
  await db.result.upsert({ where: { gameId }, create: { gameId, ...data }, update: data });
  return resolveResult(gameId);
}

/** Demo helper: the other side responds (agree with the same score, or enter a different one). */
export async function opponentRespond(gameId: number, userId: number, agree: boolean) {
  const gp = await db.gamePlayer.findUniqueOrThrow({ where: { gameId_userId: { gameId, userId } } });
  const r = await db.result.findUniqueOrThrow({ where: { gameId } });
  const mySide = gp.team ?? "A";
  const [a, b] = mySide === "A" ? [r.scoreAForA!, r.scoreBForA!] : [r.scoreAForB!, r.scoreBForB!];
  const other = mySide === "A" ? "B" : "A";
  const [oa, ob] = agree ? [a, b] : [b, a];
  const data = other === "A" ? { scoreAForA: oa, scoreBForA: ob } : { scoreAForB: oa, scoreBForB: ob };
  await db.result.update({ where: { gameId }, data });
  return resolveResult(gameId);
}

export async function resolveResult(gameId: number): Promise<"waiting" | "confirmed" | "disputed"> {
  const r = await db.result.findUniqueOrThrow({ where: { gameId } });
  if (r.scoreAForA == null || r.scoreAForB == null) return "waiting";
  if (r.scoreAForA !== r.scoreAForB || r.scoreBForA !== r.scoreBForB) {
    await db.result.update({ where: { gameId }, data: { disputed: true } });
    await db.game.update({ where: { id: gameId }, data: { status: "disputed" } });
    return "disputed";
  }
  await db.result.update({ where: { gameId }, data: { confirmed: true, disputed: false, scoreA: r.scoreAForA, scoreB: r.scoreBForA } });
  await applyRatings(gameId, r.scoreAForA!, r.scoreBForA!);
  return "confirmed";
}

async function applyRatings(gameId: number, scoreA: number, scoreB: number) {
  const game = await db.game.findUniqueOrThrow({ where: { id: gameId }, include: { players: true } });
  const ps = await db.playerSport.findMany({ where: { sportId: game.sportId, userId: { in: game.players.map((p) => p.userId) } } });
  const byUser = new Map(ps.map((p) => [p.userId, p]));
  const mk = (team: string) =>
    game.players.filter((p) => p.team === team).map((p) => ({
      id: p.userId,
      rating: byUser.get(p.userId)?.rating ?? 2.5,
      gamesPlayed: byUser.get(p.userId)?.gamesPlayed ?? 0,
    }));
  const next = updateRatings(mk("A"), mk("B"), scoreA, scoreB);
  for (const p of game.players) {
    const cur = byUser.get(p.userId);
    const nr = next.get(p.userId);
    if (!cur || nr == null) continue;
    const played = cur.gamesPlayed + 1;
    await db.playerSport.update({ where: { id: cur.id }, data: { rating: nr, gamesPlayed: played, provisional: played < A.provisionalGames } });
    await db.ratingHistory.create({ data: { userId: p.userId, sportId: game.sportId, gameId, oldRating: cur.rating, newRating: nr } });
    await db.gamePlayer.update({ where: { id: p.id }, data: { attended: true } });
    await db.user.update({ where: { id: p.userId }, data: { relAttended: { increment: 1 } } });
  }
  await db.game.update({ where: { id: gameId }, data: { status: "completed" } });
}

export const reliabilityPct = (u: { relJoined: number; relAttended: number }) =>
  u.relJoined ? Math.round((u.relAttended / u.relJoined) * 100) : 100;
