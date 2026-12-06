# MatchPlay: Project Context for Claude Code

> Read this file fully before writing any code. It is the single source of truth for what we are building, why, and in what order.

---

## 1. What we are building

**MatchPlay** is a skill-based matchmaking and court-booking platform for any sport in **Karachi, Pakistan**. Tagline: *"Find your game."*

Players join open games that match their skill level, area and time. Everyone prepays their share via JazzCash or Easypaisa. Once a game is full, the court is booked automatically. Results update ratings, so each next match is fairer.

**Purpose of this build:** a working **demo web app** for a university entrepreneurship mid-idea evaluation. It will be shown by plugging a laptop into a projector. It must look polished, run reliably offline-ish on localhost, and tell the story in a 3 to 5 minute walkthrough. It is a prototype, not production software.

---

## 2. Platform decision: responsive web app (PWA-ready)

Build a **mobile-first responsive web app**, not a native mobile app.

- Presented from a laptop to a projector with no emulator or phone-mirroring risk.
- Layouts are designed for phone width (390px) first, and also look good on a laptop.
- On desktop, offer a **"Phone view" toggle** that renders the player app inside a centered phone-sized frame (390 x 844) so the audience sees it as a mobile app.
- Add a web manifest so it can be "installed" on a phone later (PWA). No service-worker work needed for the demo.

---

## 3. Problem and value proposition (use in copy)

**Customer segments**
- **Players** (e.g. Hamza, 22, student, Clifton, plays 4 sports). Young, mobile-first, under 30.
- **Venue owners** (e.g. Tariq, 45, runs padel and futsal courts).

**Root problems**
1. Small networks (WhatsApp groups); nobody to call when someone drops out.
2. No trusted skill level; lopsided games.
3. No cost for no-shows; nobody pays upfront.

**Value proposition:** MatchPlay finds fair, full games in any sport and auto-books the court, with prepayment so no-shows pay.

**Pain relievers:** prepay (no-shows lose their share), verified skill tiers, open game pool, auto-split payments, automated bookings for venues, fills empty off-peak slots.

**Gain creators:** fair competitive games, ratings and city leaderboards, reliability score, one profile across all sports, guaranteed foot traffic for venues.

---

## 4. Revenue model (must be visible in the app and demo)

1. **10% fee** on off-peak bookings MatchPlay brings to venues.
2. **Venue Pro subscription** (placeholder: Rs 5,000/month). Pays for itself after about 2 filled off-peak hours.
3. **Player matchmaking subscription:** Rs 700/month, fixed.

Show these in: a player "MatchPlay Plus" screen (Rs 700/month), a venue "Pro" screen, and the admin revenue dashboard.

---

## 5. Users and roles

| Role | Purpose |
|---|---|
| **Player** | Rate, find games, join, prepay, play, confirm results, climb leaderboards |
| **Venue owner** | Manage courts and slots, see bookings and payouts, mark peak/off-peak |
| **Admin (demo only)** | Revenue dashboard, sport activation, view all data |

Auth for the demo: **no real auth.** Use a role/user switcher in the header ("Demo as: Hamza / Tariq / Admin"). Seed users are fixed.

---

## 6. Core features (MVP scope)

### 6.1 Onboarding and rating
- Player picks sports they play and answers a quick **self-assessment** (3 to 5 questions per sport) that outputs a starting rating.
- New players in a sport show **"NEW · 2 games to rank"** until two confirmed matches are played.

### 6.2 Sports as templates
Each sport is a config object, not new code. Fields: `name`, `teamSize`, `format` (e.g. `2v2`, `5v5`, `1v1`), `scoring` (`sets` or `goals`), `ratingScale`, `tierBands`, `minPlayersToActivate` (e.g. 40).

Seed sports:
- **Padel:** 2v2, scored by sets
- **Futsal:** 5v5, teams auto-balanced
- **Badminton:** 1v1 or 2v2, scored by sets
- **Box cricket:** 6v6, status "NEW" (shows community-unlock flow)

Adding a sport = adding a row of settings. Demonstrate this in the admin panel.

### 6.3 Ratings and tiers
- Per-sport rating on a **1.0 to 5.0** scale.
- Tiers (configurable): **Bronze** 1.0 to 2.4, **Silver** 2.5 to 3.2, **Gold** 3.3 to 4.0, **Platinum** 4.1 to 5.0.
- Rating updates **only after both sides confirm the result.**
- Use an Elo-style update (K around 0.08 on the 1 to 5 scale, bigger for provisional players). Expected score from the rating difference. Put this in `lib/rating.ts` with unit tests.
- Show **city leaderboards per sport**.

### 6.4 Game feed and matching
- Open games list filtered by sport, area, time and **skill fit** (default: within +/- 0.6 of the player's rating).
- Each game card: sport, venue, area, time, price per player, spots left, average rating, tier badge, "Fits your level" tag.
- **Create game** flow: sport, venue, slot, skill range, player count.
- Matching suggestion: "Games for you this week" sorted by skill fit then time.

### 6.5 Fair teams (team sports)
For futsal/cricket (and 2v2), when a game is full, **auto-split sign-ups into evenly matched teams**. Algorithm: sort by rating, then snake-draft, then try swaps to minimize the team-average difference. Implement in `lib/balance.ts` with tests. Show both teams and their average ratings.

### 6.6 Prepaid split payments (simulated)
- Each player pays their share upfront: `courtPrice / totalPlayers`.
- **Mock JazzCash / Easypaisa checkout** (fake screen, wallet choice, fake PIN/OTP step, success). **Do not integrate real payment APIs.**
- Payment states: `pending`, `paid`, `forfeited`, `refunded`.
- **No-show rule:** if a player cancels late (inside a cutoff, e.g. 12h before) or does not show, their share is `forfeited` (venue gets it, reliable players are protected). Cancel early means a full refund and the spot reopens.
- Show a clear "Your money is protected" explainer.

### 6.7 Auto-booking
- A game is **Open** until it has enough paid players. When the last spot is paid, the status becomes **Confirmed** and the court slot is booked automatically (slot marked `booked`, booking record created, venue notified).
- If a game does not fill by a cutoff, all payments are refunded and the slot is released.

### 6.8 Match result and confirmation
- After the game time, each side submits the score. If both agree, the result is **confirmed** and ratings update. If they disagree, status is `disputed` (flag it; no manual resolution needed for the demo).
- Add a **"Simulate time passing"** demo button so the presenter can skip ahead.

### 6.9 Reliability score
- `reliability = games attended / games joined` (shown as e.g. "96% reliable"). Late cancellations and no-shows lower it. Show on the profile and on player chips in game cards.

### 6.10 Venue dashboard
- Today's and upcoming bookings, court calendar with **peak vs off-peak** slots.
- Filled-by-MatchPlay vs walk-in.
- Revenue: prepaid total, MatchPlay 10% fee on off-peak, no-shows prevented.
- "Post an empty slot" action that creates an open game.
- Pro upsell panel: "Pays for itself after about 2 filled off-peak hours."

### 6.11 Admin and revenue dashboard
- Totals: players, venues, games, GMV.
- Revenue by stream: 10% off-peak fee, venue Pro, player subscriptions.
- Sport activation by area: progress bar toward the community unlock (e.g. 23 of 40 signed up for Box Cricket in Clifton).
- A simple "revenue model calculator" showing the placeholder assumptions (see section 10).

---

## 7. Screens (pages)

**Player (mobile-first)**
1. Welcome and role/user switcher
2. Onboarding: pick sports, self-assessment
3. Home: "Games for you", upcoming game, quick stats
4. Game feed with filters
5. Game detail: players, average rating, price, join and pay
6. Mock payment checkout (JazzCash / Easypaisa)
7. Create game
8. My games (upcoming, past) and result confirmation
9. Profile: per-sport rating cards (e.g. Padel GOLD 3.4, Futsal SILVER 2.6), reliability, history
10. Leaderboards (per sport)
11. MatchPlay Plus (Rs 700/month)

**Venue**
12. Venue dashboard (bookings, revenue)
13. Court calendar (peak/off-peak, post empty slot)
14. Venue Pro

**Admin**
15. Revenue dashboard
16. Sports and community unlocks (add a sport from a template)

---

## 8. Data model (Prisma, SQLite)

```
User        id, name, role(PLAYER|VENUE|ADMIN), area, phone, plusActive, createdAt
Sport       id, name, teamSize, format, scoring, minPlayersToActivate, tierBands(json)
PlayerSport id, userId, sportId, rating, gamesPlayed, provisional
Venue       id, ownerId, name, area, address, sports[], proActive
Court       id, venueId, sportId, name, pricePerHour
Slot        id, courtId, startsAt, endsAt, isPeak, status(free|held|booked)
Game        id, sportId, venueId, courtId, slotId, creatorId, startsAt,
            minRating, maxRating, capacity, pricePerPlayer,
            status(open|confirmed|cancelled|completed|disputed)
GamePlayer  id, gameId, userId, team(A|B|null), paymentStatus, attended
Payment     id, gameId, userId, amount, method(JAZZCASH|EASYPAISA),
            status(pending|paid|forfeited|refunded), createdAt
Result      id, gameId, scoreA, scoreB, submittedByA, submittedByB,
            confirmed, createdAt
Rating Hx   id, userId, sportId, gameId, oldRating, newRating, createdAt
Fee         id, venueId, gameId, amount, type(OFFPEAK_10|PRO|PLUS)
```

All money in **PKR** as integers (rupees).

---

## 9. Tech stack

- **Next.js** (App Router) + **TypeScript**
- **Tailwind CSS** (+ shadcn/ui components if helpful)
- **Prisma + SQLite** (single local file, no external services)
- Server actions or route handlers for mutations
- **Recharts** for dashboard charts
- **Vitest** for unit tests on `rating.ts`, `balance.ts` and the payment/forfeit logic
- Run with `npm run dev`; seed with `npm run seed`; reset with `npm run reset-demo`
- No external APIs, no real payments, no real SMS. It must work with no internet.

### Folder structure
```
/app
  /(player)/ home, games, games/[id], create, my-games, profile, leaderboard, plus
  /venue/ dashboard, calendar, pro
  /admin/ revenue, sports
  /api/ ...
/components   GameCard, TierBadge, RatingCard, PhoneFrame, PaymentSheet, ...
/lib          rating.ts, balance.ts, payments.ts, booking.ts, matching.ts, demo.ts
/prisma       schema.prisma, seed.ts
/docs         MatchPlay_Context.md
```

---

## 10. Revenue model placeholders (editable in code at `lib/assumptions.ts`)

| Assumption | Value |
|---|---|
| Padel court price | Rs 7,000/hr (from our research) |
| Spend per player per game | Rs 1,500 (placeholder) |
| Games per player per month | 2 (placeholder) |
| Off-peak share of bookings | 40% (placeholder) |
| Off-peak fee | 10% (our model) |
| Player subscription | Rs 700/month (our model) |
| Venue Pro | Rs 5,000/month (placeholder) |
| Players: Pakistan / Karachi | 1,000,000 / 150,000 (placeholders) |
| Year-1 SOM players | 4,500 (placeholder) |
| Year-1 partner venues | 15 venues x 3 courts (placeholder) |

Year-1 revenue (SOM) at these placeholders is about **Rs 25M** (off-peak fee about 13.5M, player subscription about 11.3M, venue Pro about 0.6M). Label placeholders clearly as assumptions in the UI.

---

## 11. Seed data (for a compelling demo)

- **Players:** Hamza (22, Clifton; Padel Gold 3.4, Futsal Silver 2.6, Badminton Bronze 1.8, Box Cricket NEW; 96% reliable), plus about 30 others with varied ratings, names and areas (Clifton, DHA, Gulshan, North Nazimabad, PECHS).
- **Venues:** 5 to 6 venues in Karachi with padel, futsal, badminton and box cricket courts; mix of premium and budget. Tariq owns "Court 9 Arena" (padel and futsal).
- **Games:** about 15 games over the next 7 days, some nearly full, one full and confirmed, one empty off-peak slot posted by Tariq.
- **History:** past completed games with rating history so profile charts have data.
- **Box Cricket:** 23 of 40 sign-ups in Clifton (to demo the community unlock).

---

## 12. Demo walkthrough (the app must support this story end to end)

1. **Problem:** Show Hamza's old way (WhatsApp mess). Optional intro slide inside the app.
2. **Rate:** Hamza's profile with per-sport ratings and tiers.
3. **Match:** Game feed filtered to Padel, Friday 8 PM, "Fits your level" game with 1 spot left.
4. **Prepay:** Hamza joins and pays his share through the mock JazzCash screen.
5. **Auto-book:** The last player pays, the game flips to Confirmed, and the court is booked automatically.
6. **Fair teams:** Show auto-balanced teams for a futsal game.
7. **Play and rate:** Click "Simulate time passing", submit and confirm the score, and watch the ratings update and leaderboard move.
8. **No-show:** Show a late cancellation forfeiting the payment, and the money protecting the others.
9. **Venue view:** Switch to Tariq: empty off-peak slot posted, bookings filled by MatchPlay, 10% fee, Pro pays for itself.
10. **Admin view:** Revenue streams and the Box Cricket community unlock.

Add a hidden "Demo controls" menu (reset data, simulate time, switch user) so the presenter can recover from any mistake.

---

## 13. Design guidelines

- **Mobile-first**, thumb-friendly, big tap targets, bottom navigation for the player app.
- Sporty, energetic but clean. Dark navy + electric green accent is a good starting point; tier colors for Bronze/Silver/Gold/Platinum.
- Rounded cards, clear hierarchy, tier badges, progress bars (spots filled, rating progress).
- Prices as **"Rs 1,750"** format. Times in 12-hour format, Karachi timezone (Asia/Karachi).
- Copy is short and friendly. Use the deck's wording: "Find your game", "Your money is protected".
- Must be readable on a projector: high contrast, nothing tiny.

---

## 14. Build order (do it in this sequence)

1. Scaffold Next.js + Tailwind + Prisma/SQLite; add the demo user switcher and phone-frame toggle.
2. Schema, migrations and seed script with all data from section 11.
3. `lib/rating.ts`, `lib/balance.ts`, `lib/payments.ts`, `lib/booking.ts` with Vitest tests.
4. Player flows: profile, game feed, game detail, join and mock payment, auto-booking.
5. Results, rating updates, leaderboards, reliability score.
6. Create game, my games, cancellation and forfeit rules.
7. Venue dashboard and calendar.
8. Admin revenue dashboard and sport templates/community unlock.
9. Demo controls, polish, empty and loading states, and a README with run steps.

After each step, run the app and tests, and fix errors before moving on.

---

## 15. Non-goals (do NOT build)

- Real JazzCash / Easypaisa integration, real auth, real SMS or push notifications
- Native iOS/Android apps
- Real maps, chat, or social feeds
- Multi-city support (Karachi only)
- Production hardening, scaling, or security work beyond basics

---

## 16. Acceptance criteria

- `npm install && npm run seed && npm run dev` runs the app with no external services.
- The full demo walkthrough (section 12) works without errors.
- Rating, balancing and payment-forfeit logic are covered by passing tests.
- All four sports work from the same template code (no sport-specific hardcoding).
- Works on a 390px phone view and on a 1920px projector screen.
- Placeholder numbers are labelled as assumptions.

---

## 17. Working agreements for Claude Code

- Ask before adding any dependency beyond the stack in section 9.
- Keep code simple and readable; this is a demo, so prefer clarity over cleverness.
- Keep all business constants in `lib/assumptions.ts`, not scattered in components.
- Commit in small steps after each build-order item.
- If something in this file is ambiguous, pick the simplest option that supports the demo walkthrough and note the decision in `docs/DECISIONS.md`.
