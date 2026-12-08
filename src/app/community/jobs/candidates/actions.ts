"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { STAFF_ROLES } from "@/lib/staff";
import { sendAccountMail, siteOrigin } from "@/lib/mail";
import { candPath, loadByKey, searchAccess } from "@/lib/candidate-search";

const BASE = "/community/jobs/candidates/";
const FIELDS = ["q", "loc", "cat", "type", "exp"] as const;
const qs = (o: Record<string, string>) => { const p = new URLSearchParams(Object.entries(o).filter(([, v]) => v)); const s = p.toString(); return s ? `?${s}` : ""; };

async function me() {
  const s = await auth.api.getSession({ headers: await headers() });
  return s ? (s.user as { id: string; name: string; email: string; role?: string | null; wpUserId?: number | null }) : null;
}

/** Card payment for passes arrives with the Stripe step; until then the buttons say so, like WordPress without a payment link. */
export async function buyPass(f: FormData) {
  const u = await me();
  if (!u) redirect(`/sign-in/?redirect_to=${encodeURIComponent(BASE)}`);
  void f;
  redirect(`${BASE}?pay=unavailable#cs-pay`);
}

export async function saveSearch(f: FormData) {
  const u = await me();
  if (!u) redirect(`/sign-in/?redirect_to=${encodeURIComponent(BASE)}`);
  const s = Object.fromEntries(FIELDS.map((k) => [k, String(f.get(k) ?? "").trim().slice(0, 120)])) as Record<string, string>;
  const [n] = (await sql`select count(*)::int n from candidate_saved_searches where user_id = ${u.id}`) as { n: number }[];
  if ((n?.n ?? 0) >= 5) redirect(`${BASE}${qs({ ...s, ss: "max" })}`);
  await sql`insert into candidate_saved_searches (user_id, q, loc, cat, type, exp) values (${u.id}, ${s.q}, ${s.loc}, ${s.cat}, ${s.type}, ${s.exp})`;
  redirect(`${BASE}${qs({ ...s, ss: "1" })}`);
}

export async function unsaveSearch(f: FormData) {
  const u = await me();
  const id = String(f.get("id") ?? "");
  if (u && /^\d{1,12}$/.test(id)) await sql`delete from candidate_saved_searches where id = ${id} and user_id = ${u.id}`;
  redirect(BASE);
}

export async function contactCandidate(f: FormData) {
  const u = await me();
  const key = String(f.get("c") ?? "");
  const c = /^[A-Za-z0-9]{1,64}$/.test(key) ? await loadByKey(key) : null;
  const back = c ? candPath({ ...c, first: c.contact?.first }) : BASE;
  if (!u) redirect(`/sign-in/?redirect_to=${encodeURIComponent(back)}`);
  const msg = String(f.get("msg") ?? "").trim().slice(0, 2000);
  const access = await searchAccess(u);
  const [n] = (await sql`select count(*)::int n from candidate_contacts where employer_user_id = ${u.id} and created_at > now() - interval '1 day'`) as { n: number }[];
  if (!c || c.user_id === u.id || !access.contact || (n?.n ?? 0) >= 20 || msg.length < 10 || !c.discoverable || c.admin_status !== "active") redirect(`${back}?ct=err`);
  const [biz] = u.wpUserId ? ((await sql`select name, path from public_listings where owner_wp_user = ${u.wpUserId} order by name limit 1`) as { name: string; path: string }[]) : [];
  const who = biz ? `${u.name} (${biz.name})` : u.name;
  const ok = await sendAccountMail(c.contact?.email || c.email, "An employer wants to talk to you in the Community",
    `Hi ${c.contact?.first || c.name},\n\n${who} saw your candidate profile in the Community and sent you this message:\n\n${msg}\n\n` +
    (biz ? `Business profile: ${siteOrigin()}${biz.path}\n` : "") +
    `Reply to this email to answer them directly.\n\nStay safe: a real employer will never ask you to pay a fee or send ID numbers or bank details before an interview. Report anything suspicious to info@tokunbocentral.com.\n\nManage your profile: ${siteOrigin()}/community/jobs/profile/`,
    `${u.name.replace(/[<>"\r\n]/g, "")} <${u.email}>`);
  await sql`insert into candidate_contacts (employer_user_id, candidate_user_id, delivered) values (${u.id}, ${c.user_id}, ${ok})`;
  redirect(`${back}?ct=${ok ? "sent" : "err"}`);
}

/** Staff hide or unhide a profile from search (tc_cand_block). Uses the admin portal's restriction field. */
export async function toggleHidden(f: FormData) {
  const u = await me();
  const key = String(f.get("c") ?? "");
  const c = /^[A-Za-z0-9]{1,64}$/.test(key) ? await loadByKey(key) : null;
  if (!u || !STAFF_ROLES.has(u.role ?? "") || !c) redirect(BASE);
  const hide = c.admin_status === "active";
  await sql`update candidate_profiles set admin_status = ${hide ? "restricted" : "active"}, restriction_reason = ${hide ? "Hidden from the public profile page" : ""} where user_id = ${c.user_id}`;
  redirect(candPath({ ...c, first: c.contact?.first }));
}
