"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { execSync } from "child_process";
import { db } from "@/lib/db";
import { getNow } from "@/lib/demo";
import { requireRole, startSession, endSession } from "@/lib/auth";
import { homeFor } from "@/lib/roles";
import { DEMO_MODE } from "@/lib/env";
import { hashPassword, verifyPassword } from "@/lib/password";
import { A, DEFAULT_TIERS } from "@/lib/assumptions";
import {
  advanceTime, createGame, joinAndPay, leaveGame, submitScore, opponentRespond,
} from "@/lib/booking";
import { ratingFromAssessment } from "@/lib/rating";
import { topUpSlots } from "@/lib/slots";

type Method = "JAZZCASH" | "EASYPAISA";
const refresh = () => revalidatePath("/", "layout");

// ---------- sign in / out ----------
export async function signIn(_prev: { error: string; email: string }, fd: FormData) {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const user = email ? await db.user.findUnique({ where: { email } }) : null;
  if (!user || !verifyPassword(String(fd.get("password") ?? ""), user.passwordHash))
    return { error: "That email and password don't match an account.", email };
  await startSession(user.id);
  refresh();
  redirect(homeFor(user.role));
}

export async function signOut() {
  await endSession();
  refresh();
  redirect("/");
}

// ---------- sign-up (player or venue) ----------
export type SignUpState = {
  error: string;
  values: { type: "PLAYER" | "VENUE"; name: string; email: string; area: string; phone: string; venueName: string; address: string };
};

export async function signUp(_prev: SignUpState, fd: FormData): Promise<SignUpState> {
  const type = fd.get("type") === "VENUE" ? "VENUE" : "PLAYER";
  const values = {
    type,
    name: String(fd.get("name") ?? "").trim(),
    email: String(fd.get("email") ?? "").trim().toLowerCase(),
    area: String(fd.get("area") ?? ""),
    phone: String(fd.get("phone") ?? "").trim(),
    venueName: String(fd.get("venueName") ?? "").trim(),
    address: String(fd.get("address") ?? "").trim(),
  } satisfies SignUpState["values"];
  const password = String(fd.get("password") ?? "");
  const fail = (error: string) => ({ error, values });
  if (values.name.length < 2) return fail("Please enter your name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) return fail("Please enter a valid email address.");
  if (!(A.areas as readonly string[]).includes(values.area)) return fail(type === "VENUE" ? "Please choose the venue's area." : "Please choose your area.");
  if (values.phone && !/^[0-9+\-\s]{7,20}$/.test(values.phone)) return fail("That phone number doesn't look right.");
  if (type === "VENUE") {
    if (values.venueName.length < 2) return fail("Please enter the venue's name.");
    if (values.address.length < 5) return fail("Please enter the venue's address.");
    if (!values.phone) return fail("Please enter a phone number so we can reach you about approval.");
  }
  if (password.length < 8) return fail("Use a password of at least 8 characters.");
  if (await db.user.findUnique({ where: { email: values.email } })) return fail("An account with that email already exists. Try signing in.");
  let user;
  try {
    user = await db.$transaction(async (tx) => {
      const u = await tx.user.create({ data: { name: values.name, email: values.email, area: values.area, phone: values.phone, role: type, passwordHash: hashPassword(password), selfSignup: true } });
      if (type === "VENUE") await tx.venue.create({ data: { ownerId: u.id, name: values.venueName, area: values.area, address: values.address } });
      return u;
    });
  } catch {
    return fail("An account with that email already exists. Try signing in."); // lost a race with another sign-up
  }
  await startSession(user.id);
  refresh();
  redirect(type === "VENUE" ? "/venue/dashboard" : "/onboarding");
}

// ---------- demo controls ----------
export async function skipTime(hours: number) {
  if (!DEMO_MODE) throw new Error("Demo controls are off");
  await requireRole("PLAYER", "VENUE", "ADMIN");
  await advanceTime(hours);
  refresh();
}

export async function resetDemo() {
  if (!DEMO_MODE) throw new Error("Demo controls are off");
  const me = await requireRole("PLAYER", "VENUE", "ADMIN");
  execSync("npx tsx prisma/seed.ts", { cwd: process.cwd(), stdio: "ignore" });
  // reseeding clears sessions: keep the presenter signed in as the same account
  const again = me.email ? await db.user.findUnique({ where: { email: me.email } }) : null;
  if (again) await startSession(again.id);
  refresh();
  redirect(again ? homeFor(again.role) : "/");
}

// ---------- player: join / pay / leave ----------
export async function payAndJoin(gameId: number, method: Method) {
  const me = await requireRole("PLAYER");
  const g = await joinAndPay(gameId, me.id, method);
  refresh();
  return { status: g.status };
}

export async function leave(gameId: number) {
  const me = await requireRole("PLAYER");
  const outcome = await leaveGame(gameId, me.id, await getNow());
  refresh();
  return outcome;
}

export async function buyPlus(method: Method) {
  const me = await requireRole("PLAYER");
  await db.user.update({ where: { id: me.id }, data: { plusActive: true } });
  await db.payment.create({ data: { userId: me.id, amount: A.playerSubscription, method, status: "paid" } });
  await db.fee.create({ data: { amount: A.playerSubscription, type: "PLUS" } });
  refresh();
}

export async function buyPro(method: Method) {
  const me = await requireRole("VENUE");
  const venues = await db.venue.findMany({ where: { ownerId: me.id } });
  for (const v of venues.filter((x) => !x.proActive)) {
    await db.venue.update({ where: { id: v.id }, data: { proActive: true } });
    await db.fee.create({ data: { venueId: v.id, amount: A.venuePro, type: "PRO" } });
  }
  await db.payment.create({ data: { userId: me.id, amount: A.venuePro, method, status: "paid" } });
  refresh();
}

// ---------- create game ----------
async function assertOwnsCourt(ownerId: number, courtId: number) {
  const court = await db.court.findFirst({ where: { id: courtId, venue: { ownerId } } });
  if (!court) throw new Error("That court is not yours");
}

export async function createGameAction(fd: FormData) {
  const me = await requireRole("PLAYER", "VENUE");
  const courtId = Number(fd.get("courtId"));
  const startsAt = new Date(String(fd.get("startsAt")));
  const capacity = Number(fd.get("capacity"));
  const minRating = Number(fd.get("minRating"));
  const maxRating = Number(fd.get("maxRating"));
  if (me.role === "VENUE") await assertOwnsCourt(me.id, courtId);
  const g = await createGame({ courtId, startsAt, creatorId: me.id, minRating, maxRating, capacity });
  refresh();
  redirect(me.role === "VENUE" ? "/venue/calendar" : `/games/${g.id}`);
}

/** Venue posts an empty slot as an open game. */
export async function postSlot(slotId: number, capacity: number, minRating: number, maxRating: number) {
  const me = await requireRole("VENUE");
  const slot = await db.slot.findUniqueOrThrow({ where: { id: slotId } });
  await assertOwnsCourt(me.id, slot.courtId);
  await createGame({ courtId: slot.courtId, startsAt: slot.startsAt, creatorId: me.id, minRating, maxRating, capacity });
  refresh();
}

// ---------- results ----------
export async function submitResultAction(gameId: number, scoreA: number, scoreB: number) {
  const me = await requireRole("PLAYER");
  const state = await submitScore(gameId, me.id, scoreA, scoreB);
  refresh();
  return state;
}

export async function opponentAction(gameId: number, agree: boolean) {
  const me = await requireRole("PLAYER");
  const state = await opponentRespond(gameId, me.id, agree);
  refresh();
  return state;
}

// ---------- onboarding ----------
export async function saveOnboarding(entries: { sportId: number; answers: number[] }[]) {
  const me = await requireRole("PLAYER");
  for (const e of entries) {
    const rating = ratingFromAssessment(e.answers);
    await db.playerSport.upsert({
      where: { userId_sportId: { userId: me.id, sportId: e.sportId } },
      create: { userId: me.id, sportId: e.sportId, rating, gamesPlayed: 0, provisional: true },
      update: {},
    });
  }
  refresh();
}

// ---------- admin: sports as templates ----------
export async function addSportAction(fd: FormData) {
  await requireRole("ADMIN");
  const name = String(fd.get("name")).trim();
  if (!name) return;
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  await db.sport.create({
    data: {
      slug, name,
      teamSize: Number(fd.get("teamSize") || 2),
      format: String(fd.get("format") || "2v2"),
      scoring: String(fd.get("scoring") || "sets"),
      minPlayersToActivate: Number(fd.get("minPlayers") || 40),
      active: false,
      tierBands: JSON.stringify(DEFAULT_TIERS),
    },
  });
  refresh();
}

export async function toggleSportAction(sportId: number) {
  await requireRole("ADMIN");
  const s = await db.sport.findUniqueOrThrow({ where: { id: sportId } });
  await db.sport.update({ where: { id: sportId }, data: { active: !s.active } });
  refresh();
}

export async function addSignupAction(sportId: number, area: string, n: number) {
  await requireRole("ADMIN");
  const row = await db.sportSignup.findFirst({ where: { sportId, area } });
  if (row) await db.sportSignup.update({ where: { id: row.id }, data: { count: { increment: n } } });
  else await db.sportSignup.create({ data: { sportId, area, count: n } });
  refresh();
}

// ---------- venue: courts ----------
export type CourtState = { error: string };

export async function addCourt(_prev: CourtState, fd: FormData): Promise<CourtState> {
  const me = await requireRole("VENUE");
  const venue = await db.venue.findFirst({ where: { ownerId: me.id } });
  if (!venue) return { error: "No venue found on your account." };
  const name = String(fd.get("name") ?? "").trim();
  const sportId = Number(fd.get("sportId"));
  const price = Math.round(Number(fd.get("price")));
  const sport = await db.sport.findFirst({ where: { id: sportId, active: true } });
  if (name.length < 1 || name.length > 40) return { error: "Give the court a short name, for example Court 1." };
  if (!sport) return { error: "Choose a sport." };
  if (!Number.isFinite(price) || price < 500 || price > 100000) return { error: "Enter the price per hour in rupees (500 to 100,000)." };
  if (await db.court.findFirst({ where: { venueId: venue.id, name } })) return { error: "You already have a court with that name." };
  const court = await db.court.create({ data: { venueId: venue.id, sportId: sport.id, name, pricePerHour: price } });
  await topUpSlots([court.id], await getNow());
  refresh();
  return { error: "" };
}

// ---------- admin: venue approval ----------
export async function setVenueApproval(venueId: number, approved: boolean) {
  await requireRole("ADMIN");
  await db.venue.update({ where: { id: venueId }, data: { approved } });
  refresh();
}

/** Rejects a venue that was never approved: removes it, its courts and slots, and the owner's account. */
export async function rejectVenue(venueId: number) {
  await requireRole("ADMIN");
  const venue = await db.venue.findUniqueOrThrow({ where: { id: venueId } });
  if (venue.approved) throw new Error("Only pending venues can be rejected");
  await db.$transaction(async (tx) => {
    await tx.slot.deleteMany({ where: { court: { venueId } } });
    await tx.court.deleteMany({ where: { venueId } });
    await tx.venue.delete({ where: { id: venueId } });
    if (!(await tx.venue.count({ where: { ownerId: venue.ownerId } }))) await tx.user.delete({ where: { id: venue.ownerId } });
  });
  refresh();
}
