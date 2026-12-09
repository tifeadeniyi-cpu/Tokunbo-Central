import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { sql } from "@/lib/db";
import { auth } from "@/lib/auth";
import { STAFF_ROLES } from "@/lib/staff";
import { avatarSrc } from "@/lib/write/core";

/* Member connections and private messages, ported from WordPress snippets 162 (TC: Member connections) and
   156 (TC: Private messages). Members message freely once connected; a first message to someone you're not
   connected with arrives as a message request and sends a connection request at the same time. */

export type Me = { id: string; name: string; staff: boolean };
export const json = (d: unknown, status = 200) => Response.json(d, { status, headers: { "Cache-Control": "no-store" } });
export const err = (message: string, status = 400, code = "tc_dm") => json({ code, message, data: { status } }, status);

export async function me(req: Request): Promise<Me | null> {
  if (req.method !== "GET") {
    const origin = req.headers.get("origin");
    if (origin && new URL(origin).host !== req.headers.get("host")) return null;
  }
  const s = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  if (!s) return null;
  return { id: s.user.id, name: s.user.name, staff: STAFF_ROLES.has((s.user as { role?: string }).role ?? "") };
}

export async function body(req: Request): Promise<Record<string, unknown>> {
  try { return (await req.json()) as Record<string, unknown>; } catch { return {}; }
}

export const pair = (a: string, b: string): [string, string] => (a < b ? [a, b] : [b, a]);
const dec = (s: string) => s.replace(/&amp;/g, "&").replace(/&#0?39;|&#8217;/g, "’").replace(/&quot;/g, '"');

/* ---------- encryption at rest (AES-256-GCM; key derived from the app's auth secret, like WordPress used AUTH_KEY) ---------- */
function key() {
  const s = process.env.BETTER_AUTH_SECRET;
  if (!s) throw new Error("no key");
  return createHash("sha256").update(`${s}|tc-dm-v1`).digest();
}
export function enc(text: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const ct = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return "v1:" + Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64");
}
export function decText(s: string) {
  try {
    if (!s.startsWith("v1:")) return "";
    const b = Buffer.from(s.slice(3), "base64");
    if (b.length < 29) return "";
    const d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
  } catch { return ""; }
}

/* ---------- members ---------- */
export type U = { id: string; name: string; avatar: string; url: string };
type Row = { id: string; name: string; image: string | null; slug: string | null };
const out = (r: Row | undefined): U => (r ? { id: r.id, name: dec(r.name), avatar: avatarSrc(r.name, r.image), url: r.slug ? `/participant/${encodeURIComponent(r.slug)}/` : "" } : { id: "", name: "Former member", avatar: "", url: "" });

export async function users(ids: string[]): Promise<Map<string, U>> {
  const rows = ids.length ? (await sql`select u.id, u.name, u.image, p.slug from "user" u left join member_profiles p on p.user_id = u.id where u.id = any(${ids}::text[])`) as Row[] : [];
  const m = new Map(rows.map((r) => [r.id, out(r)]));
  for (const i of ids) if (!m.has(i)) m.set(i, out(undefined));
  return m;
}
export async function user(id: string) { return (await users([id])).get(id)!; }

export async function exists(id: string) {
  const [r] = (await sql`select 1 from "user" where id = ${id}`) as unknown[];
  return Boolean(r);
}
export async function isStaff(id: string) {
  const [r] = (await sql`select role from "user" where id = ${id}`) as { role: string | null }[];
  return STAFF_ROLES.has(r?.role ?? "");
}

/** Can sign in and use messages: email confirmed (or staff) and not suspended in the admin portal. */
export async function active(id: string) {
  type R = { ok: boolean; role: string | null; banned: boolean };
  let rows: R[];
  try {
    rows = (await sql`select "emailVerified" ok, role,
        exists (select 1 from admin_member_restrictions x where x.user_id = u.id and x.scope in ('account', 'community') and x.lifted_at is null
          and x.starts_at <= now() and (x.ends_at is null or x.ends_at > now())) banned
      from "user" u where id = ${id}`) as R[];
  } catch {
    rows = (await sql`select "emailVerified" ok, role, false banned from "user" where id = ${id}`) as R[];
  }
  const r = rows[0];
  if (!r || r.banned) return false;
  return r.ok || STAFF_ROLES.has(r.role ?? "");
}

export type Settings = { dm_allow: "all" | "none"; dm_email: boolean; blocked: string[] };
export async function settings(id: string): Promise<Settings> {
  const [r] = (await sql`select dm_allow, dm_email, blocked from member_settings where user_id = ${id}`) as Settings[];
  return r ?? { dm_allow: "all", dm_email: true, blocked: [] };
}
export const allows = async (id: string) => (await settings(id)).dm_allow !== "none";
export const blocks = async (id: string) => (await settings(id)).blocked;
export async function blockedBetween(a: string, b: string) {
  const [x, y] = await Promise.all([blocks(a), blocks(b)]);
  return x.includes(b) || y.includes(a);
}

/* ---------- connections ---------- */
type Conn = { ua: string; ub: string; requester: string; status: string; updated_at: string };
export async function connRow(a: string, b: string) {
  const [x, y] = pair(a, b);
  const [r] = (await sql`select ua, ub, requester, status, updated_at from member_connections where ua = ${x} and ub = ${y}`) as Conn[];
  return r ?? null;
}
/** connected | sent | received | none, from `me`'s side. A decline looks like "sent" to the person who asked. */
export async function connState(meId: string, other: string) {
  const r = await connRow(meId, other);
  if (!r) return "none";
  if (r.status === "accepted") return "connected";
  if (r.requester === meId) return "sent";
  return r.status === "pending" ? "received" : "none";
}
export async function pendingCount(id: string) {
  const [r] = (await sql`select count(*)::int n from member_connections where status = 'pending' and requester <> ${id} and (ua = ${id} or ub = ${id})`) as { n: number }[];
  return r?.n ?? 0;
}
export async function nameOf(id: string) {
  const [r] = (await sql`select name, email from "user" where id = ${id}`) as { name: string; email: string }[];
  return r ? { name: dec(r.name), email: r.email } : { name: "A member", email: "" };
}
