import { refreshFeed } from "@/lib/feeds/cache";
import { buildMarkets, buildDiasporaFeed } from "@/lib/feeds/simple";
import { buildFashion } from "@/lib/feeds/fashion";
import { buildMusic } from "@/lib/feeds/music";
import { buildFx } from "@/lib/home";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Vercel Cron, hourly: keeps the home page and section feeds fresh even when nobody visits (WordPress refreshed these
 *  with its own crons). Each feed is rebuilt once it is older than the age the pages use. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const jobs: [string, number, () => Promise<object | null>][] = [
    ["fx", 3000, buildFx], ["markets", 900, buildMarkets], ["diaspora-feed", 3000, buildDiasporaFeed], ["fashion", 21600, buildFashion], ["music", 43200, buildMusic],
  ];
  const out: Record<string, string> = {};
  for (const [k, age, b] of jobs) {
    out[k] = await refreshFeed(k, age, b);
    if (out[k] === "failed") console.error(`feed refresh failed: ${k}`);
  }
  return Response.json(out);
}
