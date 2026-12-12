import { db } from "./db";
import { A } from "./assumptions";
import { balanceTeams } from "./balance";
import { cancellationOutcome, offPeakFee, plusEndsAt, sharePrice } from "./payments";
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

/**
 * Hold a spot while the player transfers their share by hand. It stays "pending" until an admin
 * has seen the proof (see approvePayment). Returns the payment id, used as the reference.
 */
export async function reserveSpot(gameId: number, userId: number, now: Date) {
  // Serializable so two people taking the last spot at once cannot both get it.
  for (let attempt = 0; ; attempt++) {
    try {
      return await db.$transaction(
        async (tx) => {
          const game = await tx.game.findUniqueOrThrow({ where: { id: gameId }, include: { players: true } });
          if (game.status !== "open" && game.status !== "confirmed") throw new Error("This game is no longer open");
          if (game.status === "open" && game.startsAt.getTime() < now.getTime() + A.fillCutoffHours * 36e5) throw new Error("Joining has closed for this game");
          if (game.players.some((p) => p.userId === userId)) throw new Error("You already joined this game");
          if (game.players.length >= game.capacity) throw new Error("This game is full");
          const payment = await tx.payment.create({ data: { gameId, userId, amount: game.pricePerPlayer, method: "JAZZCASH", status: "pending" } });
          await tx.gamePlayer.create({ data: { gameId, userId, paymentStatus: "pending" } });
          await tx.user.update({ where: { id: userId }, data: { relJoined: { increment: 1 } } });
          return payment.id;
        },
        { isolationLevel: "Serializable" },
      );
    } catch (e) {
      const code = (e as { code?: string }).code;
      if ((code === "P2034" || code === "P2002") && attempt < 3) continue; // write conflict: retry, the re-check reports "full"
      throw e;
    }
  }
}

/** Admin saw the money arrive. Games: seat is paid (and may auto-book). Subscriptions: switch them on. */
export async function approvePayment(paymentId: number, now = new Date()) {
  const claimed = await db.payment.updateMany({ where: { id: paymentId, status: "pending" }, data: { status: "paid", decidedAt: new Date() } });
  if (claimed.count !== 1) return; // already handled
  const p = await db.payment.findUniqueOrThrow({ where: { id: paymentId }, include: { user: true } });
  if (p.gameId) {
    await db.gamePlayer.updateMany({ where: { gameId: p.gameId, userId: p.userId }, data: { paymentStatus: "paid" } });
    await confirmIfFull(p.gameId);
  } else if (p.user.role === "VENUE") {
    for (const v of await db.venue.findMany({ where: { ownerId: p.userId, proActive: false } })) {
      await db.venue.update({ where: { id: v.id }, data: { proActive: true } });
      await db.fee.create({ data: { venueId: v.id, amount: p.amount, type: "PRO" } });
    }
  } else {
    const until = plusEndsAt(p.amount, p.user.plusUntil, now);
    await db.user.update({ where: { id: p.userId }, data: { plusActive: true, plusUntil: until } });
    await db.payment.update({ where: { id: paymentId }, data: { coversUntil: until } });
    await db.fee.create({ data: { amount: p.amount, type: "PLUS" } });
  }
}

/** No money arrived: close the payment and free the spot. Works for pending payments and refunds owed. */
export async function rejectPayment(paymentId: number) {
  const p = await db.payment.findUniqueOrThrow({ where: { id: paymentId } });
  const claimed = await db.payment.updateMany({ where: { id: paymentId, status: { in: ["pending", "refund_due"] } }, data: { status: "rejected", decidedAt: new Date() } });
  if (claimed.count !== 1 || p.status !== "pending" || !p.gameId) return;
  const removed = await db.gamePlayer.deleteMany({ where: { gameId: p.gameId, userId: p.userId, paymentStatus: "pending" } });
  if (removed.count) await db.user.update({ where: { id: p.userId }, data: { relJoined: { decrement: 1 } } });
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

/**
 * Leave a game. Early = refund owed (sent by hand) & spot reopens. Late = share forfeited to the venue.
 * A share that was never verified cannot be forfeited: the admin checks it and refunds if it arrived.
 */
export async function leaveGame(gameId: number, userId: number, now: Date) {
  const game = await db.game.findUniqueOrThrow({ where: { id: gameId } });
  const gp = await db.gamePlayer.findUnique({ where: { gameId_userId: { gameId, userId } } });
  if (!gp) throw new Error("You are not in this game");
  const outcome = gp.paymentStatus === "pending" ? "refunded" : cancellationOutcome(game.startsAt, now);
  await db.payment.updateMany({ where: { gameId, userId, status: { in: ["paid", "pending"] } }, data: { status: outcome === "refunded" ? "refund_due" : "forfeited" } });
  await db.gamePlayer.delete({ where: { id: gp.id } });
  // reopen: clear teams until the game fills again
  await db.gamePlayer.updateMany({ where: { gameId }, data: { team: null } });
  if (outcome === "refunded") {
    await db.user.update({ where: { id: userId }, data: { relJoined: { decrement: 1 } } });
  }
  return outcome;
}

/** Cancel an unfilled game: everyone is owed a refund, release the slot. */
export async function cancelGame(gameId: number) {
  // only one caller gets to cancel, so counts are adjusted once
  const claimed = await db.game.updateMany({ where: { id: gameId, status: "open" }, data: { status: "cancelled" } });
  if (claimed.count !== 1) return;
  const game = await db.game.findUniqueOrThrow({ where: { id: gameId }, include: { players: true } });
  await db.payment.updateMany({ where: { gameId, status: { in: ["paid", "pending"] } }, data: { status: "refund_due" } });
  for (const p of game.players) await db.user.update({ where: { id: p.userId }, data: { relJoined: { decrement: 1 } } });
  await db.gamePlayer.deleteMany({ where: { gameId } });
  await db.slot.update({ where: { id: game.slotId }, data: { status: "free" } });
}

/**
 * Cancel games that are still not full inside the fill cutoff. A game whose spots are all taken but
 * not yet verified is left alone until its start time. Safe to run repeatedly.
 */
export async function sweepUnfilled(now: Date) {
  const open = await db.game.findMany({ where: { status: "open", startsAt: { lt: new Date(now.getTime() + A.fillCutoffHours * 36e5) } }, include: { players: true } });
  const stale = open.filter((g) => g.players.length < g.capacity || g.startsAt.getTime() <= now.getTime());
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
