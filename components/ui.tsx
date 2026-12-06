import { tierFor, type Band } from "@/lib/rating";
import { DEFAULT_TIERS } from "@/lib/assumptions";

// text colours on white all pass 4.5:1
export const TIER_COLOR: Record<string, string> = { Bronze: "#8a4b1c", Silver: "#515c70", Gold: "#7a5800", Platinum: "#0d6670" };

export function TierBadge({ rating, bands = DEFAULT_TIERS, provisional = false }: { rating: number; bands?: Band[]; provisional?: boolean; size?: "sm" | "md" }) {
  if (provisional) return <span className="tag bg-court-tint text-court-deep">New · 2 games to rank</span>;
  const t = tierFor(rating, bands);
  return (
    <span className="tag border bg-surface" style={{ color: TIER_COLOR[t] ?? "#12233d", borderColor: TIER_COLOR[t] }}>
      {t} <span className="num">{rating.toFixed(1)}</span>
    </span>
  );
}

export function Progress({ value, max, color = "bg-court", label }: { value: number; max: number; color?: string; label?: string }) {
  const pct = Math.min(100, Math.round((value / Math.max(1, max)) * 100));
  return (
    <div role="progressbar" aria-valuenow={value} aria-valuemax={max} aria-label={label} className="h-2 w-full overflow-hidden rounded-sm bg-line">
      <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

const STATUS: Record<string, string> = {
  open: "bg-sand-tint text-sand",
  confirmed: "bg-turf-tint text-turf",
  completed: "bg-court-tint text-court-deep",
  cancelled: "bg-clay-tint text-clay",
  disputed: "bg-clay-tint text-clay",
};
export function Status({ s }: { s: string }) {
  return <span className={`tag capitalize ${STATUS[s] ?? ""}`}>{s}</span>;
}

export function PageHeader({ title, sub, right }: { title: string; sub?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-4xl font-bold">{title}</h1>
        {sub && <p className="mt-1 text-muted">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

/** A scoreboard strip: figures side by side, divided by court lines, not separate cards. */
export function Scoreboard({ items }: { items: { label: string; value: React.ReactNode; sub?: string }[] }) {
  return (
    <dl className="card grid gap-px overflow-hidden !bg-line" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(11rem, 1fr))" }}>
      {items.map((s) => (
        <div key={s.label} className="bg-surface p-4">
          <dt className="text-sm text-muted">{s.label}</dt>
          <dd className="num mt-1 text-3xl">{s.value}</dd>
          {s.sub && <dd className="text-sm text-muted">{s.sub}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function Empty({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="rounded-lg border border-dashed border-line p-6">
      <div className="font-semibold">{title}</div>
      {hint && <p className="text-muted">{hint}</p>}
    </div>
  );
}
