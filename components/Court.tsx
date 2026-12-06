/**
 * Signature element: the game's spots drawn on a court seen from above.
 * One half per side, a net between them; a filled spot is a paid player.
 */
export default function Court({ filled, capacity, size = "sm" }: { filled: number; capacity: number; size?: "sm" | "lg" }) {
  const perSide = Math.ceil(capacity / 2);
  const cols = perSide > 3 ? 2 : 1;
  const rows = Math.ceil(perSide / cols);
  const spots = Array.from({ length: capacity }, (_, i) => {
    const side = i % 2; // fill both sides alternately
    const n = Math.floor(i / 2);
    const col = Math.floor(n / rows);
    const row = n % rows;
    const inCol = Math.min(rows, perSide - col * rows);
    const x = side === 0 ? (cols === 1 ? 30 : 18 + col * 24) : cols === 1 ? 90 : 102 - col * 24;
    const y = (72 / (inCol + 1)) * (row + 1);
    return { x, y, on: i < filled };
  });
  return (
    <svg viewBox="0 0 120 72" className={size === "lg" ? "w-full max-w-sm" : "w-28 shrink-0"} role="img" aria-label={`${filled} of ${capacity} spots filled`}>
      <rect width="120" height="72" rx="3" fill="#1b55b8" />
      <path d="M4 4h112v64H4zM60 0v72" fill="none" stroke="#fff" strokeWidth="1.5" />
      {spots.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r={rows > 3 ? 5 : 6.5} fill={s.on ? "#dcef3c" : "#1b55b8"} stroke={s.on ? "#12233d" : "#fff"} strokeWidth="1.4" strokeDasharray={s.on ? undefined : "2.5 2"} />
      ))}
    </svg>
  );
}
