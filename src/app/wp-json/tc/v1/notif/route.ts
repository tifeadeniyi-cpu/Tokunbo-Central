import { sql } from "@/lib/db";
import { TYPES, unread } from "@/lib/notify";
import { json, denied, member } from "@/lib/notify/api";

export const dynamic = "force-dynamic";
type Row = { id: number; type: string; title: string; body: string; url: string; is_read: boolean; cnt: number; created_at: string; actor_name: string | null; actor_image: string | null };

/** GET /wp-json/tc/v1/notif: the member's own notifications, newest first. */
export async function GET(req: Request) {
  const me = await member(req);
  if (!me) return denied();
  const q = new URL(req.url).searchParams;
  const lim = Math.min(50, Math.max(5, Number(q.get("limit")) || 20));
  const before = Number(q.get("before")) || null;
  const type = q.get("type") && TYPES[q.get("type")!] ? q.get("type") : null;
  const rows = (await sql`select n.id::int, n.type, n.title, n.body, n.url, n.is_read, n.cnt, n.created_at, a.name actor_name, a.image actor_image
    from notifications n left join "user" a on a.id = n.actor_id
    where n.user_id = ${me} and (${before}::bigint is null or n.id < ${before}::bigint) and (${q.get("unread") ? true : false} = false or not n.is_read)
      and (${type}::text is null or n.type = ${type}::text)
    order by n.id desc limit ${lim + 1}`) as Row[];
  const out: Record<string, unknown> = {
    items: rows.slice(0, lim).map((r) => ({ id: r.id, type: r.type, title: r.title, body: r.body, url: r.url, read: r.is_read, cnt: r.cnt, at: new Date(r.created_at).toISOString(),
      actor: r.actor_name ? { name: r.actor_name, avatar: r.actor_image && /^https?:\/\/|^\//.test(r.actor_image) ? r.actor_image : null } : null })),
    more: rows.length > lim, unread: await unread(me),
  };
  if (q.get("prefs")) {
    const [p] = (await sql`select off from notification_prefs where user_id = ${me}`) as { off: string[] }[];
    const off = p?.off ?? [];
    out.prefs = Object.entries(TYPES).map(([key, v]) => ({ key, label: v[0], desc: v[1], can: v[2], on: !off.includes(key) }));
  }
  return json(out);
}
