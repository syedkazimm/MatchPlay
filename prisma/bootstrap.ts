/**
 * Safe, repeatable first-run setup for a real deployment. Never deletes anything.
 *  - creates the sport templates if there are none
 *  - creates the first admin account from ADMIN_EMAIL / ADMIN_PASSWORD if it does not exist
 */
import { db } from "../lib/db";
import { DEFAULT_TIERS } from "../lib/assumptions";
import { hashPassword } from "../lib/password";

const SPORTS = [
  { slug: "padel", name: "Padel", teamSize: 2, format: "2v2", scoring: "sets", active: true },
  { slug: "futsal", name: "Futsal", teamSize: 5, format: "5v5", scoring: "goals", active: true },
  { slug: "badminton", name: "Badminton", teamSize: 2, format: "1v1 or 2v2", scoring: "sets", active: true },
  { slug: "box-cricket", name: "Box Cricket", teamSize: 6, format: "6v6", scoring: "goals", active: false },
];

async function main() {
  for (const s of SPORTS) {
    await db.sport.upsert({ where: { slug: s.slug }, update: {}, create: { ...s, emoji: "", minPlayersToActivate: 40, tierBands: JSON.stringify(DEFAULT_TIERS) } });
  }
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.log("bootstrap: ADMIN_EMAIL / ADMIN_PASSWORD not set, skipping admin account.");
  } else if (await db.user.findUnique({ where: { email } })) {
    console.log("bootstrap: admin account already exists.");
  } else {
    if (password.length < 12) throw new Error("ADMIN_PASSWORD must be at least 12 characters");
    await db.user.create({ data: { name: "MatchPlay Admin", role: "ADMIN", email, passwordHash: hashPassword(password), area: "Clifton" } });
    console.log(`bootstrap: created admin account ${email}`);
  }
  console.log("bootstrap: done");
}

main().then(() => db.$disconnect()).catch((e) => { console.error(e); process.exit(1); });
