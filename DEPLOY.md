# Deploying MatchPlay on Render

The repo includes a Blueprint (`render.yaml`): one web service, one PostgreSQL database, one cron job.

## Steps
1. Push this folder to a GitHub repository (it is not a git repo yet: `git init`, commit, push).
2. In Render: **New ▸ Blueprint**, pick the repository. Render reads `render.yaml`.
3. When asked, enter:
   - `ADMIN_EMAIL` – the first admin's email
   - `ADMIN_PASSWORD` – at least 12 characters
4. Apply. The first deploy builds the app, then on start it runs the database migrations and creates the sport templates and the admin account (safe to repeat on every restart).
5. Open the service URL and sign in with the admin account. Players use **Create a player account**.

## What is configured
| Setting | Value |
|---|---|
| Build | `npm ci --include=dev && npm run build` |
| Start | `npm run start:render` (migrate ▸ bootstrap ▸ `next start`) |
| Health check | `/api/health` (also checks the database) |
| `DATABASE_URL` | linked to the Render database |
| `DEMO_MODE` | `false` (real clock, no Demo menu, seed script blocked) |
| `CRON_SECRET` | generated; used by the cron job |
| Region | Singapore (closest to Karachi). Keep the database in the same region |

## Things to know before going live
- **Free database plans expire after 30 days.** Use a paid Postgres plan for a real launch.
- **The cron job** (every 15 minutes) cancels and refunds games that did not fill before the cutoff. Cron jobs are a paid Render feature; delete the `matchplay-sweep` block from `render.yaml` to skip it, but then unfilled games are never auto-cancelled.
- **Free web services sleep** after inactivity and take about a minute to wake. Use a paid plan for launch day.
- **Loading demo data on Render** (for a presentation): set `DEMO_MODE=true` on the service, open **Shell**, run `npm run seed`. This wipes every table. Never do this on a database holding real players.
- **Payments are simulated.** JazzCash and Easypaisa are not connected. Do not take real money until they are.
- **Not built yet:** password reset, email verification, rate limiting on sign-in and sign-up, venue-owner self sign-up, backups beyond Render's own.
