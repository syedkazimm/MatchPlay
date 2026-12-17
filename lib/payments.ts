import { A } from "./assumptions";

/** GamePlayer.paymentStatus for everyone who joined after pre-paying was dropped: they pay the venue at the court. */
export const AT_COURT = "at_court";
/** GamePlayer.paymentStatus of the player who created (hosts) the game: they collect the others' shares. */
export const HOST = "host";

/** Each player's share of the court price (rounded up to whole rupees), paid to the venue at the court. */
export const sharePrice = (courtPrice: number, totalPlayers: number) => Math.ceil(courtPrice / totalPlayers);

export const hoursUntil = (start: Date, now: Date) => (start.getTime() - now.getTime()) / 36e5;

/** Cancelling inside the cutoff is late and lowers the player's reliability score. */
export const isLateCancel = (start: Date, now: Date, cutoffHrs: number = A.lateCancelCutoffHours) => hoursUntil(start, now) < cutoffHrs;

/** Plus runs until its end date. No date means it never expires (seeded demo members). */
export const plusIsActive = (u: { plusActive: boolean; plusUntil: Date | null }, now: Date) =>
  u.plusActive && (!u.plusUntil || u.plusUntil.getTime() > now.getTime());

/** When Plus ends after paying `amount`: the 3-day price buys 3 days, anything else a month. Unused days carry over. */
export function plusEndsAt(amount: number, currentEnd: Date | null, now: Date) {
  const days = amount === A.plusTrialPrice ? A.plusTrialDays : A.plusDays;
  const from = currentEnd && currentEnd > now ? currentEnd : now;
  return new Date(from.getTime() + days * 864e5);
}

/** Plus state for a player: active (with an end date unless a seeded demo member), ended, or never had it. */
export function plusStatus(u: { plusActive: boolean; plusUntil: Date | null }, now: Date) {
  if (plusIsActive(u, now)) {
    const daysLeft = u.plusUntil ? (u.plusUntil.getTime() - now.getTime()) / 864e5 : null;
    return { state: "active" as const, until: u.plusUntil, daysLeft };
  }
  if (u.plusUntil) return { state: "ended" as const, until: u.plusUntil, daysLeft: null };
  return { state: "never" as const, until: null, daysLeft: null };
}

/** What a payment was for, in words. */
export function paymentFor(p: { gameId: number | null; amount: number }, role: string, game?: { sport: { name: string }; venue: { name: string } } | null) {
  if (p.gameId) return game ? `${game.sport.name} at ${game.venue.name}` : "Game share";
  if (role === "VENUE") return "Venue Pro";
  return p.amount === A.plusTrialPrice ? `MatchPlay Plus, ${A.plusTrialDays} days` : `MatchPlay Plus, ${A.plusDays} days`;
}

export const PAYMENT_STATUS: Record<string, string> = {
  pending: "Waiting for check",
  paid: "Paid",
  rejected: "Not received",
  withdrawn: "Withdrawn",
  refund_due: "Refund owed",
  refunded: "Refunded",
  forfeited: "Forfeited",
};
