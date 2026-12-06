"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveOnboarding } from "@/app/actions";
import { ratingFromAssessment } from "@/lib/rating";
import { TierBadge } from "./ui";
import Icon from "./Icon";

type S = { id: number; name: string; format: string; active: boolean };
// Same questions for every sport: sports are templates, not hardcoded flows.
const QUESTIONS = [
  { q: "How long have you played {s}?", a: ["Just starting", "Under a year", "1–3 years", "3+ years"] },
  { q: "How often do you play?", a: ["Rarely", "Monthly", "Weekly", "Several times a week"] },
  { q: "Against friends who play {s}, you usually…", a: ["Lose most games", "Win a few", "Win about half", "Win most games"] },
  { q: "Have you played in a league or tournament?", a: ["Never", "Casual only", "Club level", "Competitive"] },
];

export default function Onboarding({ sports, already }: { sports: S[]; already: number[] }) {
  const [picked, setPicked] = useState<number[]>([]);
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number[]>>({});
  const [step, setStep] = useState<"pick" | "quiz" | "done">("pick");
  const [pending, start] = useTransition();
  const router = useRouter();
  const sport = sports.find((s) => s.id === picked[i]);
  const cur = sport ? answers[sport.id] ?? [] : [];

  if (step === "pick") return (
    <div className="">
      <p className="mb-4 text-base text-muted">Pick the sports you play. A quick quiz sets your starting level. Your first 2 confirmed games fine-tune it.</p>
      <div className="grid gap-3">
        {sports.filter((s) => !already.includes(s.id)).map((s) => {
          const on = picked.includes(s.id);
          return (
            <button key={s.id} aria-pressed={on} onClick={() => setPicked(on ? picked.filter((x) => x !== s.id) : [...picked, s.id])}
              className={`card flex min-h-[72px] items-center gap-4 p-4 text-left ${on ? "!border-court !bg-court-tint" : ""}`}>
              <span className="flex-1"><span className="block text-lg font-bold">{s.name}</span><span className="text-sm text-muted">{s.format}{!s.active ? ", community unlock" : ""}</span></span>
              <span className={`grid h-7 w-7 place-items-center rounded border-2 ${on ? "border-court bg-court text-white" : "border-line"}`}>{on && <Icon name="check" size={16} />}</span>
            </button>
          );
        })}
        {sports.every((s) => already.includes(s.id)) && <div className="card p-5 text-muted">You&apos;ve rated every available sport.</div>}
      </div>
      <button className="btn btn-primary mt-5 w-full" disabled={!picked.length} onClick={() => { setI(0); setStep("quiz"); }}>Continue</button>
    </div>
  );

  if (step === "quiz" && sport) {
    const qi = cur.length;
    const q = QUESTIONS[qi];
    const choose = (v: number) => {
      const next = [...cur, v];
      setAnswers({ ...answers, [sport.id]: next });
      if (next.length === QUESTIONS.length) {
        if (i + 1 < picked.length) setI(i + 1);
        else setStep("done");
      }
    };
    return (
      <div className="">
        <div className="mb-1 text-sm font-semibold text-court">{sport.name}, question {qi + 1} of {QUESTIONS.length}</div>
        <h2 className="mb-4 text-2xl font-bold">{q.q.replaceAll("{s}", sport.name)}</h2>
        <div className="grid gap-3">{q.a.map((a, v) => <button key={a} className="card min-h-[60px] p-4 text-left text-lg font-bold hover:border-court" onClick={() => choose(v)}>{a}</button>)}</div>
      </div>
    );
  }

  return (
    <div className="">
      <h2 className="mb-3 text-2xl font-bold">Your starting levels</h2>
      <div className="space-y-3">
        {picked.map((id) => {
          const s = sports.find((x) => x.id === id)!;
          const r = ratingFromAssessment(answers[id] ?? []);
          return <div key={id} className="card flex items-center justify-between p-4"><span className="text-lg font-bold">{s.name}</span><TierBadge rating={r} provisional /></div>;
        })}
      </div>
      <p className="mt-3 text-sm text-muted">You&apos;ll show as NEW until you play 2 confirmed games.</p>
      <button className="btn btn-primary mt-5 w-full" disabled={pending} onClick={() => start(async () => { await saveOnboarding(picked.map((id) => ({ sportId: id, answers: answers[id] ?? [] }))); router.push("/home"); router.refresh(); })}>Let&apos;s play</button>
    </div>
  );
}
