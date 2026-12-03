import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { contactRows } from "@/lib/content";

export const dynamic = "force-dynamic";

// Phone, email and address for a listing, for signed-in members only (the live site's rule).
export async function GET(req: NextRequest) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: "sign_in" }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (!/^\d{1,10}$/.test(id)) return NextResponse.json({ error: "bad_id" }, { status: 400 });
  const r = (await sql`select l.phone, l.content_raw, a.details from public_listings l left join listing_admin a on a.wp_id = l.wp_id where l.wp_id = ${id}`) as { phone: string; content_raw: string; details: Record<string, string> | null }[];
  if (!r[0]) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const rows = contactRows(r[0].content_raw);
  if (r[0].phone && !rows.some((x) => /phone/i.test(x.label))) rows.unshift({ label: "Phone", text: r[0].phone, href: `tel:${r[0].phone.replace(/[^+\d]/g, "")}` });
  // Email and street address staff keep in the admin portal take precedence over what the old page text says.
  const d = r[0].details ?? {};
  if (d.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) { const i = rows.findIndex((x) => /mail/i.test(x.label)); const row = { label: "Email", text: d.email, href: `mailto:${d.email}` }; if (i >= 0) rows[i] = row; else rows.push(row); }
  if (d.address) { const i = rows.findIndex((x) => /address/i.test(x.label)); const row = { label: "Address", text: d.address, href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(d.address)}` }; if (i >= 0) rows[i] = row; else rows.push(row); }
  return NextResponse.json({ rows }, { headers: { "Cache-Control": "private, no-store" } });
}
