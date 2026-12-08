import Link from "next/link";
import Logo from "./Logo";

const CHAT = [
  ["Hamza", "Padel tmrw 8pm?? need 1 more"],
  ["Zain", "bhai who's in? court is 7k"],
  ["Saad", "sorry yaar can't make it, work"],
  ["Hamza", "NOW?? ok anyone else??"],
];

/** One screen shared by sign-in and sign-up: story on the left, the form on the right. Fits the viewport without scrolling; on very short phones it can scroll rather than clip. */
export default function AuthScreen({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-dvh flex-col overflow-y-auto bg-court text-white">
      <header className="mx-auto w-full max-w-6xl shrink-0 px-4 py-4"><Link href="/" aria-label="MatchPlay home"><Logo light /></Link></header>
      <div className="mx-auto my-auto grid w-full max-w-6xl items-center gap-10 px-4 pb-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="hidden lg:block">
          <h1 className="text-6xl font-bold xl:text-7xl">Find your game</h1>
          <p className="mt-4 max-w-xl text-xl">Fair, full games in any sport across Karachi. The court books itself when the last player pays, and no-shows lose their share.</p>
          <figure className="mt-8 hidden max-w-md [@media(min-height:720px)]:block">
            <figcaption className="mb-2 font-semibold">How a game gets organised today</figcaption>
            <ul className="space-y-2 border-l-2 border-white/50 pl-4">
              {CHAT.map(([who, text], i) => <li key={i}><b>{who}:</b> {text}</li>)}
            </ul>
          </figure>
        </div>
        <div className="mx-auto w-full max-w-md text-ink lg:max-w-lg">
          <h1 className="mb-3 text-3xl font-bold text-white lg:hidden">Find your game</h1>
          {children}
        </div>
      </div>
    </div>
  );
}
