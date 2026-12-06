import { describe, it, expect } from "vitest";
import { expectedScore, updateRatings, tierFor, clampRating, ratingFromAssessment, fitsLevel } from "@/lib/rating";

describe("rating", () => {
  it("expected score is 0.5 for equals and higher for the stronger side", () => {
    expect(expectedScore(3, 3)).toBeCloseTo(0.5);
    expect(expectedScore(4, 3)).toBeGreaterThan(0.5);
    expect(expectedScore(3, 4)).toBeLessThan(0.5);
    expect(expectedScore(4, 3) + expectedScore(3, 4)).toBeCloseTo(1);
  });
  it("winner goes up, loser goes down, equal teams symmetric", () => {
    const a = [{ id: 1, rating: 3, gamesPlayed: 10 }];
    const b = [{ id: 2, rating: 3, gamesPlayed: 10 }];
    const r = updateRatings(a, b, 6, 3);
    expect(r.get(1)!).toBeCloseTo(3.04);
    expect(r.get(2)!).toBeCloseTo(2.96);
  });
  it("upset moves ratings more than expected win", () => {
    const hi = [{ id: 1, rating: 4, gamesPlayed: 10 }];
    const lo = [{ id: 2, rating: 2.5, gamesPlayed: 10 }];
    const upset = updateRatings(hi, lo, 0, 6);
    const normal = updateRatings(hi, lo, 6, 0);
    expect(4 - upset.get(1)!).toBeGreaterThan(normal.get(1)! - 4);
  });
  it("provisional players move faster", () => {
    const r = updateRatings([{ id: 1, rating: 3, gamesPlayed: 0 }], [{ id: 2, rating: 3, gamesPlayed: 10 }], 1, 0);
    expect(r.get(1)! - 3).toBeGreaterThan(r.get(2)! * -1 + 3 - 1e-9);
  });
  it("draw between equals changes nothing; clamps to 1..5", () => {
    const r = updateRatings([{ id: 1, rating: 3, gamesPlayed: 5 }], [{ id: 2, rating: 3, gamesPlayed: 5 }], 2, 2);
    expect(r.get(1)).toBe(3);
    expect(clampRating(7)).toBe(5);
    expect(clampRating(0)).toBe(1);
  });
  it("tiers follow the bands", () => {
    expect(tierFor(1.8)).toBe("Bronze");
    expect(tierFor(2.6)).toBe("Silver");
    expect(tierFor(3.4)).toBe("Gold");
    expect(tierFor(4.5)).toBe("Platinum");
  });
  it("assessment maps to a sane starting rating", () => {
    expect(ratingFromAssessment([0, 0, 0])).toBeLessThan(ratingFromAssessment([3, 3, 3]));
    expect(ratingFromAssessment([3, 3, 3])).toBeLessThanOrEqual(5);
  });
  it("skill fit", () => {
    expect(fitsLevel(3.4, 2.8, 4.0)).toBe(true);
    expect(fitsLevel(1.8, 2.8, 4.0)).toBe(false);
  });
});
