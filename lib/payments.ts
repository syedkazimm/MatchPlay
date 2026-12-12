import { A } from "./assumptions";

export type PayStatus = "pending" | "paid" | "forfeited" | "refunded";

/** Each player's share of the court price (rounded up to whole rupees). */
export const sharePrice = (courtPrice: number, totalPlayers: number) => Math.ceil(courtPrice / totalPlayers);

export const hoursUntil = (start: Date, now: Date) => (start.getTime() - now.getTime()) / 36e5;

/** Cancelling inside the cutoff forfeits the share; earlier gets a full refund. */
export function cancellationOutcome(start: Date, now: Date, cutoffHrs: number = A.lateCancelCutoffHours): "refunded" | "forfeited" {
  return hoursUntil(start, now) >= cutoffHrs ? "refunded" : "forfeited";
}

/** A no-show always forfeits. */
export const noShowOutcome = (): PayStatus => "forfeited";

/** MatchPlay's 10% fee applies only to off-peak bookings it brings to a venue. */
export function offPeakFee(amountPaid: number, isPeak: boolean): number {
  return isPeak ? 0 : Math.round(amountPaid * A.offPeakFee);
}

export const isCardValidPin = (pin: string) => /^\d{4}$/.test(pin);

/** Plus runs until its end date. No date means it never expires (seeded demo members). */
export const plusIsActive = (u: { plusActive: boolean; plusUntil: Date | null }, now: Date) =>
  u.plusActive && (!u.plusUntil || u.plusUntil.getTime() > now.getTime());

/** When Plus ends after paying `amount`: the trial price buys the trial, anything else a month. Unused days carry over. */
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
  return p.amount === A.plusTrialPrice ? `MatchPlay Plus, ${A.plusTrialDays}-day trial` : `MatchPlay Plus, ${A.plusDays} days`;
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
