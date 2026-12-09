import "server-only";
import { earnForConnection } from "@/lib/rewards/engine";
import { sql } from "@/lib/db";
import { allow } from "@/lib/throttle";
import { sendAccountMail, siteOrigin } from "@/lib/mail";
import { notify, readKey } from "@/lib/notify";
import { pair, connRow, connState, exists, blockedBetween, active, allows, settings, users, nameOf, type U } from "./core";

export type PU = U & { loc: string; origin: string; since: string; state?: string; at?: string };

/** People cards: name, photo, location, where they're from, member since. */
export async function people(ids: string[]): Promise<Map<string, PU>> {
  const base = await users(ids);
  const extra = ids.length ? (await sql`select u.id, u."createdAt" created, coalesce(s.location, '') loc,
      o.country, o.town, o.basis
    from "user" u left join member_settings s on s.user_id = u.id left join member_origin o on o.user_id = u.id
    where u.id = any(${ids}::text[])`) as { id: string; created: string; loc: string; country: string | null; town: string | null; basis: string | null }[] : [];
  const m = new Map<string, PU>();
  for (const id of ids) {
    const e = extra.find((x) => x.id === id);
    const origin = e?.country ? `${e.basis === "family" ? "Family from" : "From"} ${e.town ? `${e.town}, ` : ""}${e.country}` : "";
    m.set(id, { ...base.get(id)!, loc: (e?.loc ?? "").slice(0, 60), origin, since: e ? new Date(e.created).toLocaleDateString("en-US", { month: "short", year: "numeric" }) : "" });
  }
  return m;
}

export async function canRequest(meId: string, to: string) {
  if (!to || to === meId || !(await exists(to))) return "This member could not be found.";
  if (await blockedBetween(meId, to)) return "You can’t connect with this member.";
  if (!(await active(meId))) return "Please confirm your email address before connecting with members.";
  if (!(await active(to))) return "This member can’t accept connections right now.";
  if (!(await allows(to))) return "This member isn’t accepting new connections.";
  return "";
}

async function mail(to: string, subject: string, text: string) {
  const s = await settings(to);
  if (!s.dm_email) return;
  const u = await nameOf(to);
  if (u.email) await sendAccountMail(u.email, subject, `Hi ${u.name},\n\n${text}\n\nYou can turn these emails off any time in Messages > Settings.`);
}

export class ConnError extends Error { constructor(m: string, public status = 403) { super(m); } }

/** Send (or re-send) a request. If they already asked you, this accepts. `quiet` skips the email and notification
 *  (a message request already told them). */
export async function request(meId: string, to: string, staff: boolean, quiet = false): Promise<string> {
  const st = await connState(meId, to);
  if (st === "connected") return "connected";
  if (st === "received") return accept(meId, to);
  const why = await canRequest(meId, to);
  if (why) throw new ConnError(why);
  const r = await connRow(meId, to);
  if (r && r.requester === meId) return "sent";
  if (!staff && !(await allow(`cr:${meId}:${new Date().toISOString().slice(0, 10)}`, 40, 86400))) throw new ConnError("You’ve sent a lot of connection requests today. Please try again tomorrow.", 429);
  const [x, y] = pair(meId, to);
  await sql`insert into member_connections (ua, ub, requester, status) values (${x}, ${y}, ${meId}, 'pending')
    on conflict (ua, ub) do update set requester = excluded.requester, status = 'pending', updated_at = now()`;
  if (!quiet) {
    const n = (await nameOf(meId)).name;
    await notify(to, "connections", `${n} wants to connect with you`, { actor: meId, url: "/people/?tab=requests", ckey: `cr:${meId}` });
    await mail(to, `${n} wants to connect with you`, `${n} would like to connect with you on Tokunbo Central.\n\nAccept or decline: ${siteOrigin()}/people/?tab=requests\n\nOnce you’re connected you can message each other privately.`);
  }
  return "sent";
}

export async function accept(meId: string, other: string): Promise<string> {
  const r = await connRow(meId, other);
  if (!r || r.status !== "pending" || r.requester === meId) throw new ConnError("There is no request to accept.", 404);
  const [x, y] = pair(meId, other);
  await sql`update member_connections set status = 'accepted', updated_at = now() where ua = ${x} and ub = ${y}`;
  await earnForConnection(x, y).catch(() => 0);
  await sql`update dm_conversations set req = null where ua = ${x} and ub = ${y}`;
  await readKey(meId, `cr:${other}`);
  const n = (await nameOf(meId)).name;
  await notify(other, "connections", `${n} accepted your connection request`, { actor: meId, body: "You can now message each other freely.", url: `/messages/?to=${encodeURIComponent(meId)}` });
  await mail(other, `${n} accepted your connection request`, `You’re now connected with ${n} on Tokunbo Central, so you can message each other freely.\n\nSay hello: ${siteOrigin()}/messages/?to=${encodeURIComponent(meId)}`);
  return "connected";
}

export async function decline(meId: string, other: string) {
  const r = await connRow(meId, other);
  if (!r || r.status !== "pending" || r.requester === meId) throw new ConnError("There is no request to decline.", 404);
  const [x, y] = pair(meId, other);
  await sql`update member_connections set status = 'declined', updated_at = now() where ua = ${x} and ub = ${y}`;
  // Declining a message request also hides that conversation for me.
  const side = meId === x ? "a" : "b";
  if (side === "a") await sql`update dm_conversations set ha = now(), ra = now() where ua = ${x} and ub = ${y}`;
  else await sql`update dm_conversations set hb = now(), rb = now() where ua = ${x} and ub = ${y}`;
  return "none";
}

export type { U };
