/** The mark is a court seen from above: outline, net, service line. */
export default function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 text-xl font-bold" style={{ fontFamily: "var(--font-display)" }}>
      <svg width="30" height="22" viewBox="0 0 30 22" aria-hidden>
        <rect width="30" height="22" rx="3" fill={light ? "#fff" : "#1b55b8"} />
        <path d="M3 3h24v16H3zM15 1v20M8 3v16M22 3v16M8 11h14" fill="none" stroke={light ? "#1b55b8" : "#fff"} strokeWidth="1.2" />
        <circle cx="19" cy="7" r="2.6" fill="#dcef3c" />
      </svg>
      MatchPlay
    </span>
  );
}
