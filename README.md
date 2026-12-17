# MatchPlay · Find your game

Skill-based matchmaking and court booking for any sport in Karachi. Demo web app (mobile-first, PWA-ready).
Players host games on free or venue-posted slots and collect each share in their own JazzCash or Easypaisa wallet; others join, pay the host and WhatsApp the screenshot, the host confirms or removes them, the court is auto-booked when every spot is taken, and results update ratings. MatchPlay Plus and Venue Pro are paid by JazzCash transfer and approved by an admin.

## Run it locally

Needs Node 20+ and a PostgreSQL database (any local Postgres, or `docker run -e POSTGRES_PASSWORD=pw -p 5432:5432 postgres`).

```bash
cp .env.example .env     # then set DATABASE_URL to your Postgres
npm install
npm run db:deploy        # creates the tables
npm run seed             # loads the demo data (needs DEMO_MODE="true")
npm run dev              # http://localhost:3000
```

- `npm run reset-demo` – wipe and reseed (also in the app: Demo ▸ Reset demo data)
- `npm test` – Vitest unit tests (rating, fair teams, cancellation and Plus rules)
- No payment gateway or external APIs. Money is transferred by hand and approved under Admin ▸ Payments.

`DEMO_MODE="true"` turns on the demo clock, the Demo menu and the seed script. **Leave it off in production**; the seed script refuses to run without it because it wipes every table.

## Signing in and signing up

One website, three interfaces. `/` is the public landing page, sign-in is at `/login`, and the account decides which interface opens.

- **Players** create their own account at `/signup` (name, email, area, password), then rate themselves.
- **Venue owners** choose "I run a venue" at `/signup` (their details plus the venue's name and address) and can add courts straight away. The venue stays hidden from players until an admin approves it under **Admin ▸ Venues**.
- **The admin** account is provisioned, not self-service: set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (12+ characters); it is created on first start.
- **Admin ▸ Signups** shows total player signups, today, last 7 days, a 30-day chart, by area and the latest sign-ups. Only accounts made through the public sign-up page count, so the number starts at zero at launch. Seeded demo players are not counted.

Demo accounts (only exist after `npm run seed`), all with password `playdemo`: `hamza@matchplay.test` (player), `tariq@matchplay.test` (venue), `admin@matchplay.test` (admin). To show two roles at once use a private window.

## Demo walkthrough (about 4 minutes)

In demo mode the **Demo** menu (top right) skips time ahead and resets the data.

1. **Problem** – the sign-in page shows the WhatsApp mess and the three revenue streams.
2. **Rate** – sign in as the player ▸ Profile: Padel Gold 3.4, Futsal Silver 2.6, Badminton Bronze 1.8, Box Cricket new.
3. **Match** – Find a game ▸ Padel ▸ *Friday 8:00 PM, Court 9 Arena* (1 spot left, "Fits your level").
4. **Join and pay the host** – *Join game*. The host's wallet number and a WhatsApp button appear. Sign in as the host (named on the game page) to see *Payment received* and *Remove*.
5. **Auto-book** – you were the last spot: the game flips to Confirmed, the court is booked, teams are balanced.
6. **Fair teams** – Home or My games ▸ today's 10 PM futsal (two balanced teams).
7. **Play and rate** – Demo ▸ *Skip ahead 6 hours*, open today's 7 PM padel, enter the score from your side. Then sign in as one of the opposing players (seeded players sign in as `firstname.lastname@matchplay.test`, password as above) and enter the same score; ratings update. Check the leaderboard.
8. **No-show** – open the futsal game ▸ *Cancel my spot*: inside the 12-hour cutoff the spot reopens and reliability drops.
9. **Host a game** – Create a game: Court 9 Arena's posted slots come first. Enter a wallet, account number and WhatsApp number.
10. **Venue** – sign out, sign in as the venue owner: dashboard, court calendar ("Post slot" offers a slot to hosts, "Unpost" takes it back), Venue Pro.
11. **Admin** – sign out, sign in as admin: revenue streams, Box Cricket unlock, calculator, add a sport.

Made a mistake mid-demo? Demo ▸ **Reset demo data** (you stay signed in).

## Where things live

| Path | What |
|---|---|
| `lib/assumptions.ts` | every business constant (prices, fees, cutoffs, placeholders) |
| `lib/rating.ts` · `balance.ts` · `payments.ts` | pure logic, unit-tested in `tests/` |
| `lib/booking.ts` | join, auto-booking, cancel, results, ratings, time-skip |
| `prisma/schema.prisma` · `migrations/` · `seed.ts` · `bootstrap.ts` | data model, SQL migrations, demo data, safe first-run setup |
| `render.yaml` · `DEPLOY.md` | Render deployment |
| `app/(player)` · `app/venue` · `app/admin` | the three roles |
| `lib/auth.ts` · `components/AppShell.tsx` | sign-in, role checks, shared website shell |
| `docs/` | context brief, `DESIGN.md`, `DECISIONS.md` |

Sports are config rows (`Sport` table). Adding one needs no code: Admin ▸ Sports & unlocks.
