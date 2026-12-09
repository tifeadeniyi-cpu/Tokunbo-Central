import { NextResponse, type NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { allow } from "@/lib/throttle";
import { normCode, sha } from "@/lib/icount-public";

export const dynamic = "force-dynamic";
const err = (code: string, message: string, status: number) => NextResponse.json({ code, message, data: { status } }, { status });

// POST /wp-json/tc/v1/icount/withdraw (WordPress snippet 17, ten tries a day per connection as in snippet 52).
// A matching code becomes a verified withdrawal request; the iCount cron removes the entry within minutes.
export async function POST(req: NextRequest) {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]!.trim() || "unknown";
  if (!(await allow(`icw:${ip}`, 10, 86400))) return err("limit", "Too many attempts today. Please email info@tokunbocentral.com and we will remove your entry.", 429);
  const b = (await req.json().catch(() => ({}))) as { code?: string; email?: string };
  const code = normCode(String(b.code ?? ""));
  const em = String(b.email ?? "").trim().toLowerCase();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) await sql`delete from icount.update_subscribers where email_hash = ${sha(em)}`;
  if (!/^[A-Z0-9]{5}-[A-Z0-9]{5}$/.test(code)) return err("nf", "We could not find an entry with that code. Please check it, or email info@tokunbocentral.com.", 404);
  const [r] = (await sql`select id from icount.responses where withdraw_hash = ${sha(code)} and withdrawn_at is null limit 1`) as { id: number }[];
  if (!r) return err("nf", "We could not find an entry with that code. Please check it, or email info@tokunbocentral.com.", 404);
  const open = await sql`select 1 from icount.withdrawal_requests where response_id = ${r.id} and processing <> 'completed' limit 1`;
  if (!open.length)
    await sql`insert into icount.withdrawal_requests (channel, verification, processing, response_id, reason, stages)
      values ('form', 'verified', 'queued', ${r.id}, 'Participant withdrew with their code on the iCount page.', ${JSON.stringify({ verify: { state: "done", at: new Date().toISOString(), detail: "Code matched on the public form." } })}::jsonb)`;
  return NextResponse.json({ ok: 1, msg: "Your entry is being removed and will be gone within a few minutes. Thank you for taking part." });
}
