import { describe, it, expect } from "vitest";
import { sharePrice, cancellationOutcome, offPeakFee, noShowOutcome, plusIsActive, plusEndsAt } from "@/lib/payments";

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
  it("Plus: Rs 70 buys 3 days, Rs 700 buys 30, then it expires", () => {
    const now = new Date("2026-12-08T12:00:00Z");
    const day = (n: number) => new Date(now.getTime() + n * 864e5);
    expect(plusEndsAt(70, null, now)).toEqual(day(3));
    expect(plusEndsAt(700, null, now)).toEqual(day(30));
    expect(plusEndsAt(700, day(2), now)).toEqual(day(32)); // unused trial days carry over
    expect(plusIsActive({ plusActive: true, plusUntil: day(3) }, day(2))).toBe(true);
    expect(plusIsActive({ plusActive: true, plusUntil: day(3) }, day(4))).toBe(false);
  });
});
