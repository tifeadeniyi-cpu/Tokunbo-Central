import { NextResponse, type NextRequest } from "next/server";
import { geoFind } from "@/lib/geo";
import { allow } from "@/lib/throttle";

export const dynamic = "force-dynamic";

// GET /wp-json/tc/v1/geo/find?q= (WordPress snippet 131): town and city suggestions.
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
  if (q.length < 2 || q.length > 80) return NextResponse.json([]);
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]!.trim() || "unknown";
  if (!(await allow(`geo:${ip}`, 60, 3600))) return NextResponse.json([]);
  return NextResponse.json(await geoFind(q).catch(() => []));
}
