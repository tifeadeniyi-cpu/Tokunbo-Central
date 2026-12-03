import { publishDue } from "@/lib/admin/content";

export const dynamic = "force-dynamic";

/** Vercel Cron calls this every 5 minutes with "Authorization: Bearer $CRON_SECRET". Publishes new-site articles whose scheduled time has passed. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const published = await publishDue();
  return Response.json({ ok: true, published });
}
