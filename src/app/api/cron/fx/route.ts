import { fxBackfill, fxLatest } from "@/lib/fx-today";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Vercel Cron, hourly (WordPress tcfx_cron): refresh today's rates and fill a few more days of history. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const latest = await fxLatest(true);
  const back = await fxBackfill(20);
  return Response.json({ latest: latest?.date ?? null, ...back });
}
