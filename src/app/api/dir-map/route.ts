import { NextResponse, type NextRequest } from "next/server";
import { mapPoints, type DirectoryKind } from "@/lib/content";

// Pins for the directory hub maps: the same name, city and coordinates the live /tc/v1/dir-map feed exposes.
export async function GET(req: NextRequest) {
  const k = req.nextUrl.searchParams.get("kind");
  const kind: DirectoryKind = k === "church" || k === "mosque" ? k : "business";
  const items = await mapPoints(kind);
  return NextResponse.json({ items }, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
