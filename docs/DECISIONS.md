# Decisions

Ambiguities in the brief, resolved with the simplest option that supports the demo walkthrough.

- **Demo clock.** The app uses a virtual "now" (seed day, 2:00 PM Karachi) plus an offset advanced by *Simulate time*. It does not follow the wall clock, so the demo is the same whenever it is run. Seeded games are relative to that day.
- **Prisma 6** (not 7). The database is PostgreSQL (originally SQLite). Enum-like fields and `tierBands` stay plain strings.
- **Payments are immediate.** A player is only seated after the (mock) payment succeeds, so `GamePlayer` rows exist only for paid players. `pending` is kept in the schema but unused by the UI.
- **Late cancel after a game is confirmed.** The share is forfeited to the venue, the spot reopens, teams are cleared and rebalanced when the spot is refilled. The court stays booked because the forfeited share covers it.
- **Unfilled games** are cancelled and fully refunded `fillCutoffHours` (3h) before start, evaluated when time is advanced.
- **Result entry** opens 1 hour after the start time. Each side enters the score from its own perspective. Matching scores confirm and update ratings; different scores mark the game `disputed` with ratings on hold. "They agree / disagree" buttons stand in for the other side in the demo.
- **Rating maths.** Elo on team averages, expected score `1/(1+10^((b-a)/1.6))`, K = 0.08 (0.16 while provisional: fewer than 2 games). Clamped to 1.0–5.0.
- **Provisional players** are hidden from leaderboards until 2 confirmed games.
- **Reliability** is `relAttended / relJoined` stored on the user (seeded history plus live updates), rather than reconstructing it from 25+ fake past games.
- **Fee records.** MatchPlay's 10% is recorded when a game auto-books on an off-peak slot (`peak = 6 PM or later`). Plus and Pro purchases write `PLUS` / `PRO` fee rows, so the admin dashboard is live.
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
- **Only players can sign up.** Venue and admin accounts are provisioned.
- **Concurrency:** joining a game runs in a Serializable transaction, and flipping a game to Confirmed is a single conditional update, so two simultaneous last-spot payments cannot double-book or overfill.
- **Unfilled-game cleanup** moved from the demo clock into `sweepUnfilled`, called by a Render cron job through `/api/cron/sweep` (bearer secret).
- **Sign-in and sign-up** are one screen with no demo shortcuts; the "how we earn" section was removed from sign-in (the numbers remain on the admin dashboard).
