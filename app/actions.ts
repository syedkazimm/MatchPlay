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
import { A, DEFAULT_TIERS, PLUS_MONTH_OPEN } from "@/lib/assumptions";
import {
  advanceTime, createGame, joinGame, postSlot, hostMarkPaid, hostRemovePlayer, approvePayment, rejectPayment, leaveGame, submitScore,
} from "@/lib/booking";
import { ratingFromAssessment } from "@/lib/rating";
import { topUpSlots } from "@/lib/slots";
import { fromKarachiInput } from "@/lib/format";
import { plusIsActive } from "@/lib/payments";
import { isWallet, pkMobile } from "@/lib/wallet";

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

// ---------- games: players pay the venue at the court ----------
export async function join(gameId: number) {
  const me = await requireRole("PLAYER");
  await joinGame(gameId, me.id, await getNow());
  refresh();
}

export async function leave(gameId: number) {
  const me = await requireRole("PLAYER");
  const outcome = await leaveGame(gameId, me.id, await getNow());
  refresh();
  return outcome;
}

// ---------- subscriptions: manual transfer, verified by an admin ----------

/** Starts a Plus (player) or Pro (venue) request. Nothing switches on until an admin approves it. */
async function requestSubscription(userId: number, amount: number) {
  // an unpaid request for another plan is dropped, so the reference always matches the amount shown
  await db.payment.updateMany({ where: { userId, gameId: null, status: "pending", amount: { not: amount } }, data: { status: "withdrawn", decidedAt: new Date() } });
  const open = await db.payment.findFirst({ where: { userId, gameId: null, status: "pending" } });
  const payment = open ?? (await db.payment.create({ data: { userId, amount, method: "JAZZCASH", status: "pending" } }));
  refresh();
  return payment.id;
}

export async function buyPlus(plan: "trial" | "month") {
  const me = await requireRole("PLAYER");
  if (plan !== "trial" && !PLUS_MONTH_OPEN) throw new Error("The monthly plan is not open yet");
  // the 3-day plan can be bought again whenever Plus is not running; it does not stack on an active membership
  if (plan === "trial" && plusIsActive(me, await getNow())) throw new Error("You're already on Plus");
  return requestSubscription(me.id, plan === "trial" ? A.plusTrialPrice : A.playerSubscription);
}

/** Withdraws an unpaid Plus request so the player can pick a plan again. */
export async function cancelPlusRequest() {
  const me = await requireRole("PLAYER");
  await db.payment.updateMany({ where: { userId: me.id, gameId: null, status: "pending" }, data: { status: "withdrawn", decidedAt: new Date() } });
  refresh();
}

export async function buyPro() {
  const me = await requireRole("VENUE");
  return requestSubscription(me.id, A.venuePro);
}

export async function verifyPayment(paymentId: number, received: boolean) {
  await requireRole("ADMIN");
  if (received) await approvePayment(paymentId, await getNow());
  else await rejectPayment(paymentId);
  refresh();
}

export async function markRefunded(paymentId: number) {
  await requireRole("ADMIN");
  await db.payment.updateMany({ where: { id: paymentId, status: "refund_due" }, data: { status: "refunded", decidedAt: new Date() } });
  refresh();
}

// ---------- create game (players host) ----------
export type CreateGameState = { error: string };

export async function createGameAction(_prev: CreateGameState, fd: FormData): Promise<CreateGameState> {
  const me = await requireRole("PLAYER");
  const courtId = Number(fd.get("courtId"));
  const startsAt = new Date(String(fd.get("startsAt")));
  const capacity = Number(fd.get("capacity"));
  const minRating = Number(fd.get("minRating"));
  const maxRating = Number(fd.get("maxRating"));
  const wallet = fd.get("hostWallet");
  const account = pkMobile(String(fd.get("hostAccount") ?? ""));
  const whatsapp = pkMobile(String(fd.get("hostWhatsapp") ?? ""));
  if (!courtId || Number.isNaN(startsAt.getTime())) return { error: "Pick a free slot." };
  if (!isWallet(wallet)) return { error: "Choose JazzCash or Easypaisa." };
  if (!account) return { error: "Enter your wallet account number, for example 0300-1234567." };
  if (!whatsapp) return { error: "Enter your WhatsApp number, for example 0300-1234567." };
  if (!(minRating >= 1 && maxRating <= 5 && minRating <= maxRating)) return { error: "Set a level range between 1.0 and 5.0." };
  let id: number;
  try {
    const g = await createGame({ courtId, startsAt, creatorId: me.id, minRating, maxRating, capacity, host: { wallet, account, whatsapp } });
    id = g.id;
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not create the game." };
  }
  refresh();
  redirect(`/games/${id}`);
}

/** Venue offers an empty slot (or takes the offer back). Players see it in Create a game and host it. */
export async function postSlotAction(slotId: number, posted: boolean) {
  const me = await requireRole("VENUE");
  const slot = await db.slot.findUniqueOrThrow({ where: { id: slotId }, include: { court: { include: { venue: true } } } });
  if (slot.court.venue.ownerId !== me.id) throw new Error("That court is not yours");
  await postSlot(slotId, posted);
  refresh();
}

// ---------- host: payments from joiners ----------
export async function hostMarkPaidAction(gameId: number, userId: number) {
  const me = await requireRole("PLAYER");
  await hostMarkPaid(gameId, me.id, userId);
  refresh();
}

export async function hostRemoveAction(gameId: number, userId: number) {
  const me = await requireRole("PLAYER");
  await hostRemovePlayer(gameId, me.id, userId, await getNow());
  refresh();
}

// ---------- results ----------
export async function submitResultAction(gameId: number, scoreA: number, scoreB: number) {
  const me = await requireRole("PLAYER");
  const state = await submitScore(gameId, me.id, scoreA, scoreB);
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

// ---------- admin: hidden date editor (/admin/edit-dates) ----------
/** Changes a player's or venue owner's sign-up date, or a payment's requested/decided date. Every change is logged in DateEdit. */
export async function editDate(fd: FormData) {
  const admin = await requireRole("ADMIN");
  const model = fd.get("model") === "Payment" ? "Payment" : "User";
  const field = model === "Payment" && fd.get("field") === "decidedAt" ? "decidedAt" : "createdAt";
  const recordId = Number(fd.get("recordId"));
  const playerId = Number(fd.get("playerId"));
  const back = (msg: string, ok = false) => redirect(`/admin/edit-dates?player=${playerId}&${ok ? "saved" : "error"}=${encodeURIComponent(msg)}`);
  const value = fromKarachiInput(String(fd.get("value") ?? ""));
  if (!value) back("That date and time is not valid.");
  if (value!.getTime() > Date.now()) back("Dates cannot be in the future.");

  let old: Date | null;
  if (model === "User") {
    const u = await db.user.findFirst({ where: { id: recordId, role: { in: ["PLAYER", "VENUE"] } } });
    if (!u) return back("Account not found.");
    old = u.createdAt;
    await db.user.update({ where: { id: recordId }, data: { createdAt: value! } });
  } else {
    const p = await db.payment.findFirst({ where: { id: recordId, userId: playerId } });
    if (!p) return back("Payment not found.");
    if (field === "decidedAt" && value! < p.createdAt) back("A payment cannot be decided before it was made.");
    if (field === "createdAt" && p.decidedAt && value! > p.decidedAt) back("A payment cannot be made after it was decided.");
    old = p[field];
    await db.payment.update({ where: { id: recordId }, data: { [field]: value! } });
  }
  await db.dateEdit.create({ data: { adminId: admin.id, model, recordId, field, oldValue: old, newValue: value! } });
  refresh();
  back(model === "User" ? "Sign-up date saved." : `MP-${recordId} saved.`, true);
}
