import { wpSync, archivePastEvents } from "@/lib/wp-sync";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Copies new and changed WordPress content into staging (hourly until the domain moves). ?full=1 re-reads from Nov 25.
 *  Changed rows are applied to the site's tables by tc_wp_transform (db/403). */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const sync = await wpSync(new URL(req.url).searchParams.has("full")).catch((e) => ({ error: String((e as Error).message).slice(0, 200) }));
  const archived = await archivePastEvents().catch(() => -1);
  return Response.json({ ...sync, archived_events: archived });
}
