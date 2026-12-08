"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string; highlight?: boolean };

export default function NavLinks({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <ul className="no-scrollbar flex gap-1 overflow-x-auto">
      {items.map((t) => {
        const on = path === t.href || path.startsWith(t.href + "/");
        return (
          <li key={t.href}>
            <Link href={t.href} aria-current={on ? "page" : undefined}
              className={`block whitespace-nowrap border-b-[3px] px-3 py-3 font-semibold ${on ? "border-court text-ink" : "border-transparent text-muted hover:text-ink"}`}>
              {t.highlight ? <span className="rounded bg-ball px-2.5 py-1 font-bold text-ink">{t.label}</span> : t.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
