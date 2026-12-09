import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { sql } from "@/lib/db";
import { ics, ordersFor, vevent } from "@/lib/gigs/core";

export const dynamic = "force-dynamic";

/** Private calendar subscription feed (WordPress ?tcgb_feed=&u=): bookings from the last 60 days onward. */
export async function GET(req: NextRequest) {
  const uid = req.nextUrl.searchParams.get("u") ?? "", t = req.nextUrl.searchParams.get("t") ?? "";
  const [p] = uid ? ((await sql`select feed_token from gig_providers where user_id = ${uid}`) as { feed_token: string | null }[]) : [];
  const ok = Boolean(p?.feed_token && t.length === p.feed_token.length && timingSafeEqual(Buffer.from(t), Buffer.from(p.feed_token)));
  if (!ok) return new NextResponse(null, { status: 404 });
  const ev: string[] = [];
  for (const b of await ordersFor(uid)) if (b.ts && b.ts > Date.now() / 1000 - 60 * 86400) ev.push(await vevent(b, uid));
  return new NextResponse(ics(ev, "Tokunbo Central gigs"), { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="tokunbo-gigs.ics"', "Cache-Control": "no-store" } });
}
