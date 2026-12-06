import { describe, it, expect } from "vitest";
import { balanceTeams } from "@/lib/balance";

const mk = (rs: number[]) => rs.map((rating, i) => ({ id: i + 1, rating }));

describe("balanceTeams", () => {
  it("splits 10 players into 5v5 with a tiny gap", () => {
    const b = balanceTeams(mk([4.2, 4.0, 3.5, 3.3, 3.0, 2.8, 2.6, 2.2, 2.0, 1.5]));
    expect(b.teamA).toHaveLength(5);
    expect(b.teamB).toHaveLength(5);
    expect(b.diff).toBeLessThan(0.15);
  });
  it("is never worse than a naive top-half / bottom-half split", () => {
    const players = mk([4.5, 4.4, 1.2, 1.1]);
    const b = balanceTeams(players);
    expect(b.diff).toBeLessThan(2.0);
    expect(b.avgA).toBeCloseTo(b.avgB, 1);
  });
  it("uses every player exactly once", () => {
    const b = balanceTeams(mk([3, 3.1, 2.9, 3.5]));
    const ids = [...b.teamA, ...b.teamB].map((p) => p.id).sort();
    expect(ids).toEqual([1, 2, 3, 4]);
  });
  it("handles 2v2 padel", () => {
    const b = balanceTeams(mk([3.4, 3.2, 3.6, 2.9]));
    expect(b.teamA).toHaveLength(2);
    expect(b.diff).toBeLessThan(0.3);
  });
});
