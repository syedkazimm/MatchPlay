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
