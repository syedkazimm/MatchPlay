import { describe, it, expect } from "vitest";
import { sharePrice, cancellationOutcome, offPeakFee, noShowOutcome } from "@/lib/payments";

const start = new Date("2026-11-27T20:00:00+05:00");
const hrsBefore = (h: number) => new Date(start.getTime() - h * 36e5);

describe("payments", () => {
  it("splits the court price evenly", () => {
    expect(sharePrice(7000, 4)).toBe(1750);
    expect(sharePrice(10000, 10)).toBe(1000);
    expect(sharePrice(5000, 6)).toBe(834); // rounds up so the venue is never short
  });
  it("early cancel refunds, late cancel forfeits", () => {
    expect(cancellationOutcome(start, hrsBefore(24))).toBe("refunded");
    expect(cancellationOutcome(start, hrsBefore(12))).toBe("refunded");
    expect(cancellationOutcome(start, hrsBefore(11.9))).toBe("forfeited");
    expect(cancellationOutcome(start, hrsBefore(1))).toBe("forfeited");
  });
  it("no-show forfeits", () => expect(noShowOutcome()).toBe("forfeited"));
  it("10% fee only on off-peak", () => {
    expect(offPeakFee(7000, false)).toBe(700);
    expect(offPeakFee(7000, true)).toBe(0);
  });
});
