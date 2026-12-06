"use client";
import { useMemo, useState } from "react";
import { createGameAction } from "@/app/actions";
import { rs } from "@/lib/format";

type Court = { id: number; name: string; venue: string; area: string; sportId: number; price: number };
type Slot = { courtId: number; iso: string; label: string; peak: boolean };
type Sport = { id: number; name: string; caps: number[] };

export default function CreateGameForm({ sports, courts, slots, myRatings, lockVenue }: {
  sports: Sport[]; courts: Court[]; slots: Slot[]; myRatings: Record<number, number>; lockVenue?: boolean;
}) {
  const [sportId, setSportId] = useState(sports[0]?.id);
  const sport = sports.find((s) => s.id === sportId)!;
  const sCourts = useMemo(() => courts.filter((c) => c.sportId === sportId), [courts, sportId]);
  const [courtId, setCourtId] = useState<number | undefined>(sCourts[0]?.id);
  const court = sCourts.find((c) => c.id === courtId) ?? sCourts[0];
  const cSlots = useMemo(() => slots.filter((s) => s.courtId === court?.id), [slots, court]);
  const [startsAt, setStartsAt] = useState("");
  const [cap, setCap] = useState(sport?.caps[sport.caps.length - 1] ?? 4);
  const mine = myRatings[sportId] ?? 3;
  const [lo, setLo] = useState(Math.max(1, +(mine - 0.6).toFixed(1)));
  const [hi, setHi] = useState(Math.min(5, +(mine + 0.6).toFixed(1)));
  const slot = cSlots.find((s) => s.iso === startsAt) ?? cSlots[0];
  const share = court ? Math.ceil(court.price / cap) : 0;

  function pickSport(id: number) {
    setSportId(id);
    const sp = sports.find((s) => s.id === id)!;
    const cs = courts.filter((c) => c.sportId === id);
    setCourtId(cs[0]?.id);
    setStartsAt("");
    setCap(sp.caps[sp.caps.length - 1]);
    const r = myRatings[id] ?? 3;
    setLo(Math.max(1, +(r - 0.6).toFixed(1)));
    setHi(Math.min(5, +(r + 0.6).toFixed(1)));
  }

  const L = ({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) => <label htmlFor={htmlFor} className="mb-1 block text-sm font-bold text-muted">{children}</label>;
  return (
    <form action={createGameAction} className="card space-y-4 p-5">
      <div>
        <L>Sport</L>
        <div className="flex flex-wrap gap-2">
          {sports.map((s) => <button type="button" key={s.id} data-on={s.id === sportId} className="chip" onClick={() => pickSport(s.id)}>{s.name}</button>)}
        </div>
      </div>
      <div>
        <L htmlFor="court">Venue & court</L>
        <select id="court" className="input" value={court?.id} onChange={(e) => { setCourtId(Number(e.target.value)); setStartsAt(""); }}>
          {sCourts.map((c) => <option key={c.id} value={c.id}>{c.venue} · {c.name} · {rs(c.price)}/hr</option>)}
        </select>
      </div>
      <div>
        <L htmlFor="slot">Free slot</L>
        <select id="slot" className="input" value={slot?.iso ?? ""} onChange={(e) => setStartsAt(e.target.value)}>
          {cSlots.length === 0 && <option value="">No free slots</option>}
          {cSlots.map((s) => <option key={s.iso} value={s.iso}>{s.label}{s.peak ? "" : " · off-peak"}</option>)}
        </select>
      </div>
      <div>
        <L>Players</L>
        <div className="flex gap-2">{sport?.caps.map((c) => <button type="button" key={c} data-on={c === cap} className="chip" onClick={() => setCap(c)}>{c} players</button>)}</div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><L htmlFor="lo">Min level</L><input id="lo" type="number" step="0.1" min="1" max="5" className="input" value={lo} onChange={(e) => setLo(Number(e.target.value))} /></div>
        <div><L htmlFor="hi">Max level</L><input id="hi" type="number" step="0.1" min="1" max="5" className="input" value={hi} onChange={(e) => setHi(Number(e.target.value))} /></div>
      </div>
      <p className="text-sm text-muted">Your level is {mine.toFixed(1)}. Default range is ±0.6 so games stay fair.</p>
      <div className="flex items-center justify-between rounded-md bg-court-tint p-4">
        <div><div className="text-sm text-muted">Price per player</div><div className="num text-4xl">{rs(share)}</div></div>
        <div className="text-right text-sm text-muted">{court ? rs(court.price) : "–"} ÷ {cap}</div>
      </div>
      <input type="hidden" name="courtId" value={court?.id ?? ""} />
      <input type="hidden" name="startsAt" value={slot?.iso ?? ""} />
      <input type="hidden" name="capacity" value={cap} />
      <input type="hidden" name="minRating" value={lo} />
      <input type="hidden" name="maxRating" value={hi} />
      <button className="btn btn-primary w-full text-lg" disabled={!slot}>{lockVenue ? "Post open game" : "Create game"}</button>
    </form>
  );
}
