# MatchPlay: project context

Current state as of **17 December 2026** (last pushed commit `a394583` on `origin/main`). Read this first when picking the project up again.

`MatchPlay_Context.md` in this folder is the **original brief**. Where the two differ, this file describes what actually exists.

---

## 1. The product

**MatchPlay** ("Find your game") is a skill-based matchmaking and court-booking website for sport in **Karachi, Pakistan**.

Players join open games that match their level, area and time. Games are **hosted by players** (since 17 Dec): the host picks a free or venue-posted slot and enters a wallet (JazzCash or Easypaisa), account number and WhatsApp number. Players who join send their share to the host and WhatsApp the screenshot; the host marks each payment received or removes the player. The host pays the venue. MatchPlay never holds game money. When a game is full the court is booked automatically. Confirmed results update ratings, so later matches are fairer.

It started as a demo for a university entrepreneurship evaluation and is now being prepared to go live on Render. **Subscription payments are real but manual** (Plus and Venue Pro only): transfer to a JazzCash account, WhatsApp screenshot, admin approval. Court money never passes through MatchPlay.

### Problems it solves
1. Small WhatsApp networks: nobody to call when someone drops out.
2. No trusted skill level, so games are lopsided.
3. No-shows cost nothing. MatchPlay answers this with the public reliability score (late cancels count against it), not with pre-payment.

### Revenue model
1. ~~10% fee on off-peak bookings~~: **no longer collected**, because players now pay venues directly. No `OFFPEAK_10` fees are written any more. The admin revenue calculator (`components/RevenueCalculator.tsx`, `year1Revenue` in `lib/assumptions.ts`) still includes it in its projection.
2. Venue Pro subscription: Rs 5,000/month (placeholder). Approved by the admin like any payment; once on, it **never expires** (there is no `proUntil`).
3. MatchPlay Plus for players: Rs 700 for 30 days, or Rs 70 for 3 days (internally still called the "trial": plan id `trial`, `A.plusTrialPrice`). No auto-renewal; approved by the admin like any payment. Expiry is `User.plusUntil`; unused days carry over when buying again (`plusEndsAt` in `lib/payments.ts`). The 3-day plan can be bought again whenever Plus is not active ("Subscribe again"); while it is active, checkout sends the player back to the Plus page. A player with an unpaid request can press "Change plan" to withdraw it. **Testing phase: only the 3-day plan can be bought**; both plans are shown but the monthly one says "Coming soon" until `PLUS_MONTH_OPEN` in `lib/assumptions.ts` is `true`.

All business numbers and rules are in `lib/assumptions.ts`. Many are placeholders and are labelled as assumptions in the app.

---

## 2. Users and what they can do

One responsive website. Visitors see a public landing page at `/` with Sign in and Sign up at the top right (`/login`, `/signup`). The account signed in with decides which interface opens.

| Role | How the account is made | Pages |
|---|---|---|
| Player | Signs up at `/signup` | home, games, create, my-games, leaderboard, profile, plus, onboarding |
| Venue owner | Signs up at `/signup` ("I run a venue"); needs admin approval | `/venue/` dashboard, courts, calendar, pro |
| Admin | Created on first start from `ADMIN_EMAIL` and `ADMIN_PASSWORD` | `/admin/` revenue, signups, payments, players, venues, sports |

**Venue approval:** a new venue can add courts straight away but is hidden from players and cannot post slots until approved. Admin can Approve, Suspend, or Reject (reject deletes the pending venue and its owner's account).

**Admin players page:** search by name, email or phone, filter by Plus state, and open a player to see every Plus and game payment: when it was requested and decided (real time, not the demo clock), its status, and for Plus the end date it bought. "Total paid" counts approved Plus payments only; old game pre-payments are listed separately and not counted, and payments waiting for approval are shown next to the total (17 Dec). Payments decided before 12 December have no decided date, and player-withdrawn Plus requests from before then show as "Not received".

**Hidden date editor:** `/admin/edit-dates` (admin only, not in the nav, not linked anywhere). It opens on a list of every venue owner and player, in two groups (with an optional filter by name, email, phone or venue); click one to change their account-created date and each payment's made/decided dates, in Karachi time. No future dates; a payment cannot be decided before it was made. Every change is stored in `DateEdit` (old and new value, which admin) and shown as a change log on that page. Changing dates moves the Signups chart and history tables but not Plus end dates.

**Admin signups page:** counts only players who used the public sign-up form (`User.selfSignup`), so it starts at zero at launch. Venue owners and seeded demo players are not counted.

---

## 3. How the core rules work

- **Sports are templates** (rows in `Sport`): Padel, Futsal, Badminton, Box Cricket. Admin can add more.
- **Ratings:** per sport, 1.0 to 5.0. Elo-style on team averages, K = 0.08 (0.16 for the first 2 games). Tiers: Bronze 1.0–2.4, Silver 2.5–3.2, Gold 3.3–4.0, Platinum 4.1–5.0. New players are hidden from leaderboards until 2 confirmed games.
- **Teams:** snake draft by rating, then swaps to shrink the average gap.
- **Hosts and game money:** share = court price ÷ players, rounded up. `createGame` needs `host` details (stored on `Game.hostWallet/hostAccount/hostWhatsapp`, numbers as `03XXXXXXXXX`, helpers in `lib/wallet.ts`) and puts the host in the game (`GamePlayer.paymentStatus = "host"`). `joinGame` takes the spot straight away with status `pending`; the host's `hostMarkPaid` sets `paid`, `hostRemovePlayer` removes the player (no reliability penalty; spot reopens; only before start). The host cannot leave their own game. The host's numbers are shown only to players who have joined. Old games from before this use `at_court`.
- **Venues post slots, not games:** "Post slot" sets `Slot.status = "posted"` (Unpost sets it back to `free`). Create a game lists posted slots first, labelled "posted by venue", then other free slots. Find a game and the Home feed show only games whose creator is a PLAYER (`Game.creator` relation).
- **Subscription payments (Plus, Pro):** the player or venue owner transfers to the account in `PAY_TO` (`lib/assumptions.ts`) and WhatsApps the screenshot with reference `MP-<id>`. Admin ▸ Payments approves (`paid`) or rejects (`rejected`). Old game payments, refunds owed and forfeits from before 17 Dec can still be handled there.
- **Joining closes** 3 hours before start for games that are still open.
- **Unfilled games** are cancelled 3 hours before start by `sweepUnfilled`, which runs whenever any player page or Admin ▸ Payments is loaded (no cron). The slot is freed. Full games left open from the old pay-first flow are booked by the same sweep.
- **Cancellation:** no money is involved. 12 hours or more before start, the join is not counted. Later than that, the join still counts, so the player's reliability score drops.
- **Auto-booking:** the last spot taken flips the game to Confirmed, balances teams and books the slot (Booking amount = the court price, paid at the court). Safe against two people taking the last spot at once.
- **Peak** is 6 PM until closing at 2 AM (`isPeakHour`); 3 PM to 6 PM is off-peak.
- **Slots:** hourly, 3 PM until 2 AM (last slot starts at 1 AM; `FIRST_HOUR`/`LAST_HOUR` in `lib/slots.ts`), created 7 days ahead and topped up when the venue calendar or player create page is opened.
- **Results:** open 1 hour after start. Each side enters the score; matching scores update ratings, different scores mark the game disputed. The demo "They agree / They disagree" buttons were removed (17 Dec), so the other team really has to enter its score.
- **Reliability:** games attended ÷ games joined.

---

## 4. Tech

- Next.js 15 (App Router), TypeScript, React 19, Tailwind v4
- Prisma 6 with **PostgreSQL**; changes go through SQL migrations in `prisma/migrations`
- Recharts, Vitest, `tsx`
- Own sign-in: scrypt password hashes, database sessions, httpOnly cookie; every page and action checks the role
- Timezone Asia/Karachi, money in whole rupees

### Where things are
| Path | Contents |
|---|---|
| `app/actions.ts` | All server actions |
| `app/(player)`, `app/venue`, `app/admin` | Pages per role |
| `app/api/health` | Health check (also checks the database) |
| `app/api/cron/sweep` | Cancels unfilled games; **not scheduled**, needs `CRON_SECRET`; left over from the removed cron job |
| `components/TransferDetails.tsx` | The "send Rs X by JazzCash, WhatsApp the screenshot" box used by every checkout |
| `prisma/migrations` | `init`, `venue_approval` (`Venue.approved`), `plus_expiry` (`User.plusUntil`), `payment_history` (`Payment.decidedAt`, `Payment.coversUntil`), `date_edits` (`DateEdit` log), `player_hosts` (host wallet fields, `Game.creatorId` foreign key, empty venue games turned into posted slots, duplicate slot clean-up) |
| `components/` | Shared UI |
| `lib/` | `booking`, `rating`, `balance`, `payments`, `slots`, `auth`, `demo`, `assumptions` |
| `prisma/seed.ts` | Demo data; **wipes every table**; only runs when `DEMO_MODE=true` |
| `prisma/bootstrap.ts` | Production setup: sports and first admin; deletes nothing |
| `docs/DESIGN.md` | Visual direction ("court markings") |
| `docs/DECISIONS.md` | Why things were decided |

### Design
Court blue `#1B55B8`, ball yellow `#DCEF3C`, turf `#1D7047`, clay `#B4451F`, sand `#855F00`. Condensed headings, a court-diagram motif, no emoji or gradients. Sign-in is a single screen.

---

## 5. Running it

Needs PostgreSQL. Copy `.env.example` to `.env` and set `DATABASE_URL`.

```bash
npm install
npm run db:deploy
npm run seed      # demo data; needs DEMO_MODE=true
npm run dev
npm test
```

`DEMO_MODE=true` gives a fixed demo clock, a Demo menu (skip time, reset data) and allows seeding. Demo logins are described in `README.md`.

---

## 6. Deployment

- Code is on GitHub, branch `main`.
- `render.yaml` defines a free web service and a free Postgres, both in Singapore. There is no cron job.
- Start command: migrate, bootstrap, then `next start`.
- `DEMO_MODE` is `false`; `ADMIN_EMAIL` and `ADMIN_PASSWORD` (12+ characters) are entered in Render.

**Status: not yet confirmed working.** The first deploy failed with `P1001: Can't reach database server` because the database had no region set and did not match the Singapore web service. `render.yaml` is fixed and pushed. The old database has to be deleted in Render and recreated by a Blueprint sync. Nothing in the repo records a successful deploy since; three feature commits (landing page, manual payments, Plus plans) have been pushed on top. **Update this line once the Render deploy is confirmed.**

Free plan limits: the database expires after 30 days; the web service sleeps when idle (data is not lost by sleeping).

---

## 7. Done

- [x] All player, venue and admin screens from the original brief
- [x] Rating, team balancing, cancellation and auto-booking logic
- [x] Redesign to three roles on one website (phone-frame view and user switcher removed)
- [x] Real sign-in and player sign-up
- [x] SQLite to PostgreSQL, with migrations
- [x] Render Blueprint, health check, production bootstrap, demo-mode flag
- [x] Admin signups page
- [x] Venue sign-up, admin approval, venue court management
- [x] Cron job removed from the Render setup
- [x] Public landing page at `/`, sign-in moved to `/login` (8 Dec)
- [x] Mock wallet checkout replaced by manual JazzCash transfer + WhatsApp proof + Admin ▸ Payments approval, including refunds owed (8 Dec)
- [x] JazzCash only (Easypaisa removed from checkout); Plus nav item highlighted (8 Dec)
- [x] Plus trial and monthly plans with expiry; monthly shown as "Coming soon"; unpaid request can be changed (8–9 Dec)
- [x] 3-day Plus plan can be bought again after Plus ends; venue owners added to the hidden date editor (16 Dec)
- [x] More Karachi areas in sign-up and filters (12, including Gulistan-e-Johar) (12 Dec)
- [x] Players see when Plus ends (Home banner 3 days before and 14 days after, Home card, Profile, Plus page with their Plus payments); Admin ▸ Players lists every player with Plus status and opens each player's subscription and payment history (12 Dec)
- [x] Player hosts: venues post slots, Create a game shows them first, Find a game shows only player-hosted games, host wallet + WhatsApp details, joiners pay the host, host marks paid or removes; fixed duplicate after-midnight slots on day 7 (17 Dec)
- [x] Players pay at the court: pre-paying for games removed, joining is instant, venue dashboard and admin revenue no longer show prepaid money or the 10% fee; demo agree/disagree buttons removed; court slots run until 2 AM (17 Dec)
- [x] 15 unit tests passing, type check and lint clean (re-run 17 December)

Tested locally in the browser, not on Render.

---

## 8. Not done / known problems

**Needed before taking real money**
- No payment gateway: every subscription payment is checked by hand.
- Admin is not notified of new payments; check Admin ▸ Payments often.
- Nothing stops a player who never pays at the court except the reliability score; MatchPlay has no record of whether the venue was paid.
- Venue Pro never expires once approved (Plus does).
- `PAY_TO` in `lib/assumptions.ts` is a personal JazzCash number; check it is the right account before launch.

**Missing**
- Password reset, email verification, sign-in rate limiting
- Notifications (admin is not told when a venue signs up)
- Resolving disputed results
- Editing or deleting courts; more than one venue per owner

**Leftovers in code**
- `app/api/cron/sweep/route.ts` comment still says a Render cron job calls it every 15 minutes.
- `Fee` type `OFFPEAK_10`, `A.offPeakFee` and the revenue calculator's off-peak line are left from the 10% fee model.
- Admin ▸ Payments still labels non-JazzCash payments "Easypaisa" (only matters for old rows).
