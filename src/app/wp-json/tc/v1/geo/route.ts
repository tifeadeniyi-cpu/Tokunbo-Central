import { NextResponse, type NextRequest } from "next/server";
import { ipGeo, reverseGeo } from "@/lib/geo";

export const dynamic = "force-dynamic";
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|monitor|curl|wget|python|scrapy|facebookexternalhit|embedly/i;
const out = (b: unknown) => NextResponse.json(b, { headers: { "Cache-Control": "no-store" } });

// GET /wp-json/tc/v1/geo[?lat=&lon=] (WordPress snippet 131): the visitor's approximate location, or names a browser position.
export async function GET(req: NextRequest) {
  const ua = req.headers.get("user-agent") ?? "";
  if (!ua || BOT.test(ua)) return out({ ok: 0 });
  const la = req.nextUrl.searchParams.get("lat"), lo = req.nextUrl.searchParams.get("lon");
  if (la && lo && Number.isFinite(Number(la)) && Number.isFinite(Number(lo)) && Math.abs(Number(la)) <= 90 && Math.abs(Number(lo)) <= 180) {
    const g = await reverseGeo(Number(la), Number(lo)).catch(() => null);
    return out(g ? { ok: 1, loc: { ...g, src: "gps" } } : { ok: 0 });
  }
  const g = await ipGeo(req.headers).catch(() => null);
  return out(g ? { ok: 1, loc: { ...g, src: "ip" } } : { ok: 0 });
}
