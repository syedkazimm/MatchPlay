import { A, DEFAULT_TIERS } from "./assumptions";

export type Band = { name: string; min: number; max: number };

export const clampRating = (r: number) =>
  Math.min(A.ratingMax, Math.max(A.ratingMin, Math.round(r * 100) / 100));

export function tierFor(rating: number, bands: Band[] = DEFAULT_TIERS): string {
  const sorted = [...bands].sort((a, b) => a.min - b.min);
  let found = sorted[0].name;
  for (const b of sorted) if (rating >= b.min - 1e-9) found = b.name;
  return found;
}

/** Expected score (0..1) of a side rated `a` against a side rated `b`. 1.0 rating gap ≈ 76%. */
export function expectedScore(a: number, b: number): number {
  return 1 / (1 + Math.pow(10, (b - a) / 1.6));
}

export const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);

export type RatedPlayer = { id: number; rating: number; gamesPlayed: number };

export function kFor(gamesPlayed: number) {
  return gamesPlayed < A.provisionalGames ? A.kProvisional : A.kFactor;
}

/**
 * Elo-style update on a 1–5 scale. Team average vs team average.
 * Returns the new rating for every player. Draw = 0.5.
 */
export function updateRatings(
  teamA: RatedPlayer[],
  teamB: RatedPlayer[],
  scoreA: number,
  scoreB: number,
): Map<number, number> {
  const out = new Map<number, number>();
  if (!teamA.length || !teamB.length) return out;
  const ra = avg(teamA.map((p) => p.rating));
  const rb = avg(teamB.map((p) => p.rating));
  const sA = scoreA > scoreB ? 1 : scoreA < scoreB ? 0 : 0.5;
  const eA = expectedScore(ra, rb);
  for (const p of teamA) out.set(p.id, clampRating(p.rating + kFor(p.gamesPlayed) * (sA - eA)));
  for (const p of teamB) out.set(p.id, clampRating(p.rating + kFor(p.gamesPlayed) * (1 - sA - (1 - eA))));
  return out;
}

/** Starting rating from self-assessment answers (each answer 0..3). */
export function ratingFromAssessment(answers: number[]): number {
  if (!answers.length) return 2.5;
  const mean = avg(answers) / 3; // 0..1
  return clampRating(1.2 + mean * 3.0); // 1.2 .. 4.2 – never start someone at the very top
}

export const fitsLevel = (playerRating: number, min: number, max: number) =>
  playerRating >= min - 1e-9 && playerRating <= max + 1e-9;
