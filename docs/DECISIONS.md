# Decisions

Ambiguities in the brief, resolved with the simplest option that supports the demo walkthrough.

- **Demo clock.** The app uses a virtual "now" (seed day, 2:00 PM Karachi) plus an offset advanced by *Simulate time*. It does not follow the wall clock, so the demo is the same whenever it is run. Seeded games are relative to that day.
- **Prisma 6** (not 7). The database is PostgreSQL (originally SQLite). Enum-like fields and `tierBands` stay plain strings.
- **Players host games and collect the money** (17 December 2026, later the same day as the change below). Venues only post slots; a player creates the game on one, enters a wallet, account number and WhatsApp number, and collects each joiner's share. The host confirms payments and can remove players who don't pay (no reliability penalty for the removed player, since hosts could misuse it). Join-to-confirm is still "full = court booked"; payment status does not hold up the booking. Venue games that already had players before the change were left running but are hidden from Find a game.
- **Players pay the venue at the court** (17 December 2026; replaced pre-paying shares by manual JazzCash transfer). Superseded by player hosts above, but MatchPlay still never holds game money. Joining takes the spot immediately, the full game books the court, and MatchPlay never holds court money. As a result the 10% off-peak fee is no longer recorded. Plus and Venue Pro are still paid by manual transfer and approved by the admin.
- **Late cancel** (inside 12 hours): the spot reopens and teams are cleared until it refills; the court stays booked. The join still counts in reliability, so the score drops. No money changes hands.
- **Unfilled games** are cancelled and the slot freed `fillCutoffHours` (3h) before start, evaluated whenever a player page or Admin ▸ Payments loads (and when demo time is advanced).
- **Result entry** opens 1 hour after the start time. Each side enters the score from its own perspective. Matching scores confirm and update ratings; different scores mark the game `disputed` with ratings on hold. The demo "They agree / disagree" buttons were removed on 17 Dec: someone from the other team signs in and enters the score.
- **Rating maths.** Elo on team averages, expected score `1/(1+10^((b-a)/1.6))`, K = 0.08 (0.16 while provisional: fewer than 2 games). Clamped to 1.0–5.0.
- **Provisional players** are hidden from leaderboards until 2 confirmed games.
- **Reliability** is `relAttended / relJoined` stored on the user (seeded history plus live updates), rather than reconstructing it from 25+ fake past games.
- **Fee records.** Plus and Pro purchases write `PLUS` / `PRO` fee rows, so the admin dashboard is live. (Off-peak `OFFPEAK_10` rows were written until 17 Dec.)
- **Opening hours.** Slots run 3 PM until 2 AM. Peak is 6 PM to 2 AM. The venue calendar shows the midnight and 1 AM slots under the evening they belong to.
- **Venue "Pays for itself after ~2 filled off-peak hours"** = Pro price ÷ an assumed Rs 2,500 margin per filled off-peak hour (placeholder in `lib/assumptions.ts`).
- **Fonts.** System font stack, so the app works fully offline (no Google Fonts).
- **Icons** are inline SVG; no icon library was added. Dependencies are exactly the brief's stack (Next, Tailwind, Prisma, Recharts, Vitest) plus `tsx` to run the seed script.
- shadcn/ui was not used; the few components needed are small and in `components/`.

## Redesign (December 2026)

- **Real sign-in replaces the "Demo as" switcher** (requested; overrides the brief's "no real auth"). Passwords are hashed with Node's scrypt, sessions are random tokens in the database with an httpOnly cookie. Pages and server actions check the role. It is demo-grade: no rate limiting, no sign-up or password reset, and the demo password is shown to the browser so the sign-in page can fill it in.
- **Phone-frame view removed** (requested). All three roles are a responsive website; this overrides the brief's phone-view toggle.
- **Visual direction:** "court markings" (see `DESIGN.md`), replacing the brief's navy and electric green, following the avoid-ai-design skill.

## PostgreSQL and Render (December 2026)

- **Switched SQLite to PostgreSQL** with a SQL migration in `prisma/migrations`. Production runs `prisma migrate deploy` on start; nothing uses `db push`.
- **Demo mode flag** (`DEMO_MODE`). Off in production: real clock, no Demo menu, the demo actions throw, and the seed script refuses to run because it truncates every table.
- **`prisma/bootstrap.ts`** is the production setup: sport templates plus the first admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD`. It never deletes anything.
- **Signups count** is `User.selfSignup = true` (set only by the public sign-up form). Seeded players are not counted, so it starts at zero and a demo reseed also resets it to zero.
- **Players and venue owners can sign up**; venues stay hidden until an admin approves them. Admin accounts are provisioned.
- **Concurrency:** joining a game runs in a Serializable transaction, and flipping a game to Confirmed is a single conditional update, so two simultaneous last-spot payments cannot double-book or overfill.
- **Unfilled-game cleanup** moved from the demo clock into `sweepUnfilled`. The Render cron job was later removed; it now runs on page loads. `/api/cron/sweep` still exists but nothing calls it.
- **Sign-in and sign-up** are one screen with no demo shortcuts; the "how we earn" section was removed from sign-in (the numbers remain on the admin dashboard).
