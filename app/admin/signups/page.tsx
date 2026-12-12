import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHeader, Scoreboard, Empty } from "@/components/ui";
import { SignupsChart } from "@/components/charts";
import { A } from "@/lib/assumptions";

export const dynamic = "force-dynamic";

const day = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: A.timezone });

/** Player sign-ups made through the public sign-up form. Seeded demo accounts are not counted, so the count starts at zero. */
export default async function AdminSignups() {
  await requireRole("ADMIN");
  const where = { role: "PLAYER", selfSignup: true } as const;
  const [total, recent, all] = await Promise.all([
    db.user.count({ where }),
    db.user.findMany({ where, orderBy: { createdAt: "desc" }, take: 25 }),
    db.user.findMany({ where, select: { createdAt: true, area: true } }),
  ]);
  const now = new Date();
  const today = all.filter((u) => day(u.createdAt) === day(now)).length;
  const week = all.filter((u) => now.getTime() - u.createdAt.getTime() < 7 * 864e5).length;
  const byDay = new Map<string, number>();
  for (let i = 29; i >= 0; i--) byDay.set(day(new Date(now.getTime() - i * 864e5)), 0);
  for (const u of all) { const k = day(u.createdAt); if (byDay.has(k)) byDay.set(k, byDay.get(k)! + 1); }
  const series = [...byDay].map(([k, n]) => ({ label: new Date(k + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", day: "numeric", month: "short" }), signups: n }));
  const areas = A.areas.map((a) => ({ a, n: all.filter((u) => u.area === a).length })).sort((x, y) => y.n - x.n);

  return (
    <>
      <PageHeader title="Player signups" sub="Accounts created through the public sign-up page since launch" />
      <Scoreboard items={[
        { label: "Total signups", value: total.toLocaleString() },
        { label: "Today", value: today },
        { label: "Last 7 days", value: week },
      ]} />
      {total === 0 ? (
        <div className="mt-8"><Empty title="No signups yet" hint="The count starts at zero and goes up with every new player account." /></div>
      ) : (
        <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_20rem]">
          <section className="card p-4">
            <h2 className="mb-2 text-2xl font-bold">Signups per day, last 30 days</h2>
            <SignupsChart data={series} />
          </section>
          <section className="card p-4">
            <h2 className="mb-2 text-2xl font-bold">By area</h2>
            <ul className="divide-y divide-line">{areas.map((r) => <li key={r.a} className="flex justify-between py-2"><span>{r.a}</span><b className="num">{r.n}</b></li>)}</ul>
          </section>
          <section className="card overflow-x-auto lg:col-span-2">
            <h2 className="p-4 pb-2 text-2xl font-bold">Latest signups</h2>
            <table className="w-full text-left">
              <thead><tr className="border-b-2 border-ink text-sm text-muted"><th className="p-3">Name</th><th className="p-3">Email</th><th className="hidden p-3 sm:table-cell">Area</th><th className="p-3 text-right">Joined</th></tr></thead>
              <tbody className="divide-y divide-line">
                {recent.map((u) => (
                  <tr key={u.id}>
                    <td className="p-3"><Link href={`/admin/players/${u.id}`} className="font-semibold text-court underline">{u.name}</Link></td><td className="p-3 text-muted">{u.email}</td>
                    <td className="hidden p-3 sm:table-cell">{u.area}</td>
                    <td className="p-3 text-right">{u.createdAt.toLocaleDateString("en-US", { timeZone: A.timezone, day: "numeric", month: "short", year: "numeric" })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}
    </>
  );
}
