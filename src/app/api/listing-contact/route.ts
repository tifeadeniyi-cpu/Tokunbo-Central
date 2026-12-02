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
  const r = (await sql`select phone, content_raw from listings where wp_id = ${id} and status = 'publish'`) as { phone: string; content_raw: string }[];
  if (!r[0]) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const rows = contactRows(r[0].content_raw);
  if (r[0].phone && !rows.some((x) => /phone/i.test(x.label))) rows.unshift({ label: "Phone", text: r[0].phone, href: `tel:${r[0].phone.replace(/[^+\d]/g, "")}` });
  return NextResponse.json({ rows }, { headers: { "Cache-Control": "private, no-store" } });
}
