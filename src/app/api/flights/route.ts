import { NextResponse, type NextRequest } from "next/server";
import { flyFares } from "@/lib/flights";

export const dynamic = "force-dynamic";
const clean = (v: string | null) => (v ?? "").replace(/[^A-Za-z]/g, "").toUpperCase();

// GET /api/flights/?o=LON (WordPress /wp-json/tc/v1/flights): cheapest fares to each destination.
export async function GET(req: NextRequest) {
  const f = await flyFares(clean(req.nextUrl.searchParams.get("o"))).catch(() => null);
  return NextResponse.json(f && (f as { live?: boolean }).live ? f : { live: false }, { headers: { "Cache-Control": "public, max-age=1800" } });
}
