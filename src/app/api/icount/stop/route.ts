import { timingSafeEqual } from "node:crypto";
import { sql } from "@/lib/db";
import { stopKey } from "@/lib/account/icount";

// "Stop these reminders" link in iCount reminder emails (WordPress ?tc_icb_stop=).
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams; const u = q.get("u") ?? "", k = q.get("k") ?? "";
  const want = stopKey(u);
  if (u && k.length === want.length && timingSafeEqual(Buffer.from(k), Buffer.from(want)))
    await sql`insert into member_icount (user_id, muted) select ${u}, true where exists (select 1 from "user" where id = ${u}) on conflict (user_id) do update set muted = true, updated_at = now()`;
  return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Reminders stopped</title><body style="font:16px/1.5 Arial,sans-serif;max-width:560px;margin:60px auto;padding:0 16px"><p>Done. We won’t send you any more iCount reminder emails.</p><p><a href="/">Back to Tokunbo Central</a></p>',
    { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
