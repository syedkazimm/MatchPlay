import AppShell from "@/components/AppShell";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";

export default async function VenueLayout({ children }: { children: React.ReactNode }) {
  const me = await requireRole("VENUE");
  const pending = await db.venue.count({ where: { ownerId: me.id, approved: false } });
  return (
    <AppShell role="VENUE">
      {pending > 0 && (
        <p role="status" className="mb-5 rounded-md border border-sand bg-sand-tint p-4 font-semibold text-sand">
          Waiting for admin approval. You can add courts now. Players will see your venue and can book it once it is approved.
        </p>
      )}
      {children}
    </AppShell>
  );
}
