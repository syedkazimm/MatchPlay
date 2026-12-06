import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { addSportAction, toggleSportAction, addSignupAction } from "@/app/actions";
import { Progress, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function AdminSports() {
  await requireRole("ADMIN");
  const sports = await db.sport.findMany({ orderBy: { id: "asc" }, include: { signups: true, _count: { select: { players: true } } } });
  return (
    <div className="space-y-8">
      <PageHeader title="Sports and unlocks" sub="Every sport is a template. Adding one is a row of settings, with no new code." />
      <div className="grid gap-4 md:grid-cols-2">
        {sports.map((s) => {
          const best = [...s.signups].sort((a, b) => b.count - a.count)[0];
          return (
            <div key={s.id} className="card p-5">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-2xl font-bold">{s.name}</h2>
                <span className={`tag ${s.active ? "bg-turf-tint text-turf" : "bg-sand-tint text-sand"}`}>{s.active ? "Active" : "New"}</span>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-base">
                <dt className="text-muted">Format</dt><dd className="font-bold">{s.format}</dd>
                <dt className="text-muted">Team size</dt><dd className="font-bold">{s.teamSize}</dd>
                <dt className="text-muted">Scoring</dt><dd className="font-bold">{s.scoring}</dd>
                <dt className="text-muted">Rating scale</dt><dd className="font-bold">{s.ratingScale}</dd>
                <dt className="text-muted">Players rated</dt><dd className="font-bold">{s._count.players}</dd>
                <dt className="text-muted">Unlock at</dt><dd className="font-bold">{s.minPlayersToActivate} sign-ups</dd>
              </dl>
              {!s.active && best && (
                <div className="mt-4">
                  <div className="mb-1 flex justify-between text-base"><span>{best.area}</span><b>{best.count} of {s.minPlayersToActivate}</b></div>
                  <Progress value={best.count} max={s.minPlayersToActivate} label="Sign-ups" />
                  <form action={addSignupAction.bind(null, s.id, best.area, 17)} className="mt-3"><button className="btn btn-ghost btn-sm">Demo: +17 sign-ups in {best.area}</button></form>
                </div>
              )}
              <form action={toggleSportAction.bind(null, s.id)} className="mt-4">
                <button className={`btn btn-sm ${s.active ? "btn-danger" : "btn-primary"}`}>{s.active ? "Deactivate" : s.signups.some((x) => x.count >= s.minPlayersToActivate) ? "Unlock & activate" : "Activate now"}</button>
              </form>
            </div>
          );
        })}
      </div>

      <section className="card p-5">
        <h2 className="text-2xl font-bold">Add a sport from the template</h2>
        <form action={addSportAction} className="mt-4 grid gap-3 sm:grid-cols-3">
          {[["name", "Name", "Pickleball"], ["format", "Format", "2v2"], ["teamSize", "Players per side", "2"], ["minPlayers", "Sign-ups to unlock", "40"]].map(([n, l, p]) => (
            <div key={n}><label htmlFor={n} className="mb-1 block text-sm font-bold text-muted">{l}</label><input id={n} name={n} placeholder={p} defaultValue={n === "teamSize" ? "2" : n === "minPlayers" ? "40" : undefined} className="input" required={n === "name"} /></div>
          ))}
          <div><label htmlFor="scoring" className="mb-1 block text-sm font-bold text-muted">Scoring</label><select id="scoring" name="scoring" className="input"><option value="sets">Sets</option><option value="goals">Goals</option></select></div>
          <div className="flex items-end"><button className="btn btn-primary w-full">Add sport</button></div>
        </form>
        <p className="mt-3 text-sm text-muted">Tier bands default to Bronze 1.0 to 2.4, Silver 2.5 to 3.2, Gold 3.3 to 4.0, Platinum 4.1 to 5.0.</p>
      </section>
    </div>
  );
}
