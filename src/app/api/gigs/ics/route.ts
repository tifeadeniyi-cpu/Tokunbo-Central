import { NextResponse, type NextRequest } from "next/server";
import { viewer } from "@/lib/tickets/viewer";
import { booking, ics, vevent } from "@/lib/gigs/core";

export const dynamic = "force-dynamic";

/** One booking as an .ics file, for the buyer or seller only (WordPress ?tcgb_ics=). */
export async function GET(req: NextRequest) {
  const u = await viewer(req.headers);
  const oid = Number(req.nextUrl.searchParams.get("b")) || 0;
  const b = oid ? await booking(oid) : null;
  if (!u || !b || (u.id !== b.buyer && u.id !== b.seller)) return new NextResponse("Booking not found.", { status: 404 });
  return new NextResponse(ics([await vevent(b, u.id)]), { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `attachment; filename="tokunbo-booking-${oid}.ics"`, "Cache-Control": "no-store" } });
}
