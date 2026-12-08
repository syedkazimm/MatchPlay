import AppShell from "@/components/AppShell";
import { getNow } from "@/lib/demo";
import { sweepUnfilled } from "@/lib/booking";

export default async function PlayerLayout({ children }: { children: React.ReactNode }) {
  await sweepUnfilled(await getNow()); // no cron job: unfilled games are cancelled as people use the site
  return <AppShell role="PLAYER">{children}</AppShell>;
}
