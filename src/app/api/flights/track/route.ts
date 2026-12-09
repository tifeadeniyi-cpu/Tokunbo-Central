import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { flyFares, flyOrigin } from "@/lib/flights";

export const dynamic = "force-dynamic";
const clean = (v: unknown) => String(v ?? "").replace(/[^A-Za-z]/g, "").toUpperCase();
const noStore = { "Cache-Control": "private, no-store" };

async function routes(uid: string) {
  return ((await sql`select route from flight_tracks where user_id = ${uid} order by created_at`) as { route: string }[]).map((r) => r.route);
}

// Tracked flight routes (WordPress user meta tcfly_track): members save up to 20 routes.
export async function GET(req: NextRequest) {
  const s = await auth.api.getSession({ headers: req.headers }).catch(() => null);
  if (!s) return NextResponse.json({ message: "Please sign in." }, { status: 401, headers: noStore });
  return NextResponse.json({ routes: await routes(s.user.id) }, { headers: noStore });
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.nextUrl.host) return new NextResponse("Bad origin", { status: 403 });
  const s = await auth.api.getSession({ headers: req.headers }).catch(() => null);
  if (!s) return NextResponse.json({ message: "Please sign in." }, { status: 401, headers: noStore });
  const b = (await req.json().catch(() => ({}))) as { o?: string; d?: string };
  const oc = clean(b.o), dc = clean(b.d);
  if (!flyOrigin(oc) || !dc) return NextResponse.json({ message: "Unknown route" }, { status: 400 });
  const k = `${oc}-${dc}`, uid = s.user.id;
  const have = (await sql`select 1 from flight_tracks where user_id = ${uid} and route = ${k}`).length > 0;
  if (have) {
    await sql`delete from flight_tracks where user_id = ${uid} and route = ${k}`;
  } else {
    if ((await routes(uid)).length >= 20) return NextResponse.json({ message: "You can track up to 20 routes." }, { status: 400 });
    const f = (await flyFares(oc).catch(() => null)) as { fares?: Record<string, { p?: number }> } | null;
    await sql`insert into flight_tracks (user_id, route, last_price) values (${uid}, ${k}, ${f?.fares?.[dc]?.p ?? 0}) on conflict do nothing`;
  }
  return NextResponse.json({ on: !have, routes: await routes(uid) }, { headers: noStore });
}
