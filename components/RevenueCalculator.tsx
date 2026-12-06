"use client";
import { useState } from "react";
import { A } from "@/lib/assumptions";
import { rs, rsShort } from "@/lib/format";
import { MoneyBars } from "./charts";

type K = "players" | "spend" | "games" | "offPeak" | "venues";
export default function RevenueCalculator() {
  const [v, setV] = useState({ players: A.year1SomPlayers, spend: A.spendPerPlayerPerGame, games: A.gamesPerPlayerPerMonth, offPeak: A.offPeakShare * 100, venues: A.year1Venues });
  const set = (k: K, n: number) => setV({ ...v, [k]: n });
  const gmv = v.players * v.games * v.spend * 12;
  const fee = gmv * (v.offPeak / 100) * A.offPeakFee;
  const subs = v.players * A.playerSubscription * 12;
  const pro = v.venues * A.venuePro * 12;
  const total = fee + subs + pro;
  const rows: { k: K; label: string; step: number }[] = [
    { k: "players", label: "Year-1 players (SOM)", step: 100 },
    { k: "spend", label: "Spend per player per game (Rs)", step: 100 },
    { k: "games", label: "Games per player per month", step: 1 },
    { k: "offPeak", label: "Off-peak share of bookings (%)", step: 5 },
    { k: "venues", label: "Partner venues", step: 1 },
  ];
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-3">
        {rows.map((r) => (
          <div key={r.k}>
            <label htmlFor={`c-${r.k}`} className="mb-1 flex items-center justify-between text-sm font-bold text-muted"><span>{r.label}</span><span className="tag bg-sand-tint text-sand">Assumption</span></label>
            <input id={`c-${r.k}`} type="number" className="input" step={r.step} value={v[r.k]} onChange={(e) => set(r.k, Number(e.target.value))} />
          </div>
        ))}
        <p className="text-sm text-muted">Fixed by our model: off-peak fee {A.offPeakFee * 100}%, Plus {rs(A.playerSubscription)}/month, Pro {rs(A.venuePro)}/month per venue. Everything else is a placeholder.</p>
      </div>
      <div>
        <div className="text-sm text-muted">Year-1 revenue at these assumptions</div>
        <div className="num text-5xl text-court">{rsShort(total)}</div>
        <ul className="mt-2 space-y-1 text-base">
          <li className="flex justify-between"><span>10% off-peak fee</span><b>{rsShort(fee)}</b></li>
          <li className="flex justify-between"><span>Player subscriptions</span><b>{rsShort(subs)}</b></li>
          <li className="flex justify-between"><span>Venue Pro</span><b>{rsShort(pro)}</b></li>
          <li className="flex justify-between text-muted"><span>Gross bookings volume (GMV)</span><span>{rsShort(gmv)}</span></li>
        </ul>
        <MoneyBars height={200} data={[{ name: "Off-peak fee", value: Math.round(fee), color: "#1b55b8" }, { name: "Plus", value: Math.round(subs), color: "#1d7047" }, { name: "Venue Pro", value: Math.round(pro), color: "#c08a00" }]} />
      </div>
    </div>
  );
}
