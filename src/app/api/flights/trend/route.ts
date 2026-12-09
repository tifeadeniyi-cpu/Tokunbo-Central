import { NextResponse, type NextRequest } from "next/server";
import { flyTrend } from "@/lib/flights";

export const dynamic = "force-dynamic";
const clean = (v: string | null) => (v ?? "").replace(/[^A-Za-z]/g, "").toUpperCase();

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const t = await flyTrend(clean(q.get("o")), clean(q.get("d"))).catch(() => null);
  return NextResponse.json(t && (t as { live?: boolean }).live ? t : { live: false }, { headers: { "Cache-Control": "public, max-age=3600" } });
}
