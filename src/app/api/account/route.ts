import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { sendAccountMail, siteOrigin } from "@/lib/mail";
import { allow } from "@/lib/throttle";
import { FIELDS, ROLE_KEYS, DASH } from "@/lib/account/dashboard";

export const dynamic = "force-dynamic";

// Forms on the member dashboard (WordPress admin_post_tcrw_goals, tcrw_listing, tc_sr_close, tc_privacy_req)
// and the confirmation link that privacy request emails carry (GET ?confirm=token).
const TEAM = "info@tokunbocentral.com";
const go = (req: NextRequest, path: string) => NextResponse.redirect(new URL(path, req.url), 303);

export async function GET(req: NextRequest) {
  const t = String(req.nextUrl.searchParams.get("confirm") ?? "");
  if (!/^[a-f0-9]{48}$/.test(t)) return go(req, `${DASH}?priv=bad#settings`);
  const [r] = (await sql`update privacy_requests set status = 'confirmed', confirmed_at = now() where token = ${t} and status = 'pending' and created_at > now() - interval '7 days'
    returning id::text, email, kind, user_id`) as { id: string; email: string; kind: string; user_id: string | null }[];
  if (!r) return go(req, `${DASH}?priv=bad#settings`);
  const what = r.kind === "export" ? "a copy of their data" : "deletion of their account and data";
  await sendAccountMail(TEAM, `Confirmed privacy request #${r.id}: ${r.kind === "export" ? "data export" : "account deletion"}`,
    `${r.email} confirmed a request for ${what}.\n\nRequest #${r.id}, member id ${r.user_id ?? "unknown"}.\nPlease handle it within 30 days and reply to the member when it's done.`, r.email).catch(() => false);
  return go(req, `${DASH}?priv=confirmed#settings`);
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.nextUrl.host) return new NextResponse("Bad origin", { status: 403 });
  const s = await auth.api.getSession({ headers: req.headers });
  if (!s) return go(req, `/sign-in/?redirect_to=${encodeURIComponent(DASH)}`);
  const u = s.user as { id: string; name: string; email: string; wpUserId?: number | null };
  const f = await req.formData();
  const action = String(f.get("action") ?? "");

  if (action === "tcrw_goals") {
    const g = f.getAll("g[]").map(String).filter((x) => (ROLE_KEYS as readonly string[]).includes(x));
    await sql`insert into member_goals (user_id, goals) values (${u.id}, ${[...new Set(g)]}) on conflict (user_id) do update set goals = excluded.goals, updated_at = now()`;
    return go(req, `${DASH}?goals_saved=1`);
  }

  if (action === "tcrw_listing") {
    const id = String(f.get("l") ?? ""), ws = String(f.get("ws") ?? "") === "business" ? "business" : "faith";
    if (!/^\d{1,12}$/.test(id) || !u.wpUserId) return new NextResponse("Sorry, you cannot edit this listing.", { status: 403 });
    const [l] = (await sql`select directory::text directory from listings where wp_id = ${id} and owner_wp_user = ${u.wpUserId}`) as { directory: string }[];
    if (!l) return new NextResponse("Sorry, you cannot edit this listing.", { status: 403 });
    const noun = l.directory === "church" ? "church" : l.directory === "mosque" ? "mosque" : "business";
    const set: Record<string, string> = {}; const del: string[] = [];
    for (const g of Object.values(FIELDS(noun))) for (const [key, fd] of Object.entries(g[1])) {
      const raw = f.get(`f[${key}]`); if (raw === null) continue;
      let v = String(raw).replace(/<[^>]*>/g, "");
      if (fd[1] === "area") v = v.replace(/\r/g, "").trim().slice(0, 2000);
      else if (fd[1] === "email") v = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? v.trim().slice(0, 200) : "";
      else if (fd[1] === "url") { v = v.trim(); v = v ? (/^https?:\/\//i.test(v) ? v : `https://${v}`).slice(0, 300) : ""; if (v && !/^https?:\/\/[^\s"'<>]+$/i.test(v)) v = ""; }
      else v = v.replace(/\s+/g, " ").trim().slice(0, 200);
      if (v) set[key] = v; else del.push(key);
    }
    set.tc_owner_updated = String(Math.floor(Date.now() / 1000));
    await sql`update listings set meta = (coalesce(meta, '{}'::jsonb) - ${del}::text[]) || ${JSON.stringify(set)}::jsonb, modified_at = now() where wp_id = ${id}`;
    return go(req, `${DASH}?ws=${ws}&l=${id}&saved=1#top`);
  }

  if (action === "tc_sr_close") {
    const r = String(f.get("r") ?? "");
    if (/^\d{1,12}$/.test(r)) await sql`update service_requests set open = false, closed_at = now() where id = ${r} and user_id = ${u.id} and open`;
    return go(req, `${DASH}?closed=1#requests`);
  }

  if (action === "tc_privacy_req") {
    const kind = String(f.get("type") ?? "") === "remove" ? "remove" : "export";
    const [open] = (await sql`select 1 from privacy_requests where user_id = ${u.id} and kind = ${kind} and (status = 'confirmed' or (status = 'pending' and created_at > now() - interval '7 days')) limit 1`) as unknown[];
    if (open || !(await allow(`priv:${u.id}`, 4, 86400))) return go(req, `${DASH}?priv=dup#settings`);
    const token = randomBytes(24).toString("hex");
    await sql`insert into privacy_requests (user_id, email, kind, token) values (${u.id}, ${u.email}, ${kind}, ${token})`;
    const link = `${siteOrigin()}/api/account/?confirm=${token}`;
    const what = kind === "export" ? "Export Personal Data" : "Erase Personal Data";
    await sendAccountMail(u.email, `[Tokunbo Central] Confirm Action: ${what}`,
      `Howdy,\n\nA request has been made to perform the following action on your account:\n\n     ${what}\n\nTo confirm this, please click on the following link:\n${link}\n\nYou can safely ignore and delete this email if you do not want to take this action.\n\nRegards,\nAll at Tokunbo Central\n${siteOrigin()}`).catch(() => false);
    return go(req, `${DASH}?priv=sent#settings`);
  }

  return go(req, DASH);
}
