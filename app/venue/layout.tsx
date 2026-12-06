import AppShell from "@/components/AppShell";

export default function VenueLayout({ children }: { children: React.ReactNode }) {
  return <AppShell role="VENUE">{children}</AppShell>;
}
