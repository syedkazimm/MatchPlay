import { db } from "./db";
import { A } from "./assumptions";
import { balanceTeams } from "./balance";
import { AT_COURT, HOST, isLateCancel, plusEndsAt, sharePrice } from "./payments";
import { updateRatings } from "./rating";
import { karachiHour } from "./format";

/** Peak runs from 6 PM until the courts close at 2 AM. */
export const isPeakHour = (d: Date) => { const h = karachiHour(d); return h >= 18 || h < 2; };

export async function ensureSlot(courtId: number, startsAt: Date) {
  const found = await db.slot.findFirst({ where: { courtId, startsAt } });
  if (found) return found;
  return db.slot.create({
    data: { courtId, startsAt, endsAt: new Date(startsAt.getTime() + 36e5), isPeak: isPeakHour(startsAt), status: "free" },
  });
}

/**
 * A player hosts a game on a free or venue-posted slot. The host is in the game from the start and
 * collects everyone else's share in their own wallet (hostWallet / hostAccount, screenshot to hostWhatsapp).
 */
export async function createGame(o: {
  courtId: number;
  startsAt: Date;
  creatorId: number;
  minRating: number;
  maxRating: number;
  capacity: number;
  host: { wallet: string; account: string; whatsapp: string };
}) {
  const court = await db.court.findUniqueOrThrow({ where: { id: o.courtId }, include: { venue: true } });
  if (!court.venue.approved) throw new Error("This venue has not been approved yet");
  const slot = await ensureSlot(o.courtId, o.startsAt);
  // only one host gets a slot: claim it before creating the game
  const claimed = await db.slot.updateMany({ where: { id: slot.id, status: { in: ["free", "posted"] } }, data: { status: "held" } });
  if (claimed.count !== 1) throw new Error("That slot is already taken");
  const game = await db.game.create({
    data: {
      sportId: court.sportId,
      venueId: court.venueId,
      courtId: court.id,
      slotId: slot.id,
      creatorId: o.creatorId,
      hostWallet: o.host.wallet,
      hostAccount: o.host.account,
      hostWhatsapp: o.host.whatsapp,
      startsAt: o.startsAt,
      minRating: o.minRating,
      maxRating: o.maxRating,
      capacity: o.capacity,
      pricePerPlayer: sharePrice(court.pricePerHour, o.capacity),
      status: "open",
    },
  });
  await db.gamePlayer.create({ data: { gameId: game.id, userId: o.creatorId, paymentStatus: HOST } });
  await db.user.update({ where: { id: o.creatorId }, data: { relJoined: { increment: 1 } } });
  return game;
}

/** A venue offers an empty slot for a player to host. No game exists until a player creates one on it. */
export async function postSlot(slotId: number, posted: boolean) {
  await db.slot.updateMany({ where: { id: slotId, status: posted ? "free" : "posted" }, data: { status: posted ? "posted" : "free" } });
}

/**
 * Join a game. The spot is the player's straight away; they then send their share to the host and
 * WhatsApp the screenshot, and the host marks it paid (or removes them). When the last spot is taken
 * the court books itself (see confirmIfFull).
 */
export async function joinGame(gameId: number, userId: number, now: Date) {
  // Serializable so two people taking the last spot at once cannot both get it.
  for (let attempt = 0; ; attempt++) {
    try {
      await db.$transaction(
        async (tx) => {
          const game = await tx.game.findUniqueOrThrow({ where: { id: gameId }, include: { players: true } });
          if (game.status !== "open" && game.status !== "confirmed") throw new Error("This game is no longer open");
          if (game.status === "open" && game.startsAt.getTime() < now.getTime() + A.fillCutoffHours * 36e5) throw new Error("Joining has closed for this game");
          if (game.players.some((p) => p.userId === userId)) throw new Error("You already joined this game");
          if (game.players.length >= game.capacity) throw new Error("This game is full");
          await tx.gamePlayer.create({ data: { gameId, userId, paymentStatus: game.hostAccount ? "pending" : AT_COURT } });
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

/** Admin saw the money arrive: switch the subscription on. (Game payments are only left over from before players paid at the court.) */
export async function approvePayment(paymentId: number, now = new Date()) {
  const claimed = await db.payment.updateMany({ where: { id: paymentId, status: "pending" }, data: { status: "paid", decidedAt: new Date() } });
  if (claimed.count !== 1) return; // already handled
  const p = await db.payment.findUniqueOrThrow({ where: { id: paymentId }, include: { user: true } });
  if (p.gameId) return;
  if (p.user.role === "VENUE") {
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

/** No money arrived: close the payment. Works for pending payments and refunds owed. */
export async function rejectPayment(paymentId: number) {
  await db.payment.updateMany({ where: { id: paymentId, status: { in: ["pending", "refund_due"] } }, data: { status: "rejected", decidedAt: new Date() } });
}

export async function confirmIfFull(gameId: number) {
  const game = await db.game.findUniqueOrThrow({
    where: { id: gameId },
    include: { players: true, slot: true, sport: true },
  });
  const paid = game.players;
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
    // auto-book: the slot is booked; the amount is the court price the players pay the venue at the court
    await db.slot.update({ where: { id: game.slotId }, data: { status: "booked" } });
    await db.booking.create({ data: { slotId: game.slotId, gameId, source: "MATCHPLAY", amount: game.pricePerPlayer * game.capacity } });
  }
  return db.game.findUniqueOrThrow({ where: { id: gameId }, include: { players: true, slot: true, sport: true } });
}

/**
 * Leave a game. No money is involved (players pay at the court). Early: the spot reopens and the join
 * is not counted. Late (inside the cutoff): the join still counts, so reliability drops.
 */
export async function leaveGame(gameId: number, userId: number, now: Date): Promise<"early" | "late"> {
  const game = await db.game.findUniqueOrThrow({ where: { id: gameId } });
  const gp = await db.gamePlayer.findUnique({ where: { gameId_userId: { gameId, userId } } });
  if (!gp) throw new Error("You are not in this game");
  if (gp.paymentStatus === HOST) throw new Error("The host cannot leave their own game");
  const outcome = isLateCancel(game.startsAt, now) ? "late" : "early";
  await db.gamePlayer.delete({ where: { id: gp.id } });
  // reopen: clear teams until the game fills again
  await db.gamePlayer.updateMany({ where: { gameId }, data: { team: null } });
  if (outcome === "early") await db.user.update({ where: { id: userId }, data: { relJoined: { decrement: 1 } } });
  return outcome;
}

/** The host confirms a player's share arrived in their wallet. */
export async function hostMarkPaid(gameId: number, hostId: number, userId: number) {
  await assertHost(gameId, hostId);
  await db.gamePlayer.updateMany({ where: { gameId, userId, paymentStatus: "pending" }, data: { paymentStatus: "paid" } });
}

/** The host removes a player (for example one who never paid). The spot reopens; the player's reliability is not affected. */
export async function hostRemovePlayer(gameId: number, hostId: number, userId: number, now: Date) {
  const game = await assertHost(gameId, hostId);
  if (game.startsAt.getTime() <= now.getTime()) throw new Error("This game has already started");
  const removed = await db.gamePlayer.deleteMany({ where: { gameId, userId, paymentStatus: { not: HOST } } });
  if (!removed.count) return;
  await db.gamePlayer.updateMany({ where: { gameId }, data: { team: null } });
  await db.user.update({ where: { id: userId }, data: { relJoined: { decrement: 1 } } });
}

async function assertHost(gameId: number, hostId: number) {
  const game = await db.game.findUniqueOrThrow({ where: { id: gameId } });
  if (game.creatorId !== hostId) throw new Error("Only the host can do that");
  if (game.status !== "open" && game.status !== "confirmed") throw new Error("This game is no longer running");
  return game;
}

/** Cancel an unfilled game and release the slot. */
export async function cancelGame(gameId: number) {
  // only one caller gets to cancel, so counts are adjusted once
  const claimed = await db.game.updateMany({ where: { id: gameId, status: "open" }, data: { status: "cancelled" } });
  if (claimed.count !== 1) return;
  const game = await db.game.findUniqueOrThrow({ where: { id: gameId }, include: { players: true } });
  for (const p of game.players) await db.user.update({ where: { id: p.userId }, data: { relJoined: { decrement: 1 } } });
  await db.gamePlayer.deleteMany({ where: { gameId } });
  await db.slot.update({ where: { id: game.slotId }, data: { status: "free" } });
}

/** Cancel games that are still not full inside the fill cutoff. Safe to run repeatedly. */
export async function sweepUnfilled(now: Date) {
  const open = await db.game.findMany({ where: { status: "open", startsAt: { lt: new Date(now.getTime() + A.fillCutoffHours * 36e5) } }, include: { players: true } });
  const stale = open.filter((g) => g.players.length < g.capacity);
  for (const g of stale) await cancelGame(g.id);
  // full games left open from the old pay-first flow: book them now
  for (const g of open.filter((x) => x.players.length >= x.capacity)) await confirmIfFull(g.id);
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
