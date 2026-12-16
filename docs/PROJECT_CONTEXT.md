# MatchPlay: project context

Current state as of **11 December 2026** (last commit `17342d9`, pushed to `origin/main`). Read this first when picking the project up again.

`MatchPlay_Context.md` in this folder is the **original brief**. Where the two differ, this file describes what actually exists.

---

## 1. The product

**MatchPlay** ("Find your game") is a skill-based matchmaking and court-booking website for sport in **Karachi, Pakistan**.

Players join open games that match their level, area and time, and prepay their share. When a game is full the court is booked automatically. Confirmed results update ratings, so later matches are fairer.

It started as a demo for a university entrepreneurship evaluation and is now being prepared to go live on Render. **Payments are real but manual:** transfer to a JazzCash account, WhatsApp screenshot, admin approval.

### Problems it solves
1. Small WhatsApp networks: nobody to call when someone drops out.
2. No trusted skill level, so games are lopsided.
3. No-shows cost nothing because nobody pays upfront.

### Revenue model
1. 10% fee on off-peak bookings MatchPlay brings to a venue.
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

**Admin players page:** search by name, email or phone, filter by Plus state, and open a player to see every Plus and game payment: when it was requested and decided (real time, not the demo clock), its status, and for Plus the end date it bought. Payments decided before 12 December have no decided date, and player-withdrawn Plus requests from before then show as "Not received".

**Hidden date editor:** `/admin/edit-dates` (admin only, not in the nav, not linked anywhere). It opens on a list of every venue owner and player, in two groups (with an optional filter by name, email, phone or venue); click one to change their account-created date and each payment's made/decided dates, in Karachi time. No future dates; a payment cannot be decided before it was made. Every change is stored in `DateEdit` (old and new value, which admin) and shown as a change log on that page. Changing dates moves the Signups chart and history tables but not Plus end dates.

**Admin signups page:** counts only players who used the public sign-up form (`User.selfSignup`), so it starts at zero at launch. Venue owners and seeded demo players are not counted.

---

## 3. How the core rules work

- **Sports are templates** (rows in `Sport`): Padel, Futsal, Badminton, Box Cricket. Admin can add more.
- **Ratings:** per sport, 1.0 to 5.0. Elo-style on team averages, K = 0.08 (0.16 for the first 2 games). Tiers: Bronze 1.0–2.4, Silver 2.5–3.2, Gold 3.3–4.0, Platinum 4.1–5.0. New players are hidden from leaderboards until 2 confirmed games.
- **Teams:** snake draft by rating, then swaps to shrink the average gap.
- **Payments:** share = court price ÷ players, rounded up. The player holds a spot (payment `pending`), transfers to the account in `PAY_TO` (`lib/assumptions.ts`) and WhatsApps the screenshot with reference `MP-<id>`. Admin ▸ Payments approves (`paid`) or rejects (`rejected`, spot freed). Refunds become `refund_due` until the admin sends them by hand. Plus and Pro work the same way.
- **Joining closes** 3 hours before start for games that are still open.
- **Unfilled games** are cancelled 3 hours before start by `sweepUnfilled`, which runs whenever any player page or Admin ▸ Payments is loaded (no cron). Everyone in them becomes `refund_due`. Full games with unchecked payments wait until start time.
- **Cancellation:** 12 hours or more before start is a full refund; later than that the share is forfeited to the venue.
- **Auto-booking:** the last paid spot flips the game to Confirmed and books the slot. Safe against two people paying for the last spot at once.
- **Peak** is 6 PM onwards. The 10% fee applies only off-peak.
- **Slots:** hourly, 3 PM to 11 PM, created 7 days ahead and topped up when the venue calendar or player create page is opened.
- **Results:** open 1 hour after start. Matching scores update ratings; different scores mark the game disputed.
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
| `app/api/cron/sweep` | Cancels and refunds unfilled games; **not scheduled**, needs `CRON_SECRET`; left over from the removed cron job |
| `components/TransferDetails.tsx` | The "send Rs X by JazzCash, WhatsApp the screenshot" box used by every checkout |
| `prisma/migrations` | `init`, `venue_approval` (`Venue.approved`), `plus_expiry` (`User.plusUntil`), `payment_history` (`Payment.decidedAt`, `Payment.coversUntil`), `date_edits` (`DateEdit` log) |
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
- [x] Rating, team balancing, prepayment, forfeit and auto-booking logic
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
- [x] 17 unit tests passing and type check clean (re-run 11 December)

Tested locally in the browser, not on Render.

---

## 8. Not done / known problems

**Fix before real users**
- **A player can confirm their own result.** The "They agree / They disagree" buttons were a demo stand-in for the other team and still work with `DEMO_MODE=false`. One player can enter a score, press "They agree" and change everyone's ratings.

**Needed before taking real money**
- No payment gateway: every payment and refund is checked or sent by hand.
- A held spot with no payment stays held until the admin rejects it.
- Admin is not notified of new payments; check Admin ▸ Payments often.
- Forfeited shares and venue payouts are not tracked as money to send to venues.
- Venue Pro never expires once approved (Plus does).
- `PAY_TO` in `lib/assumptions.ts` is a personal JazzCash number; check it is the right account before launch.

**Missing**
- Password reset, email verification, sign-in rate limiting
- Notifications (admin is not told when a venue signs up)
- Resolving disputed results
- Editing or deleting courts; more than one venue per owner

**Leftovers in code**
- `app/api/cron/sweep/route.ts` comment still says a Render cron job calls it every 15 minutes.
- `isCardValidPin` in `lib/payments.ts` is unused (from the old mock PIN checkout).
- Admin ▸ Payments still labels non-JazzCash payments "Easypaisa" (only matters for old rows).
