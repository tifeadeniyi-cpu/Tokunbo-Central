import { sql } from "@/lib/db";
import { allow } from "@/lib/throttle";
import { sendAccountMail, siteOrigin } from "@/lib/mail";
import { notify } from "@/lib/notify";
import { me, json, err, body, pair, enc, decText, user, users, exists, isStaff, active, allows, settings, blockedBetween, connState, nameOf, type Me } from "@/lib/members/core";
import { accept, request, canRequest, ConnError } from "@/lib/members/conn";

/* /wp-json/tc/v1/dm/*: private messages, same shape as WordPress. Signed-in members only; a member only ever
   reads conversations they are part of. Message text is encrypted at rest and never put in emails. */
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ p: string[] }> };
type Conv = { id: number; ua: string; ub: string; created_at: string; last_at: string; last_by: string | null; ra: string | null; rb: string | null; ha: string | null; hb: string | null; na: string | null; nb: string | null; req: string | null };

const iso = (d: string | null) => (d ? new Date(d).toISOString() : null);
const side = (c: Conv | null | undefined, uid: string) => (!c ? "" : c.ua === uid ? "a" : c.ub === uid ? "b" : "");
const other = (c: Conv, uid: string) => (c.ua === uid ? c.ub : c.ua);
const reqflag = (c: Conv, uid: string) => (!c.req ? "" : c.req === uid ? "out" : "in");
async function getConv(id: number) { const [c] = (await sql`select * from dm_conversations where id = ${id}`) as Conv[]; return c ?? null; }
async function findConv(a: string, b: string) { const [x, y] = pair(a, b); const [c] = (await sql`select * from dm_conversations where ua = ${x} and ub = ${y}`) as Conv[]; return c ?? null; }

async function canMessage(meId: string, to: string, existing: boolean) {
  if (!to || to === meId || !(await exists(to))) return "This member could not be found.";
  if (await blockedBetween(meId, to)) return "You can’t message this member.";
  if (!(await active(to))) return "This member can’t receive messages right now.";
  if (!existing && !(await allows(to))) return "This member isn’t accepting new messages.";
  return "";
}

async function unreadCount(uid: string) {
  const [r] = (await sql`select count(*)::int n from dm_conversations where
    (ua = ${uid} and last_by <> ${uid} and last_by is not null and (ra is null or ra < last_at) and (ha is null or last_at > ha))
    or (ub = ${uid} and last_by <> ${uid} and last_by is not null and (rb is null or rb < last_at) and (hb is null or last_at > hb))`) as { n: number }[];
  return r?.n ?? 0;
}

/* Email alert: never includes the message text; at most one per conversation every 30 minutes. */
async function alert(c: Conv, to: string, from: string, isReq: boolean) {
  const s = await settings(to);
  if (!s.dm_email) return;
  const col = side(c, to) === "a" ? c.na : c.nb;
  if (col && new Date(col).getTime() > Date.now() - 30 * 60_000) return;
  const u = await nameOf(to), f = await nameOf(from);
  if (!u.email) return;
  if (side(c, to) === "a") await sql`update dm_conversations set na = now() where id = ${c.id}`;
  else await sql`update dm_conversations set nb = now() where id = ${c.id}`;
  const url = `${siteOrigin()}/messages/?c=${c.id}`;
  if (isReq) {
    await sendAccountMail(u.email, `${f.name} sent you a message request`, `Hi ${u.name},\n\n${f.name} would like to connect with you on Tokunbo Central and sent you a message request.\n\nAccept to connect and reply, or decline: ${url}\n\nFor your privacy we never include message text in emails. You only see more messages from people once you accept their request.\n\nYou can turn these emails off any time in Messages > Settings.`);
    return;
  }
  await sendAccountMail(u.email, `${f.name} sent you a private message`, `Hi ${u.name},\n\n${f.name} sent you a private message on Tokunbo Central.\n\nRead and reply: ${url}\n\nFor your privacy we never include message text in emails. Only you and ${f.name} can read your conversation.\n\nYou can turn these emails off any time in Messages > Settings.`);
}

const no = () => err("Please sign in to use messages.", 401);

export async function GET(req: Request, { params }: Ctx) {
  const m = await me(req);
  if (!m) return no();
  const p = (await params).p;
  const q = new URL(req.url).searchParams;

  if (p[0] === "convs") {
    const rows = (await sql`select * from dm_conversations where (ua = ${m.id} and (ha is null or last_at > ha)) or (ub = ${m.id} and (hb is null or last_at > hb)) order by last_at desc limit 60`) as Conv[];
    const blocked = (await settings(m.id)).blocked;
    const us = await users(rows.map((c) => other(c, m.id)));
    const out = [];
    for (const c of rows) {
      const [last] = (await sql`select sender, body, created_at from dm_messages where conv_id = ${c.id} order by id desc limit 1`) as { sender: string; body: string; created_at: string }[];
      if (!last) continue;
      const o = other(c, m.id), r = side(c, m.id) === "a" ? c.ra : c.rb;
      out.push({ id: Number(c.id), user: us.get(o), last: { mine: last.sender === m.id, text: decText(last.body).replace(/\s+/g, " ").slice(0, 90), at: iso(last.created_at) },
        unread: c.last_by !== m.id && (!r || new Date(r) < new Date(c.last_at)), blocked: blocked.includes(o), req: reqflag(c, m.id) });
    }
    return json({ convs: out, unread: await unreadCount(m.id) });
  }

  if (p[0] === "conv" && p[1]) {
    const c = await getConv(Number(p[1]));
    const s = side(c, m.id);
    if (!c || !s) return err("Conversation not found.", 404);
    const hid = s === "a" ? c.ha : c.hb;
    const after = Number(q.get("after")) || 0, before = Number(q.get("before")) || 0;
    type M = { id: number; sender: string; body: string; created_at: string };
    const rows = after
      ? (await sql`select id::int, sender, body, created_at from dm_messages where conv_id = ${c.id} and (${hid}::timestamptz is null or created_at > ${hid}::timestamptz) and id > ${after} order by id asc limit 100`) as M[]
      : ((await sql`select id::int, sender, body, created_at from dm_messages where conv_id = ${c.id} and (${hid}::timestamptz is null or created_at > ${hid}::timestamptz) and (${before} = 0 or id < ${before}) order by id desc limit 30`) as M[]).reverse();
    const o = other(c, m.id);
    if (rows.length || !after) {
      if (s === "a") await sql`update dm_conversations set ra = now() where id = ${c.id}`;
      else await sql`update dm_conversations set rb = now() where id = ${c.id}`;
    }
    return json({ id: Number(c.id), user: await user(o), msgs: rows.map((x) => ({ id: x.id, mine: x.sender === m.id, body: decText(x.body), at: iso(x.created_at) })),
      more: !after && rows.length >= 30, seen: iso(s === "a" ? c.rb : c.ra), blocked: (await settings(m.id)).blocked.includes(o),
      can: await canMessage(m.id, o, true), req: reqflag(c, m.id), conn: await connState(m.id, o) });
  }

  if (p[0] === "unread") return json({ unread: await unreadCount(m.id) });

  if (p[0] === "users") {
    const term = (q.get("q") ?? "").trim();
    if (term.length < 2) return json({ users: [] });
    if (!(await allow(`dmu:${m.id}`, 120, 3600))) return err("Too many searches. Please wait a little.", 429);
    const t = term.replace(/[%_\\]/g, "");
    const ids = (await sql`select id from "user" where id <> ${m.id} and (name ilike ${"%" + t + "%"} or exists (select 1 from member_profiles mp where mp.user_id = "user".id and mp.slug ilike ${"%" + t + "%"}))
      order by (name ilike ${t + "%"}) desc, name asc limit 40`) as { id: string }[];
    const out = [];
    for (const { id } of ids) {
      if (out.length >= 8) break;
      if ((await canMessage(m.id, id, Boolean(await findConv(m.id, id)))) === "") out.push(await user(id));
    }
    return json({ users: out });
  }

  if (p[0] === "user" && p[1]) {
    const u = decodeURIComponent(p[1]);
    const c = await findConv(m.id, u), s = side(c, m.id);
    const hid = c ? (s === "a" ? c.ha : c.hb) : null;
    const visible = Boolean(c && (!hid || new Date(c.last_at) > new Date(hid)));
    return json({ user: await user(u), conv: visible ? Number(c!.id) : 0, can: await canMessage(m.id, u, Boolean(c)), conn: await connState(m.id, u), staff: m.staff || (await isStaff(u)) });
  }

  if (p[0] === "resolve") {
    const slugs = (q.get("slugs") ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean).slice(0, 40);
    const rows = slugs.length ? (await sql`select user_id id, lower(slug) slug from member_profiles where lower(slug) = any(${slugs}::text[]) and user_id <> ${m.id}`) as { id: string; slug: string }[] : [];
    const out: Record<string, unknown> = {};
    for (const r of rows) out[r.slug] = { id: r.id, can: (await canMessage(m.id, r.id, Boolean(await findConv(m.id, r.id)))) === "", conn: await connState(m.id, r.id) };
    return json(out);
  }

  if (p[0] === "settings") return settingsOut(m);
  return err("Not found.", 404);
}

async function settingsOut(m: Me) {
  const s = await settings(m.id);
  const bl = await users(s.blocked);
  return json({ allow: s.dm_allow, email: s.dm_email, blocked: s.blocked.map((id) => bl.get(id)), active: await active(m.id) });
}

export async function POST(req: Request, { params }: Ctx) {
  const m = await me(req);
  if (!m) return no();
  const p = (await params).p;
  const b = await body(req);

  if (p[0] === "send") {
    if (!(await active(m.id))) return err("Please confirm your email address before sending messages. Check your inbox for the link we sent when you joined.", 403);
    const text = String(b.body ?? "").replace(/\r\n/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim();
    if (!text) return err("Please write a message.");
    if (text.length > 2000) return err("Messages can be up to 2,000 characters.");
    let c: Conv | null = null, to = "";
    if (Number(b.conv)) { c = await getConv(Number(b.conv)); if (!side(c, m.id)) return err("Conversation not found.", 404); to = other(c!, m.id); }
    else { to = String(b.to ?? ""); c = await findConv(m.id, to); }
    const why = await canMessage(m.id, to, Boolean(c));
    if (why) return err(why, 403);
    const fresh = !c || !((await sql`select 1 from dm_messages where conv_id = ${c.id} and sender = ${m.id} limit 1`) as unknown[]).length;
    let reqmode = false;
    if (!m.staff && !(await isStaff(to))) {
      let cs = await connState(m.id, to);
      if (cs === "received") { try { await accept(m.id, to); cs = "connected"; c = await findConv(m.id, to); } catch { /* fall through */ } }
      if (cs !== "connected") {
        if (c && c.req === m.id) return err(`Your message request is waiting for ${(await nameOf(to)).name} to accept. You can send more messages once you’re connected.`, 403);
        const why2 = await canRequest(m.id, to);
        if (why2) return err(why2, 403);
        reqmode = true;
      }
    }
    if (!m.staff && !(await allow(`dmm:${m.id}`, 30, 600))) return err("You’re sending messages very quickly. Please wait a few minutes and try again.", 429);
    if (fresh && !m.staff && !(await allow(`dmc:${m.id}:${new Date().toISOString().slice(0, 10)}`, 15, 86400))) return err("You’ve started a lot of new conversations today. Please try again tomorrow.", 429);
    let encd = "";
    try { encd = enc(text); } catch { return err("Could not send securely. Please try again.", 500); }
    if (!c) {
      const [x, y] = pair(m.id, to);
      await sql`insert into dm_conversations (ua, ub) values (${x}, ${y}) on conflict (ua, ub) do nothing`;
      c = await findConv(m.id, to);
      if (!c) return err("Could not start the conversation. Please try again.", 500);
    }
    if (reqmode) { try { await request(m.id, to, m.staff, true); } catch (e) { return err(e instanceof ConnError ? e.message : "Something went wrong.", 429); } }
    const [row] = (await sql`insert into dm_messages (conv_id, sender, body) values (${c.id}, ${m.id}, ${encd}) returning id::int, created_at`) as { id: number; created_at: string }[];
    if (side(c, m.id) === "a") await sql`update dm_conversations set last_at = ${row!.created_at}, last_by = ${m.id}, ra = ${row!.created_at}, req = ${reqmode ? m.id : null} where id = ${c.id}`;
    else await sql`update dm_conversations set last_at = ${row!.created_at}, last_by = ${m.id}, rb = ${row!.created_at}, req = ${reqmode ? m.id : null} where id = ${c.id}`;
    const fresh2 = (await getConv(Number(c.id)))!;
    await alert(fresh2, to, m.id, reqmode);
    const n = (await nameOf(m.id)).name;
    if (reqmode) await notify(to, "messages", `${n} sent you a message request`, { actor: m.id, body: "Accept to connect and reply, or decline. They won’t know if you decline.", url: `/messages/?c=${c.id}`, ckey: `dm:${c.id}` });
    else await notify(to, "messages", `${n} sent you a message`, { actor: m.id, url: `/messages/?c=${c.id}`, ckey: `dm:${c.id}`, titleN: `${n} sent you %n messages` });
    return json({ conv: Number(c.id), req: reqmode ? "out" : "", msg: { id: row!.id, mine: true, body: text, at: iso(row!.created_at) } });
  }

  if (p[0] === "conv" && p[1] && p[2] === "hide") {
    const c = await getConv(Number(p[1]));
    const s = side(c, m.id);
    if (!s) return err("Conversation not found.", 404);
    if (s === "a") await sql`update dm_conversations set ha = now(), ra = now() where id = ${c!.id}`;
    else await sql`update dm_conversations set hb = now(), rb = now() where id = ${c!.id}`;
    return json({ ok: true });
  }

  if (p[0] === "block") {
    const u = String(b.user ?? ""), on = Boolean(b.on);
    if (!u || u === m.id || !(await exists(u))) return err("Member not found.", 404);
    const cur = (await settings(m.id)).blocked;
    const next = on ? [...new Set([...cur, u])] : cur.filter((x) => x !== u);
    await sql`insert into member_settings (user_id, blocked) values (${m.id}, ${next}) on conflict (user_id) do update set blocked = excluded.blocked`;
    return json({ blocked: on });
  }

  if (p[0] === "report") {
    const mid = Number(b.msg) || 0;
    const [msg] = (await sql`select id, conv_id, sender, body, created_at from dm_messages where id = ${mid}`) as { id: number; conv_id: number; sender: string; body: string; created_at: string }[];
    const c = msg ? await getConv(Number(msg.conv_id)) : null;
    if (!msg || !side(c, m.id) || msg.sender === m.id) return err("Message not found.", 404);
    if (!(await allow(`dmr:${m.id}`, 10, 86400))) return err("You’ve sent a lot of reports today. Our team will review them.", 429);
    const why = String(b.why ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
    await sql`insert into dm_reports (msg_id, from_id, by_id, why) values (${mid}, ${msg.sender}, ${m.id}, ${why})`;
    const from = await nameOf(msg.sender), rep = await nameOf(m.id);
    await sendAccountMail("info@tokunbocentral.com", "Private message reported", `A member reported a private message.\n\nReported by: ${rep.name} (${m.id}, ${rep.email})\nSent by: ${from.name} (${msg.sender}, ${from.email})\nReason: ${why || "not given"}\nSent at: ${new Date(msg.created_at).toISOString()}\n\nThe reported message (shared by the member who reported it):\n${decText(msg.body)}\n\nOnly this one message is shared with you. To act, suspend the sender in the admin portal (Members).`);
    return json({ ok: true });
  }

  if (p[0] === "settings") {
    if (b.allow !== undefined && b.allow !== null) await sql`insert into member_settings (user_id, dm_allow) values (${m.id}, ${b.allow === "none" ? "none" : "all"}) on conflict (user_id) do update set dm_allow = excluded.dm_allow`;
    if (b.email !== undefined && b.email !== null) await sql`insert into member_settings (user_id, dm_email) values (${m.id}, ${Boolean(b.email)}) on conflict (user_id) do update set dm_email = excluded.dm_email`;
    return settingsOut(m);
  }
  return err("Not found.", 404);
}
