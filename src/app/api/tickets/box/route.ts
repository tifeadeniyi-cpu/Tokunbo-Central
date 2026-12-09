import { NextResponse, type NextRequest } from "next/server";
import { viewer } from "@/lib/tickets/viewer";
import { loadEvent, ticketed } from "@/lib/tickets/core";
import { ticketBox } from "@/lib/tickets/ui";

export const dynamic = "force-dynamic";

/** The ticket box for an event page (WordPress tctu_ticket_box), live stock and the visitor's sign-in state. */
export async function GET(req: NextRequest) {
  const wp = Number(req.nextUrl.searchParams.get("e")) || 0;
  const e = wp ? await loadEvent(wp) : null;
  if (!e || !ticketed(e)) return NextResponse.json({ html: "" }, { headers: { "Cache-Control": "no-store" } });
  const u = await viewer(req.headers);
  const qs = { tix: req.nextUrl.searchParams.get("tix") ?? undefined };
  return NextResponse.json({ html: ticketBox(e, u, qs) }, { headers: { "Cache-Control": "no-store" } });
}
