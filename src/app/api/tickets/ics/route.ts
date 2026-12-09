import { NextResponse, type NextRequest } from "next/server";
import { ics } from "@/lib/tickets/mail";

export const dynamic = "force-dynamic";

/** "Apple Calendar" link on tickets (WordPress admin_post_tctx_ics): the event as an .ics file. */
export async function GET(req: NextRequest) {
  const oid = Number(req.nextUrl.searchParams.get("o")) || 0, k = String(req.nextUrl.searchParams.get("k") ?? "");
  const body = /^[a-f0-9]{32}$/.test(k) ? await ics(oid, k) : null;
  if (!body) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(body, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `attachment; filename="event-${oid}.ics"`, "Cache-Control": "no-store" } });
}
