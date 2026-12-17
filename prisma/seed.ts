import { db } from "../lib/db";
import { DEFAULT_TIERS, A } from "../lib/assumptions";
import { createGame, joinGame, ensureSlot, isPeakHour } from "../lib/booking";
import { FIRST_HOUR, LAST_HOUR } from "../lib/slots";
import { AT_COURT } from "../lib/payments";
import { tierFor, clampRating } from "../lib/rating";
import { hashPassword } from "../lib/password";

// Demo-only password shared by every seeded account. Never reuse it on a real deployment.
const DEMO_PASSWORD = "playdemo";

// deterministic PRNG so every reset gives the same demo
let seedState = 20261;
const rand = () => {
  seedState |= 0; seedState = (seedState + 0x6d2b79f5) | 0;
  let t = Math.imul(seedState ^ (seedState >>> 15), 1 | seedState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
const shuffle = <T,>(xs: T[]) => xs.map((x) => [rand(), x] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

// ---- Karachi time helpers (UTC+5, no DST) ----
const now0 = new Date();
const kToday = new Date(Date.UTC(now0.getUTCFullYear(), now0.getUTCMonth(), now0.getUTCDate()));
if (now0.getUTCHours() >= 19) kToday.setUTCDate(kToday.getUTCDate() + 1); // already tomorrow in Karachi
const at = (dayOffset: number, hour: number) => new Date(kToday.getTime() + dayOffset * 864e5 + (hour - 5) * 36e5);
const DEMO_NOW = at(0, 14); // the demo "now": today 2:00 PM Karachi
const nextWeekday = (dow: number) => {
  // days ahead (1..7) to the next given weekday in Karachi
  const cur = new Date(kToday).getUTCDay();
  let d = (dow - cur + 7) % 7;
  if (d === 0) d = 7;
  return d;
};

const MALE = ["Ahmed Raza", "Bilal Khan", "Zain Malik", "Ali Hassan", "Usman Tariq", "Fahad Siddiqui", "Saad Ahmed", "Danish Iqbal", "Hassan Ali", "Omar Farooq", "Taha Sheikh", "Areeb Qureshi", "Mustafa Jaffri", "Haris Memon", "Shayan Ansari", "Rayyan Baig", "Daniyal Shah", "Yousuf Lakhani", "Kamran Butt", "Faizan Rizvi", "Imran Dar", "Talha Yasin"];
const FEMALE = ["Ayesha Noor", "Sana Mirza", "Hira Aslam", "Mehwish Anwar", "Zara Khalid", "Maryam Hussain", "Noor Fatima", "Hania Saleem", "Rida Javed", "Anum Chaudhry"];

async function wipe() {
  // one statement; RESTART IDENTITY makes ids identical after every reset
  await db.$executeRawUnsafe(
    'TRUNCATE TABLE "Session","Fee","RatingHistory","Result","Payment","GamePlayer","Booking","Game","Slot","Court","Venue","PlayerSport","SportSignup","Sport","User","DemoState","DateEdit" RESTART IDENTITY CASCADE',
  );
}

async function main() {
  if (process.env.DEMO_MODE !== "true") {
    console.error("Refusing to seed: this wipes every table. Set DEMO_MODE=true to confirm this is a demo database.");
    process.exit(1);
  }
  await wipe();
  await db.demoState.create({ data: { id: 1, baseTime: DEMO_NOW, offsetHrs: 0 } });

  // ---------- Sports (templates) ----------
  const bands = JSON.stringify(DEFAULT_TIERS);
  const sportDefs = [
    { slug: "padel", name: "Padel", emoji: "🎾", teamSize: 2, format: "2v2", scoring: "sets", minPlayersToActivate: 40, active: true },
    { slug: "futsal", name: "Futsal", emoji: "⚽", teamSize: 5, format: "5v5", scoring: "goals", minPlayersToActivate: 40, active: true },
    { slug: "badminton", name: "Badminton", emoji: "🏸", teamSize: 2, format: "1v1 or 2v2", scoring: "sets", minPlayersToActivate: 40, active: true },
    { slug: "box-cricket", name: "Box Cricket", emoji: "🏏", teamSize: 6, format: "6v6", scoring: "goals", minPlayersToActivate: 40, active: false },
  ];
  const sports: Record<string, { id: number }> = {};
  for (const s of sportDefs) sports[s.slug] = await db.sport.create({ data: { ...s, tierBands: bands } });
  // box cricket community unlock progress
  const signups: [string, number][] = [["Clifton", 23], ["DHA", 14], ["Gulshan", 9], ["PECHS", 11], ["North Nazimabad", 6]];
  for (const [area, count] of signups) await db.sportSignup.create({ data: { sportId: sports["box-cricket"].id, area, count } });

  // ---------- Users ----------
  const hamza = await db.user.create({ data: { name: "Hamza Siddiqui", role: "PLAYER", area: "Clifton", phone: "0300-1234567", age: 22, relJoined: 25, relAttended: 24 } });
  const tariq = await db.user.create({ data: { name: "Tariq Mehmood", role: "VENUE", area: "DHA", phone: "0321-5550100", age: 45 } });
  await db.user.create({ data: { name: "MatchPlay Admin", role: "ADMIN", area: "Clifton", phone: "", age: 30 } });
  const owners = [tariq];
  for (const [n, area] of [["Rashid Lodhi", "Clifton"], ["Nadia Hashmi", "Gulshan"], ["Farhan Ghani", "PECHS"], ["Sohail Dada", "Clifton"], ["Kashif Rangoonwala", "North Nazimabad"]] as const)
    owners.push(await db.user.create({ data: { name: n, role: "VENUE", area, phone: "0333-" + Math.floor(1000000 + rand() * 8999999), age: 40 } }));

  const players = [hamza];
  const names = shuffle([...MALE, ...FEMALE]);
  for (const n of names) {
    const rel = 7 + Math.floor(rand() * 40);
    const att = Math.max(0, rel - (rand() < 0.35 ? Math.floor(rand() * 4) : 0));
    players.push(await db.user.create({ data: { name: n, role: "PLAYER", area: pick([...A.areas]), phone: "03" + Math.floor(rand() * 4) + "-" + Math.floor(1000000 + rand() * 8999999), age: 18 + Math.floor(rand() * 14), relJoined: rel, relAttended: att, plusActive: rand() < 0.3 } }));
  }
  await db.user.update({ where: { id: hamza.id }, data: { plusActive: false } });

  // ---------- Ratings ----------
  const mkRating = (id: number, slug: string, rating: number, played: number) =>
    db.playerSport.create({ data: { userId: id, sportId: sports[slug].id, rating: clampRating(rating), gamesPlayed: played, provisional: played < A.provisionalGames } });
  await mkRating(hamza.id, "padel", 3.4, 31);
  await mkRating(hamza.id, "futsal", 2.6, 18);
  await mkRating(hamza.id, "badminton", 1.8, 9);
  await mkRating(hamza.id, "box-cricket", 2.5, 0); // NEW · 2 games to rank
  const slugs3 = ["padel", "futsal", "badminton"];
  const rated: Record<string, { id: number; rating: number }[]> = { padel: [{ id: hamza.id, rating: 3.4 }], futsal: [{ id: hamza.id, rating: 2.6 }], badminton: [{ id: hamza.id, rating: 1.8 }] };
  players.slice(1).forEach((p, i) => {
    const mySports = shuffle(slugs3).slice(0, 1 + (i % 3 === 0 ? 2 : i % 3 === 1 ? 1 : 0));
    for (const sl of mySports) {
      const r = clampRating(2.9 + (rand() + rand() + rand() - 1.5) * 1.8);
      rated[sl].push({ id: p.id, rating: r });
    }
  });
  // guarantee a healthy padel pool near Hamza so the leaderboard is interesting
  for (const sl of slugs3) for (const r of rated[sl].slice(1)) {
    const played = Math.floor(3 + rand() * 40);
    await mkRating(r.id, sl, r.rating, played);
  }
  // a couple of brand-new (provisional) players
  const newbies = players.slice(-2);
  for (const n of newbies) await db.playerSport.updateMany({ where: { userId: n.id }, data: { gamesPlayed: 1, provisional: true } });

  // ---------- Venues, courts, slots ----------
  type VDef = { name: string; owner: number; area: string; address: string; premium: boolean; pro: boolean; courts: [string, number, string][] };
  const vdefs: VDef[] = [
    { name: "Court 9 Arena", owner: 0, area: "DHA", address: "Khayaban-e-Shahbaz, Phase 6, DHA", premium: true, pro: false, courts: [["Padel Court 1", 7000, "padel"], ["Padel Court 2", 7000, "padel"], ["Futsal Pitch", 8000, "futsal"]] },
    { name: "Padel Republic", owner: 1, area: "Clifton", address: "Block 5, Clifton", premium: true, pro: true, courts: [["Center Court", 7500, "padel"], ["Court B", 7500, "padel"], ["Court C", 7000, "padel"], ["Badminton Hall", 2500, "badminton"]] },
    { name: "Smash Sports Club", owner: 2, area: "Gulshan", address: "Gulshan-e-Iqbal, Block 13-D", premium: false, pro: false, courts: [["Padel Court", 5000, "padel"], ["Badminton 1", 1800, "badminton"], ["Badminton 2", 1800, "badminton"], ["Futsal Ground", 6000, "futsal"]] },
    { name: "Kick-Off Futsal Park", owner: 3, area: "PECHS", address: "Tariq Road, PECHS", premium: false, pro: false, courts: [["Pitch 1", 6500, "futsal"], ["Pitch 2", 6500, "futsal"], ["Cricket Box", 5000, "box-cricket"]] },
    { name: "Seaview Sports Complex", owner: 4, area: "Clifton", address: "Sea View, Clifton", premium: true, pro: true, courts: [["Grand Pitch", 9000, "futsal"], ["Padel Court", 8000, "padel"], ["Badminton A", 2200, "badminton"], ["Badminton B", 2200, "badminton"], ["Cricket Arena", 7000, "box-cricket"]] },
    { name: "North Arena", owner: 5, area: "North Nazimabad", address: "Block H, North Nazimabad", premium: false, pro: false, courts: [["Futsal Pitch", 5500, "futsal"], ["Badminton Court", 1500, "badminton"], ["Cricket Box", 4500, "box-cricket"]] },
  ];
  const V: Record<string, { id: number; courts: Record<string, number> }> = {};
  const allCourts: { id: number; venueId: number; slug: string }[] = [];
  for (const v of vdefs) {
    const venue = await db.venue.create({ data: { ownerId: owners[v.owner].id, name: v.name, area: v.area, address: v.address, premium: v.premium, proActive: v.pro, approved: true } });
    V[v.name] = { id: venue.id, courts: {} };
    for (const [cname, price, slug] of v.courts) {
      const c = await db.court.create({ data: { venueId: venue.id, sportId: sports[slug].id, name: cname, pricePerHour: price } });
      V[v.name].courts[cname] = c.id;
      allCourts.push({ id: c.id, venueId: venue.id, slug });
    }
  }
  // slot grid: next 7 days, 3 PM until 2 AM (the last slot starts at 1 AM)
  const slotRows = [];
  for (const c of allCourts) for (let d = 0; d < 7; d++) for (let h = FIRST_HOUR; h <= LAST_HOUR; h++) {
    const startsAt = at(d, h);
    slotRows.push({ courtId: c.id, startsAt, endsAt: new Date(startsAt.getTime() + 36e5), isPeak: isPeakHour(startsAt), status: "free" });
  }
  await db.slot.createMany({ data: slotRows });
  // walk-in bookings fill part of the calendar (so "filled by MatchPlay vs walk-in" has contrast)
  const walkSlots = await db.slot.findMany({ where: { startsAt: { gte: new Date(DEMO_NOW.getTime() + 36e5) } } });
  for (const s of walkSlots) {
    const c0 = allCourts.find((x) => x.id === s.courtId)!;
    const tariqVenue = c0.venueId === V["Court 9 Arena"].id;
    if (rand() < (tariqVenue ? (s.isPeak ? 0.2 : 0.05) : s.isPeak ? 0.45 : 0.2)) {
      const c = c0;
      const court = await db.court.findUniqueOrThrow({ where: { id: c.id } });
      await db.slot.update({ where: { id: s.id }, data: { status: "booked" } });
      await db.booking.create({ data: { slotId: s.id, source: "WALKIN", amount: court.pricePerHour } });
    }
  }
  const freeUp = async (courtId: number, startsAt: Date) => db.slot.updateMany({ where: { courtId, startsAt }, data: { status: "free" } });
  const clearWalkin = async (courtId: number, startsAt: Date) => {
    const s = await ensureSlot(courtId, startsAt);
    await db.booking.deleteMany({ where: { slotId: s.id, source: "WALKIN" } });
    await freeUp(courtId, startsAt);
  };

  // ---------- Games ----------
  const pool = (slug: string, min: number, max: number, exclude: number[] = []) =>
    shuffle(rated[slug].filter((r) => r.id !== hamza.id && r.rating >= min && r.rating <= max && !exclude.includes(r.id))).map((r) => r.id);
  // Games are hosted by players. `creator` may be a venue owner (the venue offered the slot): then the first
  // joiner hosts it. Most joiners have already paid the host; the rest are still waiting for the host to check.
  const ownerIds = new Set(owners.map((o) => o.id));
  const walletNo = (id: number) => id === hamza.id ? "03001234567" : `0300${String(2000000 + id * 7919).slice(-7)}`;
  async function game(venue: string, court: string, start: Date, min: number, max: number, cap: number, creator: number, joiners: number[]) {
    const courtId = V[venue].courts[court];
    await clearWalkin(courtId, start);
    const host = ownerIds.has(creator) ? joiners[0] : creator;
    const n = walletNo(host);
    const g = await createGame({ courtId, startsAt: start, creatorId: host, minRating: min, maxRating: max, capacity: cap, host: { wallet: rand() < 0.6 ? "JAZZCASH" : "EASYPAISA", account: n, whatsapp: n } });
    for (const u of joiners.filter((x) => x !== host)) {
      await joinGame(g.id, u, DEMO_NOW);
      if (rand() < 0.7) await db.gamePlayer.updateMany({ where: { gameId: g.id, userId: u }, data: { paymentStatus: "paid" } });
    }
    return g;
  }
  const used = new Set<number>();
  const take = (slug: string, n: number, min: number, max: number) => {
    const ids = pool(slug, min, max).filter((i) => !used.has(i)).slice(0, n);
    return ids;
  };

  const fri = nextWeekday(5);
  // 1 — the hero demo game: Padel, Friday 8 PM, 3/4 paid, 1 spot left, fits Hamza
  await game("Court 9 Arena", "Padel Court 1", at(fri, 20), 2.8, 4.0, 4, tariq.id, take("padel", 3, 2.9, 3.9));
  // 2..10 open games
  await game("Padel Republic", "Center Court", at(1 + ((fri) % 7 === 0 ? 1 : 1), 19), 3.0, 4.2, 4, owners[1].id, take("padel", 2, 3.0, 4.2));
  await game("Smash Sports Club", "Padel Court", at(2, 21), 1.5, 2.8, 4, owners[2].id, take("padel", 1, 1.5, 2.8));
  await game("Seaview Sports Complex", "Grand Pitch", at(3, 20), 2.0, 3.6, 10, owners[4].id, take("futsal", 7, 2.0, 3.6));
  await game("Kick-Off Futsal Park", "Pitch 1", at(4, 21), 1.5, 4.0, 10, owners[3].id, take("futsal", 4, 1.5, 4.0));
  await game("North Arena", "Futsal Pitch", at(1, 19), 2.0, 3.2, 10, owners[5].id, take("futsal", 8, 2.0, 3.2)); // Hamza (2.6) fits: 8/10
  await game("Padel Republic", "Badminton Hall", at(2, 18), 1.2, 2.5, 4, owners[1].id, take("badminton", 2, 1.2, 2.5));
  await game("Smash Sports Club", "Badminton 1", at(3, 17), 1.0, 3.0, 4, owners[2].id, take("badminton", 3, 1.0, 3.0));
  await game("Seaview Sports Complex", "Padel Court", at(4, 18), 3.6, 4.8, 4, owners[4].id, take("padel", 1, 3.6, 4.8));
  await game("Court 9 Arena", "Padel Court 2", at(3, 16), 2.0, 4.2, 4, tariq.id, take("padel", 2, 2.0, 4.2)); // off-peak
  // Tariq's empty off-peak slots, posted & waiting for a player to host them
  for (const [c, d, h] of [["Futsal Pitch", 2, 15], ["Padel Court 1", 1, 16], ["Padel Court 2", 3, 17]] as const) {
    await clearWalkin(V["Court 9 Arena"].courts[c], at(d, h));
    await db.slot.updateMany({ where: { courtId: V["Court 9 Arena"].courts[c], startsAt: at(d, h), status: "free" }, data: { status: "posted" } });
  }

  // MatchPlay-filled off-peak bookings at Court 9 Arena
  await game("Court 9 Arena", "Padel Court 2", at(1, 16), 2.0, 4.2, 4, tariq.id, take("padel", 4, 2.0, 4.2));
  await game("Court 9 Arena", "Padel Court 1", at(2, 15), 2.0, 4.2, 4, tariq.id, take("padel", 4, 2.0, 4.2));
  await game("Court 9 Arena", "Futsal Pitch", at(4, 16), 1.5, 4.5, 10, tariq.id, take("futsal", 10, 1.5, 4.5));
  // 12 — full & confirmed padel (tomorrow 9 PM)
  const full = await game("Padel Republic", "Court B", at(1, 21), 2.8, 4.2, 4, owners[1].id, take("padel", 4, 2.8, 4.2));
  // 13 — badminton doubles, confirmed
  await game("Seaview Sports Complex", "Badminton A", at(2, 19), 1.0, 3.0, 4, owners[4].id, take("badminton", 4, 1.0, 3.0));

  // Hamza's upcoming games (today): H1 padel 7 PM (result flow), H2 futsal 11 PM (fair teams / late cancel)
  const h1 = await game("Padel Republic", "Court C", at(0, 19), 2.8, 4.0, 4, hamza.id, [hamza.id, ...take("padel", 3, 2.9, 3.9)]);
  // H2 is hosted by another player (so Hamza can show a late cancel); H1 is Hamza's own game
  const h2 = await game("Seaview Sports Complex", "Grand Pitch", at(0, 22), 1.8, 3.6, 10, owners[4].id, [...take("futsal", 9, 1.8, 3.6), hamza.id]);
  void full; void h1; void h2;

  // ---------- History: past completed games + rating history ----------
  // a stretch of rating history for Hamza (padel) and others, oldest → newest
  const hist = async (userId: number, slug: string, path: number[]) => {
    for (let i = 1; i < path.length; i++)
      await db.ratingHistory.create({ data: { userId, sportId: sports[slug].id, oldRating: path[i - 1], newRating: path[i], createdAt: new Date(DEMO_NOW.getTime() - (path.length - i) * 4 * 864e5) } });
  };
  await hist(hamza.id, "padel", [2.9, 3.0, 3.05, 3.13, 3.08, 3.17, 3.25, 3.22, 3.31, 3.36, 3.4]);
  await hist(hamza.id, "futsal", [2.4, 2.45, 2.5, 2.47, 2.55, 2.6]);
  await hist(hamza.id, "badminton", [1.5, 1.58, 1.65, 1.7, 1.8]);
  for (const sl of slugs3) for (const r of rated[sl].slice(1, 9)) {
    const d = (rand() - 0.4) * 0.25;
    await hist(r.id, sl, [clampRating(r.rating - d * 2), clampRating(r.rating - d), r.rating]);
  }
  // past completed games with results (some include Hamza)
  const past = [
    { v: "Padel Republic", c: "Center Court", d: -2, h: 20, slug: "padel", sa: 2, sb: 1, hamza: true, win: true },
    { v: "Court 9 Arena", c: "Padel Court 1", d: -5, h: 16, slug: "padel", sa: 2, sb: 0, hamza: true, win: true },
    { v: "Seaview Sports Complex", c: "Padel Court", d: -9, h: 19, slug: "padel", sa: 1, sb: 2, hamza: true, win: false },
    { v: "Kick-Off Futsal Park", c: "Pitch 2", d: -3, h: 22, slug: "futsal", sa: 6, sb: 4, hamza: true, win: true },
    { v: "Seaview Sports Complex", c: "Grand Pitch", d: -8, h: 21, slug: "futsal", sa: 3, sb: 5, hamza: true, win: false },
    { v: "Smash Sports Club", c: "Badminton 2", d: -6, h: 18, slug: "badminton", sa: 2, sb: 1, hamza: true, win: true },
    { v: "Padel Republic", c: "Court B", d: -4, h: 19, slug: "padel", sa: 2, sb: 1, hamza: false, win: true },
    { v: "Court 9 Arena", c: "Futsal Pitch", d: -1, h: 16, slug: "futsal", sa: 7, sb: 7, hamza: false, win: true },
  ];
  for (const p of past) {
    const cap = p.slug === "futsal" ? 10 : 4;
    const courtId = V[p.v].courts[p.c];
    const court = await db.court.findUniqueOrThrow({ where: { id: courtId } });
    const start = at(p.d, p.h);
    const slot = await db.slot.create({ data: { courtId, startsAt: start, endsAt: new Date(start.getTime() + 36e5), isPeak: isPeakHour(start), status: "booked" } });
    const ids = p.hamza ? [hamza.id, ...pool(p.slug, 1, 5, [hamza.id]).slice(0, cap - 1)] : pool(p.slug, 1, 5).slice(0, cap);
    const g = await db.game.create({ data: { sportId: sports[p.slug].id, venueId: court.venueId, courtId, slotId: slot.id, creatorId: ids[0], startsAt: start, minRating: 1, maxRating: 5, capacity: cap, pricePerPlayer: Math.ceil(court.pricePerHour / cap), status: "completed" } });
    let idx = 0;
    for (const u of ids) {
      // Hamza is first in the list: put his side on whichever team makes `win` true
      const first = (p.sa >= p.sb) === p.win ? "A" : "B";
      const team = idx % 2 === 0 ? first : first === "A" ? "B" : "A";
      await db.gamePlayer.create({ data: { gameId: g.id, userId: u, team, paymentStatus: AT_COURT, attended: true } });
      idx++;
    }
    await db.booking.create({ data: { slotId: slot.id, gameId: g.id, source: "MATCHPLAY", amount: g.pricePerPlayer * cap } });
    await db.result.create({ data: { gameId: g.id, scoreAForA: p.sa, scoreBForA: p.sb, scoreAForB: p.sa, scoreBForB: p.sb, scoreA: p.sa, scoreB: p.sb, confirmed: true } });
  }
  // ---------- Subscription fees (revenue streams) ----------
  for (const p of players.filter((x) => x.plusActive)) await db.fee.create({ data: { amount: A.playerSubscription, type: "PLUS", createdAt: at(-3, 12) } });
  for (const v of vdefs.filter((x) => x.pro)) await db.fee.create({ data: { venueId: V[v.name].id, amount: A.venuePro, type: "PRO", createdAt: at(-5, 12) } });

  // Hamza: 25 past games (24 attended) + 2 upcoming = 96% reliable
  await db.user.update({ where: { id: hamza.id }, data: { relJoined: 27, relAttended: 26 } });
  // sign-in accounts: firstname.lastname@matchplay.test, plus short ones for the three demo logins
  const passwordHash = hashPassword(DEMO_PASSWORD);
  const short: Record<string, string> = { "Hamza Siddiqui": "hamza", "Tariq Mehmood": "tariq", "MatchPlay Admin": "admin" };
  for (const u of await db.user.findMany()) {
    const handle = short[u.name] ?? u.name.toLowerCase().replace(/\s+/g, ".");
    await db.user.update({ where: { id: u.id }, data: { email: `${handle}@matchplay.test`, passwordHash } });
  }
  void tierFor;
  const counts = { users: await db.user.count(), games: await db.game.count(), slots: await db.slot.count() };
  console.log("Seeded MatchPlay demo:", counts, "· demo clock:", DEMO_NOW.toISOString());
}

main().then(() => db.$disconnect()).catch((e) => { console.error(e); process.exit(1); });
