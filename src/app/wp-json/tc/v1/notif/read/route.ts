import { sql } from "@/lib/db";
import { unread } from "@/lib/notify";
import { json, denied, member, body } from "@/lib/notify/api";

export const dynamic = "force-dynamic";
/** Mark all, one link, or a list of ids as read (or unread). */
export async function POST(req: Request) {
  const me = await member(req);
  if (!me) return denied();
  const b = await body(req);
  if (b.all) await sql`update notifications set is_read = true where user_id = ${me} and not is_read`;
  else if (typeof b.url === "string" && b.url) {
    const u = b.url.replace(/^https?:\/\/[^/]+/, ""), base = u.split("#")[0]!;
    await sql`update notifications set is_read = true where user_id = ${me} and not is_read and (url = ${u} or url = ${base})`;
  } else {
    const ids = (Array.isArray(b.ids) ? b.ids : []).map(Number).filter((n) => n > 0).slice(0, 100);
    if (ids.length) await sql`update notifications set is_read = ${!b.unread} where user_id = ${me} and id = any(${ids}::bigint[])`;
  }
  return json({ unread: await unread(me) });
}
