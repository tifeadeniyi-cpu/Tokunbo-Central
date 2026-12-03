import { publishDue } from "@/lib/admin/content";
import { recordJobRun } from "@/lib/admin/config";

export const dynamic = "force-dynamic";

/** Vercel Cron calls this every 5 minutes with "Authorization: Bearer $CRON_SECRET". Publishes new-site articles whose scheduled time has passed. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  try {
    const published = await publishDue();
    await recordJobRun("publish", true, `Published ${Array.isArray(published) ? published.length : Number(published) || 0} scheduled article(s)`);
    return Response.json({ ok: true, published });
  } catch (e) {
    await recordJobRun("publish", false, e instanceof Error ? e.name : "error");
    throw e;
  }
}
