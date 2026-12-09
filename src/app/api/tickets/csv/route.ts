import { NextResponse, type NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { viewer } from "@/lib/tickets/viewer";
import { canManage, shortCode } from "@/lib/tickets/core";

export const dynamic = "force-dynamic";

/** Attendee list for the organiser (WordPress admin_post_tctx_csv), same columns. */
export async function GET(req: NextRequest) {
  const wp = Number(req.nextUrl.searchParams.get("e")) || 0;
  const u = await viewer(req.headers);
  if (!u || !(await canManage(u.id, wp, u.staff))) return new NextResponse("Not allowed.", { status: 403 });
  const rows = (await sql`select k.credential, k.holder_name, t.name type_name, i.unit_minor, k.order_id::int oid, o.buyer_name, o.buyer_email,
      to_char(k.issued_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI') ordered, coalesce(to_char(k.checked_in_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI'), '') checked
    from tickets k join ticket_types t on t.id = k.ticket_type_id join ticket_orders o on o.id = k.order_id
      left join ticket_order_items i on i.order_id = k.order_id and i.ticket_type_id = k.ticket_type_id
    where k.event_wp_id = ${wp} and k.status = 'valid' order by k.id`) as { credential: string; holder_name: string; type_name: string; unit_minor: number | null; oid: number; buyer_name: string; buyer_email: string; ordered: string; checked: string }[];
  const cell = (v: unknown) => { const x = String(v ?? ""); const safe = /^[=+\-@]/.test(x) ? `'${x}` : x; return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe; };
  const lines = [["Ticket code", "Name on ticket", "Ticket type", "Price", "Order", "Buyer", "Buyer email", "Ordered", "Checked in"],
    ...rows.map((r) => [shortCode(r.credential), r.holder_name, r.type_name, ((r.unit_minor ?? 0) / 100).toFixed(2), r.oid, r.buyer_name, r.buyer_email, r.ordered, r.checked])];
  return new NextResponse(lines.map((l) => l.map(cell).join(",")).join("\r\n") + "\r\n", {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="attendees-${wp}.csv"`, "Cache-Control": "no-store" },
  });
}
