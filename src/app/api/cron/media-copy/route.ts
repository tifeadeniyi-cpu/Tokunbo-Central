import { copyBatch } from "@/lib/media/copy";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Vercel Cron, every 10 minutes: copies the next batch of WordPress uploads into Vercel Blob (idle once all are done). */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const n = Number(new URL(req.url).searchParams.get("n")) || 100;
  return Response.json(await copyBatch(Math.min(200, n)));
}
