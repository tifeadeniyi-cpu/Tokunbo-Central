import { sql } from "@/lib/db";
import { unread } from "@/lib/notify";
import { json, denied, member, body } from "@/lib/notify/api";

export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  const me = await member(req);
  if (!me) return denied();
  const b = await body(req);
  await sql`delete from notifications where id = ${Number(b.id) || 0} and user_id = ${me}`;
  return json({ unread: await unread(me) });
}
