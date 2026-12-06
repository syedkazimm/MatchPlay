import Link from "next/link";
import Court from "./Court";
import { Status, TierBadge } from "./ui";
import { rs, fmtDay, fmtTime } from "@/lib/format";
import { avg } from "@/lib/rating";

export type GameCardData = {
  id: number; status: string; startsAt: Date; capacity: number; pricePerPlayer: number; minRating: number; maxRating: number;
  sport: { name: string }; venue: { name: string; area: string };
  players: { rating: number }[]; fits?: boolean; isPeak?: boolean; joined?: boolean;
};

/** A fixture-list row: time on the left, match in the middle, court and price on the right. */
export default function GameCard({ g, now, href }: { g: GameCardData; now: Date; href?: string }) {
  const filled = g.players.length;
  const left = g.capacity - filled;
  const a = avg(g.players.map((p) => p.rating));
  return (
    <Link href={href ?? `/games/${g.id}`} className="card grid grid-cols-[6rem_1fr] gap-x-4 gap-y-3 p-4 hover:border-court sm:grid-cols-[7rem_1fr_auto] sm:items-center">
      <div className="border-r border-line pr-3">
        <div className="num text-2xl leading-none">{fmtTime(g.startsAt)}</div>
        <div className="mt-1 text-sm text-muted">{fmtDay(g.startsAt, now)}</div>
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-xl font-bold">{g.sport.name}</h3>
          <Status s={g.status} />
          {g.joined && <span className="tag bg-ink text-white">You&apos;re in</span>}
          {g.fits && !g.joined && <span className="tag bg-ball text-ink">Fits your level</span>}
          {g.isPeak === false && <span className="tag border border-line text-muted">Off-peak</span>}
        </div>
        <div className="text-muted">{g.venue.name}, {g.venue.area}</div>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
          {filled > 0 && <TierBadge rating={Math.round(a * 10) / 10} />}
          <span className="text-muted">Level {g.minRating.toFixed(1)} to {g.maxRating.toFixed(1)}</span>
        </div>
      </div>
      <div className="col-span-2 flex items-center justify-between gap-4 sm:col-span-1">
        <div className="text-center">
          <Court filled={filled} capacity={g.capacity} />
          <div className={`mt-1 text-sm font-semibold ${left === 1 ? "text-clay" : ""}`}>{left > 0 ? `${left} ${left === 1 ? "spot" : "spots"} left` : "Full"}</div>
        </div>
        <div className="min-w-24 text-right">
          <div className="num text-2xl">{rs(g.pricePerPlayer)}</div>
          <div className="text-sm text-muted">per player</div>
        </div>
      </div>
    </Link>
  );
}
