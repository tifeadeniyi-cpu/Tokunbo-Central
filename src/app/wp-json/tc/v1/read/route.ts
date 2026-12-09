import { createHash } from "node:crypto";
import { sql } from "@/lib/db";
import { allow, clientIp } from "@/lib/throttle";
import { dayKey } from "@/lib/write/core";

export const dynamic = "force-dynamic";

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|wget|python|scrapy|facebookexternalhit|embedly/i;

/** Real reads (WordPress /tc/v1/read, snippet 75): one per visitor per story every 6 hours, bots ignored; also counted per day for author insights. */
export async function POST(req: Request) {
  let id = 0;
  try { id = Number((await req.formData()).get("id")) || 0; } catch { /* no body */ }
  if (!id) id = Number(new URL(req.url).searchParams.get("id")) || 0;
  const ua = req.headers.get("user-agent") ?? "";
  if (!id || !ua || BOT.test(ua)) return Response.json({ ok: 0 });
  const live = (await sql`select 1 from posts where wp_id = ${id} and status = 'publish'`) as unknown[];
  if (!live.length) return Response.json({ ok: 0 });
  const k = createHash("md5").update(`${await clientIp()}|${ua}|${id}`).digest("hex");
  if (!(await allow(`rd:${k}`, 1, 6 * 3600))) return Response.json({ ok: 0 });
  await sql`insert into post_views (post_wp_id, total) values (${id}, 1) on conflict (post_wp_id) do update set total = post_views.total + 1`;
  await sql`insert into post_views_daily (post_wp_id, day, views) values (${id}, ${dayKey(new Date())}::date, 1) on conflict (post_wp_id, day) do update set views = post_views_daily.views + 1`;
  return Response.json({ ok: 1 });
}
