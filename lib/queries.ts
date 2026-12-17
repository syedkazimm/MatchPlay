import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { avg, fitsLevel } from "./rating";
import { reliabilityPct } from "./booking";

export type PlayerView = {
  userId: number; name: string; area: string; team: string | null; rating: number;
  provisional: boolean; reliability: number; paymentStatus: string;
};

export async function gameViews(where: Prisma.GameWhereInput, me?: { id: number } | null, orderBy: Prisma.GameOrderByWithRelationInput = { startsAt: "asc" }) {
  const games = await db.game.findMany({
    where, orderBy,
    include: { sport: true, venue: true, slot: true, court: true, result: true, creator: { select: { id: true, name: true, role: true } }, players: { include: { user: true }, orderBy: { id: "asc" } } },
  });
  const sportIds = [...new Set(games.map((g) => g.sportId))];
  const userIds = [...new Set([...games.flatMap((g) => g.players.map((p) => p.userId)), ...(me ? [me.id] : [])])];
  const ps = await db.playerSport.findMany({ where: { sportId: { in: sportIds }, userId: { in: userIds } } });
  const key = (u: number, s: number) => `${u}:${s}`;
  const pm = new Map(ps.map((p) => [key(p.userId, p.sportId), p]));
  return games.map((g) => {
    const players: PlayerView[] = g.players.map((p) => {
      const r = pm.get(key(p.userId, g.sportId));
      return {
        userId: p.userId, name: p.user.name, area: p.user.area, team: p.team,
        rating: r?.rating ?? 2.5, provisional: r?.provisional ?? true,
        reliability: reliabilityPct(p.user), paymentStatus: p.paymentStatus,
      };
    });
    const mine = me ? pm.get(key(me.id, g.sportId)) : undefined;
    const joined = !!me && g.players.some((p) => p.userId === me.id);
    return {
      ...g, players,
      avgRating: avg(players.map((p) => p.rating)),
      myRating: mine?.rating,
      fits: mine ? fitsLevel(mine.rating, g.minRating, g.maxRating) : false,
      joined,
      isPeak: g.slot.isPeak,
    };
  });
}
export type GameView = Awaited<ReturnType<typeof gameViews>>[number];

/** "Games for you": open (or with a free spot), fitting, sorted by skill fit then time. */
export function sortForYou(games: GameView[]) {
  return [...games]
    .filter((g) => !g.joined && g.players.length < g.capacity && g.fits)
    .sort((a, b) => {
      const da = Math.abs(a.avgRating - (a.myRating ?? 0)) - (a.players.length === 0 ? 99 : 0);
      const db_ = Math.abs(b.avgRating - (b.myRating ?? 0)) - (b.players.length === 0 ? 99 : 0);
      return (a.players.length ? da : 9) - (b.players.length ? db_ : 9) || a.startsAt.getTime() - b.startsAt.getTime();
    });
}

export const parseBands = (s: string) => JSON.parse(s) as { name: string; min: number; max: number }[];
