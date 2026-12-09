import { sql } from "@/lib/db";
import { allow } from "@/lib/throttle";
import { me, json, err, body, pair, connRow, connState, pendingCount, blocks, active } from "@/lib/members/core";
import { people, canRequest, request, accept, decline, ConnError } from "@/lib/members/conn";

/* /wp-json/tc/v1/conn/{state,request,respond,cancel,remove,list,people}: same shape as WordPress, signed-in members only. */
export const dynamic = "force-dynamic";
const no = () => err("Please sign in to connect with members.", 401, "tc_conn");
type Ctx = { params: Promise<{ action: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const m = await me(req);
  if (!m) return no();
  const { action } = await params;
  const q = new URL(req.url).searchParams;
  if (action === "state") {
    const u = q.get("user") ?? "";
    return json({ state: await connState(m.id, u), can: await canRequest(m.id, u) });
  }
  if (action === "list") {
    const type = q.get("type");
    const rows = (type === "received"
      ? await sql`select ua, ub, updated_at from member_connections where status = 'pending' and requester <> ${m.id} and (ua = ${m.id} or ub = ${m.id}) order by updated_at desc limit 200`
      : type === "sent"
        ? await sql`select ua, ub, updated_at from member_connections where status in ('pending', 'declined') and requester = ${m.id} order by updated_at desc limit 200`
        : await sql`select ua, ub, updated_at from member_connections where status = 'accepted' and (ua = ${m.id} or ub = ${m.id}) order by updated_at desc limit 500`) as { ua: string; ub: string; updated_at: string }[];
    const others = rows.map((r) => (r.ua === m.id ? r.ub : r.ua));
    const ppl = await people(others);
    const out = [];
    for (let i = 0; i < rows.length; i++) {
      const u = ppl.get(others[i]!)!;
      if (!u.id) continue;
      out.push({ ...u, state: await connState(m.id, u.id), at: new Date(rows[i]!.updated_at).toISOString() });
    }
    return json({ users: out, pending: await pendingCount(m.id) });
  }
  if (action === "people") {
    const term = (q.get("q") ?? "").trim().slice(0, 80);
    const page = Math.max(1, Number(q.get("page")) || 1), per = 24;
    if (!(await allow(`pp:${m.id}`, 300, 3600))) return err("Too many searches. Please wait a little.", 429, "tc_conn");
    const like = `%${term.replace(/[%_\\]/g, "")}%`;
    const blocked = await blocks(m.id);
    const ids = (await sql`select u.id from "user" u left join member_settings s on s.user_id = u.id left join member_profiles mp on mp.user_id = u.id
      where u.id <> ${m.id} and coalesce(s.dm_allow, 'all') <> 'none' and not (u.id = any(${blocked}::text[]))
        and (${term} = '' or u.name ilike ${like} or mp.slug ilike ${like} or s.location ilike ${like})
      order by u."createdAt" desc limit ${per + 1} offset ${(page - 1) * per}`) as { id: string }[];
    const pageIds = ids.slice(0, per).map((r) => r.id);
    const ppl = await people(pageIds);
    const out = [];
    for (const id of pageIds) {
      const theirs = (await sql`select blocked from member_settings where user_id = ${id}`) as { blocked: string[] }[];
      if (theirs[0]?.blocked.includes(m.id) || !(await active(id))) continue;
      out.push({ ...ppl.get(id)!, state: await connState(m.id, id) });
    }
    return json({ users: out, more: ids.length > per, pending: await pendingCount(m.id) });
  }
  return err("Not found.", 404, "tc_conn");
}

export async function POST(req: Request, { params }: Ctx) {
  const m = await me(req);
  if (!m) return no();
  const { action } = await params;
  const b = await body(req);
  const u = String(b.user ?? "");
  try {
    if (action === "request") return json({ state: await request(m.id, u, m.staff) });
    if (action === "respond") return json({ state: b.accept ? await accept(m.id, u) : await decline(m.id, u) });
    if (action === "cancel") {
      const r = await connRow(m.id, u);
      if (r && r.status !== "accepted" && r.requester === m.id) { const [x, y] = pair(m.id, u); await sql`delete from member_connections where ua = ${x} and ub = ${y}`; }
      return json({ state: await connState(m.id, u) });
    }
    if (action === "remove") {
      const r = await connRow(m.id, u);
      if (r && r.status === "accepted") { const [x, y] = pair(m.id, u); await sql`delete from member_connections where ua = ${x} and ub = ${y}`; }
      return json({ state: await connState(m.id, u) });
    }
  } catch (e) {
    if (e instanceof ConnError) return err(e.message, e.status, "tc_conn");
    throw e;
  }
  return err("Not found.", 404, "tc_conn");
}
