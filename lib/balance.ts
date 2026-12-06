import { avg } from "./rating";

export type BalPlayer = { id: number; rating: number };
export type Balanced = { teamA: BalPlayer[]; teamB: BalPlayer[]; avgA: number; avgB: number; diff: number };

const mean = (t: BalPlayer[]) => avg(t.map((p) => p.rating));

/** Snake-draft by rating, then try pairwise swaps to minimise the team-average gap. */
export function balanceTeams(players: BalPlayer[]): Balanced {
  const sorted = [...players].sort((a, b) => b.rating - a.rating || a.id - b.id);
  let teamA: BalPlayer[] = [];
  let teamB: BalPlayer[] = [];
  sorted.forEach((p, i) => {
    const round = Math.floor(i / 2);
    const toA = round % 2 === 0 ? i % 2 === 0 : i % 2 === 1;
    (toA ? teamA : teamB).push(p);
  });
  // keep sizes within 1 (odd counts)
  let best = Math.abs(mean(teamA) - mean(teamB));
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 0; i < teamA.length; i++) {
      for (let j = 0; j < teamB.length; j++) {
        const a2 = [...teamA];
        const b2 = [...teamB];
        [a2[i], b2[j]] = [b2[j], a2[i]];
        const d = Math.abs(mean(a2) - mean(b2));
        if (d + 1e-9 < best) {
          best = d;
          teamA = a2;
          teamB = b2;
          improved = true;
        }
      }
    }
  }
  return { teamA, teamB, avgA: mean(teamA), avgB: mean(teamB), diff: Math.abs(mean(teamA) - mean(teamB)) };
}
