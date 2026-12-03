import { NextResponse } from "next/server";
import { cachedFeed, seedFromWordPress } from "@/lib/feeds/cache";
import { applyFeedOverrides } from "@/lib/feeds/overrides";
import { buildMarkets } from "@/lib/feeds/simple";

// Replaces WordPress's /wp-json/tc/v1/markets. Page scripts call this address, so it keeps the same path and JSON.
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET() {
  const d = await cachedFeed("markets", 900, buildMarkets, () => seedFromWordPress("markets"));
  if (!d) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { stat: _stat, ...pub } = d as Record<string, unknown>;
  return NextResponse.json(await applyFeedOverrides("markets", pub), { headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600" } });
}
