import { fxBackfill, fxLatest } from "@/lib/fx-today";
import { geocodeQueue } from "@/lib/geo";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Vercel Cron, hourly (WordPress tcfx_cron): refresh today's rates and fill a few more days of history. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const latest = await fxLatest(true);
  const back = await fxBackfill(20);
  // Also geocode a few job locations for "Near you" (WordPress ran this hourly as tcgeo_geocode).
  const geocoded = await geocodeQueue(20).catch(() => -1);
  return Response.json({ latest: latest?.date ?? null, ...back, geocoded });
}
