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
