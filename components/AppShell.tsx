import Link from "next/link";
import Logo from "./Logo";
import NavLinks, { type NavItem } from "./NavLinks";
import DemoControls from "./DemoControls";
import { signOut } from "@/app/actions";
import { requireRole } from "@/lib/auth";
import { homeFor, type Role } from "@/lib/roles";
import { getNow } from "@/lib/demo";
import { DEMO_MODE } from "@/lib/env";
import { fmtWhen } from "@/lib/format";

const NAV: Record<Role, NavItem[]> = {
  PLAYER: [
    { href: "/home", label: "Home" },
    { href: "/games", label: "Find a game" },
    { href: "/create", label: "Create game" },
    { href: "/my-games", label: "My games" },
    { href: "/leaderboard", label: "Leaderboard" },
    { href: "/profile", label: "Profile" },
    { href: "/plus", label: "Plus", highlight: true },
  ],
  VENUE: [
    { href: "/venue/dashboard", label: "Dashboard" },
    { href: "/venue/courts", label: "Courts" },
    { href: "/venue/calendar", label: "Court calendar" },
    { href: "/venue/pro", label: "Venue Pro" },
  ],
  ADMIN: [
    { href: "/admin/revenue", label: "Revenue" },
    { href: "/admin/signups", label: "Signups" },
    { href: "/admin/payments", label: "Payments" },
    { href: "/admin/players", label: "Players" },
    { href: "/admin/venues", label: "Venues" },
    { href: "/admin/sports", label: "Sports and unlocks" },
  ],
};
const ROLE_LABEL: Record<Role, string> = { PLAYER: "Player", VENUE: "Venue", ADMIN: "Admin" };

/** One website shell for all three roles. Only the signed-in role's navigation is shown. */
export default async function AppShell({ role, children }: { role: Role; children: React.ReactNode }) {
  const me = await requireRole(role);
  const now = await getNow();
  return (
    <>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4">
          <div className="flex min-h-16 items-center justify-between gap-3 py-2">
            <div className="flex items-center gap-3">
              <Link href={homeFor(role)}><Logo /></Link>
              <span className="tag bg-court-tint text-court-deep">{ROLE_LABEL[role]}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="mr-2 hidden text-right text-sm leading-tight md:block"><b>{me.name}</b><br /><span className="text-muted">{DEMO_MODE ? `${fmtWhen(now, now)}, Karachi` : "Karachi"}</span></span>
              {DEMO_MODE && <DemoControls nowLabel={fmtWhen(now, now)} />}
              <form action={signOut}><button className="btn btn-ghost btn-sm">Sign out</button></form>
            </div>
          </div>
          <nav aria-label="Main"><NavLinks items={NAV[role]} /></nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-6">{children}</main>
    </>
  );
}
