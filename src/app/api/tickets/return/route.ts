import { NextResponse, type NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { MY, checkOrder, q } from "@/lib/tickets/core";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Stripe Checkout's success page for ticket orders: confirm the payment, then show the tickets. */
export async function GET(req: NextRequest) {
  const oid = Number(req.nextUrl.searchParams.get("o")) || 0, sid = String(req.nextUrl.searchParams.get("session_id") ?? "");
  const [o] = (await sql`select access_key, checkout_session from ticket_orders where id = ${oid}`) as { access_key: string; checkout_session: string | null }[];
  if (!o || !sid || o.checkout_session !== sid) return NextResponse.redirect(new URL(MY, req.url), 303);
  await checkOrder(oid);
  return NextResponse.redirect(new URL(q(MY, { o: oid, k: o.access_key, new: 1 }), req.url), 303);
}
