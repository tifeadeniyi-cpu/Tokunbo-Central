"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { sendAccountMail, siteOrigin } from "@/lib/mail";
import { SERVICE_CATEGORIES, optoutKey } from "@/lib/services";
import { allow } from "@/lib/throttle";

export type SrState = { error?: string; ok?: string } | undefined;
const str = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);

async function me() {
  const s = await auth.api.getSession({ headers: await headers() });
  return s?.user as ({ id: string; email: string; name: string; username?: string; wpUserId?: number | null } | undefined);
}

/** Business owners: members who own at least one published business listing. */
async function ownedListing(u: { wpUserId?: number | null }) {
  if (!u.wpUserId) return null;
  const [l] = (await sql`select wp_id::text, name, path from public_listings where directory = 'business' and owner_wp_user = ${u.wpUserId} order by name limit 1`) as { wp_id: string; name: string; path: string }[];
  return l ?? null;
}

export async function postRequest(_p: SrState, f: FormData): Promise<SrState> {
  const u = await me();
  if (!u) return { error: "Please sign in or join free to post a request." };
  if (str(f, "website", 50)) return { error: "Something went wrong." };
  const r = { title: str(f, "title", 140), cat: str(f, "cat", 80), body: str(f, "details", 2000), city: str(f, "city", 80), state: str(f, "state", 80), country: str(f, "country", 80), timing: str(f, "timing", 40), budget: str(f, "budget", 80) };
  if (!SERVICE_CATEGORIES.includes(r.cat)) return { error: "Please choose a category." };
  if (r.title.length < 8) return { error: "Please give your request a short title (at least 8 characters)." };
  if (r.body.length < 20) return { error: "Please describe what you need (at least 20 characters)." };
  if (!r.city || !r.country) return { error: "Please add your city and country." };
  if (f.get("agree") !== "on") return { error: "Please agree to the Community Guidelines." };
  if (!(await allow(`sr:${u.id}`, 3, 86400))) return { error: "You have posted several requests today. Please try again tomorrow." };
  const allowContact = f.get("noallow") !== "on";
  const [row] = (await sql`insert into service_requests (user_id, title, body, category, city, state, country, timing, budget, allow_contact)
    values (${u.id}, ${r.title}, ${r.body}, ${r.cat}, ${r.city}, ${r.state || null}, ${r.country}, ${r.timing || null}, ${r.budget || null}, ${allowContact}) returning id`) as { id: number }[];

  // Tell every business owner in the directory (except the poster and anyone who opted out), as on WordPress.
  const owners = (await sql`select distinct on (u.id) u.id, u.email, u.name, l.name biz from public_listings l join "user" u on u."wpUserId" = l.owner_wp_user
    where l.directory = 'business' and u.id <> ${u.id} and not exists (select 1 from service_request_optout o where o.user_id = u.id)
    order by u.id, l.name limit 300`) as { id: string; email: string; name: string; biz: string }[];
  const loc = [r.city, r.state, r.country].filter(Boolean).join(", ");
  const link = `${siteOrigin()}/community/services/requests/#sr-${row!.id}`;
  let sent = 0;
  for (const o of owners) {
    const ok = await sendAccountMail(o.email, `Service request: ${r.title}`,
      `Hi ${o.name},\n\nA member of the Tokunbo Central community needs help and is asking businesses in our directory for a solution.\n\nREQUEST: ${r.title}\nCategory: ${r.cat}\nLocation: ${loc}${r.timing ? `\nWhen: ${r.timing}` : ""}${r.budget ? `\nBudget: ${r.budget}` : ""}\n\n${r.body}\n\n${allowContact ? `Can ${o.biz} help? Sign in and reply here (your reply goes privately to the member):\n${link}` : `The member asked not to be contacted directly. You can follow the request here:\n${link}`}\n\nFor everyone's privacy the member's contact details are not shared until they reply to you.\n\n--\nYou are receiving this because you own ${o.biz} in the Tokunbo Directory.\nStop service request emails: ${siteOrigin()}/community/services/requests/optout/?u=${encodeURIComponent(o.id)}&k=${optoutKey(o.id)}`);
    if (ok) sent++;
  }
  await sql`update service_requests set notified = ${sent} where id = ${row!.id}`;
  await sendAccountMail("info@tokunbocentral.com", `Service request sent to ${sent} business owners`, `${r.title} (${r.cat}, ${loc})\nReview: ${siteOrigin()}/community/services/requests/#sr-${row!.id}`);
  revalidatePath("/community/services/requests/");
  const who = sent > 0 ? `is being sent to ${sent} business owner${sent === 1 ? "" : "s"} in our directory` : "is now open for businesses in our directory and the community to answer";
  return { ok: `Your request is posted and ${who}. Replies will come to your email. Your contact details stay private.` };
}

export async function replyToRequest(_p: SrState, f: FormData): Promise<SrState> {
  const u = await me();
  if (!u) return { error: "Please sign in first." };
  const listing = await ownedListing(u);
  if (!listing) return { error: "Only business owners in the Tokunbo Directory can respond to requests." };
  const id = Number(f.get("r")) || 0;
  const msg = str(f, "msg", 1500);
  if (msg.length < 10) return { error: "Please write a short reply (how you can help and how to reach you)." };
  if (!(await allow(`srr:${u.id}`, 20, 86400))) return { error: "You've sent a lot of replies today. Please try again tomorrow." };
  const [req] = (await sql`select r.id, r.title, r.user_id, r.allow_contact, u.email from service_requests r join "user" u on u.id = r.user_id where r.id = ${id} and r.open`) as { id: number; title: string; user_id: string; allow_contact: boolean; email: string }[];
  if (!req || !req.allow_contact || req.user_id === u.id) return { error: "This request isn't taking replies." };
  const mailed = await sendAccountMail(req.email, "A business replied to your request on Tokunbo Central",
    `${listing.name} replied to your request "${req.title}":\n\n${msg}\n\nBusiness profile: ${siteOrigin()}${listing.path}\nReply to this email to contact them directly.`, u.email);
  await sql`insert into service_request_replies (request_id, user_id, listing_wp_id, body, mailed) values (${id}, ${u.id}, ${Number(listing.wp_id)}, ${msg}, ${mailed})`;
  await sql`update service_requests set replies = replies + 1 where id = ${id}`;
  return mailed ? { ok: "Your reply was sent to the person who posted the request." } : { ok: "Your reply is saved, but email isn't switched on yet, so it hasn't reached the member. We'll pass it on." };
}

export async function closeRequest(f: FormData) {
  const u = await me();
  if (!u) return;
  await sql`update service_requests set open = false, closed_at = now() where id = ${Number(f.get("r")) || 0} and user_id = ${u.id}`;
  revalidatePath("/community/services/requests/");
}
