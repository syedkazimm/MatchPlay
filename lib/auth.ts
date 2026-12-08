import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes } from "crypto";
import { db } from "./db";
import { homeFor, type Role } from "./roles";

const COOKIE = "mp_session";

export const getCurrentUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({ where: { token }, include: { user: true } });
  return session?.user ?? null;
});

/** For pages and server actions: signed out goes to sign-in, wrong role goes to its own home. */
export async function requireRole(...roles: Role[]) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!roles.includes(user.role as Role)) redirect(homeFor(user.role));
  return user;
}

export async function startSession(userId: number) {
  const token = randomBytes(32).toString("hex");
  await db.session.create({ data: { token, userId } });
  (await cookies()).set(COOKIE, token, { path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 30 });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { token } });
  jar.delete(COOKIE);
}
