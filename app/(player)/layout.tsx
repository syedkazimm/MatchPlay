import AppShell from "@/components/AppShell";

export default function PlayerLayout({ children }: { children: React.ReactNode }) {
  return <AppShell role="PLAYER">{children}</AppShell>;
}
