import { sql } from "@/lib/db";
import { TYPES } from "@/lib/notify";
import { json, denied, member, body } from "@/lib/notify/api";

export const dynamic = "force-dynamic";
/** Types the member muted. Account notices can't be muted. */
export async function POST(req: Request) {
  const me = await member(req);
  if (!me) return denied();
  const b = await body(req);
  const off = [...new Set((Array.isArray(b.off) ? b.off : []).map(String).filter((k) => TYPES[k]?.[2]))];
  await sql`insert into notification_prefs (user_id, off) values (${me}, ${off}) on conflict (user_id) do update set off = excluded.off`;
  return json({ off });
}
