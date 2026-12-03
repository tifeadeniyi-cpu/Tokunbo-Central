import { NextResponse } from "next/server";
import { cachedFeed, seedFromWordPress } from "@/lib/feeds/cache";
import { applyFeedOverrides } from "@/lib/feeds/overrides";
import { buildFashion } from "@/lib/feeds/fashion";

// Replaces WordPress's /wp-json/tc/v1/fashion. Page scripts call this address, so it keeps the same path and JSON.
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET() {
  const d = await cachedFeed("fashion", 21600, buildFashion, () => seedFromWordPress("fashion"));
  if (!d) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { stat: _stat, ...pub } = d as Record<string, unknown>;
  return NextResponse.json(await applyFeedOverrides("fashion", pub), { headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600" } });
}
