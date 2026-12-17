"use client";
import { useActionState, useMemo, useState } from "react";
import { createGameAction } from "@/app/actions";
import { rs } from "@/lib/format";
import { WALLETS } from "@/lib/wallet";

type Court = { id: number; name: string; venue: string; area: string; sportId: number; price: number };
type Slot = { courtId: number; iso: string; label: string; peak: boolean; posted: boolean };
type Sport = { id: number; name: string; caps: number[] };

export default function CreateGameForm({ sports, courts, slots, myRatings, host }: {
  sports: Sport[]; courts: Court[]; slots: Slot[]; myRatings: Record<number, number>;
  host: { wallet: string; account: string; whatsapp: string };
}) {
  const [state, action, pending] = useActionState(createGameAction, { error: "" });
  // controlled, so a failed submit keeps what the host typed (React resets uncontrolled fields after an action)
  const [wallet, setWallet] = useState(host.wallet);
  const [account, setAccount] = useState(host.account);
  const [whatsapp, setWhatsapp] = useState(host.whatsapp);
  const [sportId, setSportId] = useState(sports[0]?.id);
  const sport = sports.find((s) => s.id === sportId)!;
  // courts whose venue has posted a slot come first: the venue is looking for a host there
  const postedCourts = useMemo(() => new Set(slots.filter((s) => s.posted).map((s) => s.courtId)), [slots]);
  const sCourts = useMemo(() => courts.filter((c) => c.sportId === sportId).sort((a, b) => Number(postedCourts.has(b.id)) - Number(postedCourts.has(a.id))), [courts, sportId, postedCourts]);
  const [courtId, setCourtId] = useState<number | undefined>(sCourts[0]?.id);
  const court = sCourts.find((c) => c.id === courtId) ?? sCourts[0];
  // posted slots first, then the rest in time order
  const cSlots = useMemo(() => slots.filter((s) => s.courtId === court?.id).sort((a, b) => Number(b.posted) - Number(a.posted)), [slots, court]);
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
    const cs = courts.filter((c) => c.sportId === id).sort((a, b) => Number(postedCourts.has(b.id)) - Number(postedCourts.has(a.id)));
    setCourtId(cs[0]?.id);
    setStartsAt("");
    setCap(sp.caps[sp.caps.length - 1]);
    const r = myRatings[id] ?? 3;
    setLo(Math.max(1, +(r - 0.6).toFixed(1)));
    setHi(Math.min(5, +(r + 0.6).toFixed(1)));
  }

  const L = ({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) => <label htmlFor={htmlFor} className="mb-1 block text-sm font-bold text-muted">{children}</label>;
  return (
    <form action={action} className="card space-y-4 p-5">
      <div>
        <L>Sport</L>
        <div className="flex flex-wrap gap-2">
          {sports.map((s) => <button type="button" key={s.id} data-on={s.id === sportId} className="chip" onClick={() => pickSport(s.id)}>{s.name}</button>)}
        </div>
      </div>
      <div>
        <L htmlFor="court">Venue & court</L>
        <select id="court" className="input" value={court?.id} onChange={(e) => { setCourtId(Number(e.target.value)); setStartsAt(""); }}>
          {sCourts.map((c) => <option key={c.id} value={c.id}>{c.venue} · {c.name} · {rs(c.price)}/hr{postedCourts.has(c.id) ? " · slots posted by venue" : ""}</option>)}
        </select>
      </div>
      <div>
        <L htmlFor="slot">Free slot</L>
        <select id="slot" className="input" value={slot?.iso ?? ""} onChange={(e) => setStartsAt(e.target.value)}>
          {cSlots.length === 0 && <option value="">No free slots</option>}
          {cSlots.some((s) => s.posted) && (
            <optgroup label="Posted by the venue">
              {cSlots.filter((s) => s.posted).map((s) => <option key={s.iso} value={s.iso}>{s.label}{s.peak ? "" : " · off-peak"} · posted by venue</option>)}
            </optgroup>
          )}
          <optgroup label="Other free slots">
            {cSlots.filter((s) => !s.posted).map((s) => <option key={s.iso} value={s.iso}>{s.label}{s.peak ? "" : " · off-peak"}</option>)}
          </optgroup>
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
        <div><div className="text-sm text-muted">Each player sends you</div><div className="num text-4xl">{rs(share)}</div></div>
        <div className="text-right text-sm text-muted">{court ? rs(court.price) : "–"} ÷ {cap}</div>
      </div>
      <fieldset className="space-y-3 rounded-md border border-line p-4">
        <legend className="px-1 text-lg font-bold">How players pay you</legend>
        <p className="text-sm text-muted">Everyone who joins sends you their share and WhatsApps you the screenshot. You confirm each payment on the game page, and you pay the venue for the court.</p>
        <div>
          <L>Wallet</L>
          <div className="flex gap-2">
            {Object.entries(WALLETS).map(([v, label]) => (
              <label key={v} className="chip has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-white has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-court">
                <input type="radio" name="hostWallet" value={v} checked={wallet === v} onChange={() => setWallet(v)} className="sr-only" />{label}
              </label>
            ))}
          </div>
        </div>
        <div><L htmlFor="hostAccount">Wallet account number</L><input id="hostAccount" name="hostAccount" inputMode="tel" autoComplete="tel" placeholder="0300-1234567" value={account} onChange={(e) => setAccount(e.target.value)} required className="input" /></div>
        <div><L htmlFor="hostWhatsapp">WhatsApp number</L><input id="hostWhatsapp" name="hostWhatsapp" inputMode="tel" autoComplete="tel" placeholder="0300-1234567" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} required className="input" /></div>
        <p className="text-sm text-muted">Only players who join your game see these numbers.</p>
      </fieldset>
      {state.error && <p role="alert" className="rounded-md bg-clay-tint p-3 font-semibold text-clay">{state.error}</p>}
      <input type="hidden" name="courtId" value={court?.id ?? ""} />
      <input type="hidden" name="startsAt" value={slot?.iso ?? ""} />
      <input type="hidden" name="capacity" value={cap} />
      <input type="hidden" name="minRating" value={lo} />
      <input type="hidden" name="maxRating" value={hi} />
      <button className="btn btn-primary w-full text-lg" disabled={!slot || pending}>{pending ? "Creating…" : "Create game"}</button>
    </form>
  );
}
