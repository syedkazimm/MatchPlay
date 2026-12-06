import { TierBadge, Progress } from "./ui";
import { tierFor, type Band } from "@/lib/rating";

export default function RatingCard({ sport, rating, provisional, gamesPlayed, bands }: { sport: string; rating: number; provisional: boolean; gamesPlayed: number; bands: Band[] }) {
  const sorted = [...bands].sort((a, b) => a.min - b.min);
  const idx = sorted.findIndex((b) => b.name === tierFor(rating, bands));
  const cur = sorted[idx];
  const next = sorted[idx + 1];
  return (
    <div className="card h-full p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xl font-bold">{sport}</h3>
        <TierBadge rating={rating} bands={bands} provisional={provisional} />
      </div>
      <div className="mt-2 flex items-end justify-between">
        <div className="num text-5xl leading-none">{provisional ? "–" : rating.toFixed(1)}</div>
        <div className="text-sm text-muted">{gamesPlayed} games</div>
      </div>
      <div className="mt-3">
        {provisional
          ? <Progress value={gamesPlayed} max={2} label="Games to rank" />
          : <Progress value={next ? Math.round((rating - cur.min) * 100) : 100} max={next ? Math.round((next.min - cur.min) * 100) : 100} label="Progress to next tier" />}
        <div className="mt-1 text-sm text-muted">
          {provisional ? `${gamesPlayed} of 2 confirmed games, starting level ${rating.toFixed(1)}` : next ? `${(next.min - rating).toFixed(1)} to ${next.name}` : "Top tier"}
        </div>
      </div>
    </div>
  );
}
