import { NextResponse, type NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { allow } from "@/lib/throttle";

export const dynamic = "force-dynamic";

/** "Subscribe for FX Updates" on /fx-today/ (WordPress /wp-json/tc/v1/fxsub): adds the email to the newsletter list. */
export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.nextUrl.host) return NextResponse.json({ message: "Could not subscribe." }, { status: 403 });
  const f = await req.formData();
  if (String(f.get("website") ?? "")) return NextResponse.json({ message: "Could not subscribe." }, { status: 400 });
  const e = String(f.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return NextResponse.json({ message: "Please enter a valid email address." }, { status: 400 });
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]!.trim() || "unknown";
  if (!(await allow(`fxsub:${ip}`, 10, 86400))) return NextResponse.json({ message: "Too many attempts today." }, { status: 429 });
  await sql`insert into subscribers (email, source, consent, consent_at) values (${e}, 'fx-updates', true, now())
    on conflict (email) do update set unsubscribed_at = null where subscribers.unsubscribed_at is not null`;
  return NextResponse.json({ ok: 1 });
}
