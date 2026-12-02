import { NextResponse } from "next/server";
import { cachedFeed, seedFromWordPress } from "@/lib/feeds/cache";
import { buildDiasporaFeed } from "@/lib/feeds/simple";

// Replaces WordPress's /wp-json/tc/v1/diaspora-feed. Page scripts call this address, so it keeps the same path and JSON.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  const d = await cachedFeed("diaspora-feed", 3600, buildDiasporaFeed, () => seedFromWordPress("diaspora-feed"));
  if (!d) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { stat: _stat, ...pub } = d as Record<string, unknown>;
  return NextResponse.json(pub, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" } });
}
