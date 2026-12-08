import Link from "next/link";
import { redirect } from "next/navigation";
import Court from "@/components/Court";
import Logo from "@/components/Logo";
import { getCurrentUser } from "@/lib/auth";
import { homeFor } from "@/lib/roles";
import { A } from "@/lib/assumptions";
import { rs } from "@/lib/format";

export const dynamic = "force-dynamic";

const STEPS = [
  ["Get your level", "Answer a few questions for each sport you play. Confirmed results then move your rating up or down."],
  ["Join and prepay your share", "Pick an open game that fits your level, area and time. The court price is split between the players."],
  ["Play", "When every spot is paid and checked, the court books itself and teams are balanced by rating."],
];

/** Public front page. Signed-in visitors go straight to their own interface. */
export default async function Landing() {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  return (
    <>
      <div className="bg-court text-white">
        <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4">
          <Logo light />
          <nav aria-label="Account" className="flex items-center gap-4">
            <Link href="/login" className="font-bold underline-offset-4 hover:underline">Sign in</Link>
            <Link href="/signup" className="btn btn-sm bg-ball text-ink">Sign up</Link>
          </nav>
        </header>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-8 lg:grid-cols-[1.3fr_1fr] lg:pt-14">
          <div>
            <h1 className="text-5xl font-bold sm:text-7xl">Find your game</h1>
            <p className="mt-4 max-w-xl text-xl">Padel, futsal, badminton and box cricket in Karachi, with players at your level and a court that books itself once everyone&apos;s payment is in.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/signup" className="btn bg-ball text-ink">Create your account</Link>
              <Link href="/login" className="btn border-white text-white">I already have one</Link>
            </div>
          </div>
          <figure className="card mx-auto w-full max-w-sm p-5 text-ink">
            <figcaption className="mb-3 flex items-baseline justify-between gap-3">
              <b className="text-lg">Padel, 2 v 2</b>
              <span className="text-sm text-muted">Example game</span>
            </figcaption>
            <Court filled={3} capacity={4} size="lg" />
            <p className="mt-3 flex items-baseline justify-between gap-3">
              <span className="font-semibold">1 spot left</span>
              <span className="num text-2xl">{rs(A.padelCourtPrice / 4)}<span className="text-sm text-muted"> each</span></span>
            </p>
          </figure>
        </section>
      </div>

      <main className="mx-auto max-w-6xl px-4">
        <section className="py-14">
          <h2 className="text-3xl font-bold">How it works</h2>
          <ol className="mt-6 grid gap-8 md:grid-cols-3">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="border-t-2 border-court pt-4">
                <h3 className="text-xl font-bold">{i + 1}. {title}</h3>
                <p className="mt-2 text-muted">{text}</p>
              </li>
            ))}
          </ol>
          <p className="mt-8 max-w-2xl">Cancel at least {A.lateCancelCutoffHours} hours before the game for a full refund. Later than that and your share goes to the venue, so people who turn up are not left paying for people who don&apos;t.</p>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-6 border-t border-line py-12">
          <div className="max-w-xl">
            <h2 className="text-3xl font-bold">Run a venue?</h2>
            <p className="mt-2 text-muted">List your courts and fill your quiet hours. Players see your venue once we have approved it.</p>
          </div>
          <Link href="/signup?type=venue" className="btn btn-primary">Register your venue</Link>
        </section>
      </main>

      <footer className="border-t border-line">
        <p className="mx-auto max-w-6xl px-4 py-6 text-sm text-muted">MatchPlay, Karachi. Pay by JazzCash or Easypaisa transfer; your spot is confirmed once we have checked your screenshot.</p>
      </footer>
    </>
  );
}
