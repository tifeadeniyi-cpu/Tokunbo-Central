import { NextResponse, type NextRequest } from "next/server";
import { nearby } from "@/lib/geo";

export const dynamic = "force-dynamic";

// GET /wp-json/tc/v1/near?lat=&lon=&cc=&rg=&rc=&ci=&q= (WordPress snippet 131): businesses, churches, mosques, events and jobs near a point.
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const la = Number(p.get("lat")), lo = Number(p.get("lon"));
  if ((!la && !lo) || !Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) return NextResponse.json({ code: "tcgeo", message: "No location" }, { status: 400 });
  const s = (k: string, n: number) => (p.get(k) ?? "").replace(/[<>]/g, "").trim().slice(0, n);
  const res = await nearby(la, lo, { cc: s("cc", 2).toUpperCase(), rg: s("rg", 80), rc: s("rc", 3).toUpperCase(), ci: s("ci", 80), q: s("q", 80) });
  return NextResponse.json(res, { headers: { "Cache-Control": "no-store" } });
}
