import { sweepUnfilled } from "@/lib/booking";

export const dynamic = "force-dynamic";

/** Cancels and refunds games that did not fill in time. Called every 15 minutes by the Render cron job. */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  return Response.json({ cancelled: await sweepUnfilled(new Date()) });
}
