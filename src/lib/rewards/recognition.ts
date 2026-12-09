import { sql } from "@/lib/db";
import { esc, avatarSrc } from "@/lib/write/core";
import { sendAccountMail, siteOrigin } from "@/lib/mail";
import { notify } from "@/lib/notify";
import { ruleFor } from "@/lib/admin/tokens";
import { earn, spend, wallet } from "@/lib/rewards/engine";
import { payReady, startCheckout } from "@/lib/pay";

// Recognition (WordPress snippets 214 core + 215 page). Members recognise a member, or someone not on Tokunbo yet
// (they're emailed an invite and join to see it). Private or public; optional website / social / newsletter
// features are reviewed by the team in the admin portal and refunded if declined. Paid with tokens, or by card once
// STRIPE_SECRET_KEY is set (the row waits as status 'pending' until Stripe confirms, then onPaid('recognition') activates it). Rows live in the portal's recognitions table.

export const KINDS: Record<string, [string, string, string]> = {
  member: ["Community Member", "Someone making a positive impact", "#1f7a4d"],
  business: ["Business Owner", "Serving and supporting the community", "#7a1a31"],
  professional: ["Professional / Expert", "Sharing knowledge and resources", "#1f4d36"],
  creative: ["Creative / Artist", "Using their gift to inspire", "#b07a12"],
  initiative: ["Initiative / Nonprofit", "Programs creating change", "#5b3c88"],
};
export const REASONS: Record<string, [string, string]> = {
  support: ["Being a great support", "🤝"], info: ["Sharing useful information", "💡"], thinking: ["Thinking of you", "💭"], thoughts: ["You’re in my thoughts", "🕊️"],
  seeyou: ["I see you", "👀"], thriving: ["You’re thriving", "🌱"], graduation: ["Graduation", "🎓"], congrats: ["Congratulations", "🎉"], hanginthere: ["Hang in there", "💪"],
  thankyou: ["Thank you", "🙏"], welcome: ["Welcome abroad", "✈️"], newjob: ["New job or promotion", "💼"], newbaby: ["New baby", "👶"], wedding: ["Wedding or engagement", "💍"],
  business: ["Business milestone", "🏪"], leader: ["Community leader", "⭐"],
};
const PROMO_RULE: Record<string, string> = { web: "feature_web", social: "feature_social", news: "feature_news" };
const PROMO_DEST: Record<string, string> = { web: "web", social: "social", news: "newsletter" };
const PROMO_TXT: Record<string, [string, string, number]> = { web: ["Website feature", "Shown in Featured Recognitions on our website", 5], social: ["Social media post", "A post on our Instagram and Facebook", 10], news: ["Newsletter mention", "A shout-out in The Tokunbo Letter", 8] };
const BASE_USD = 2;

export async function prices() {
  const [base, ...ps] = await Promise.all([ruleFor("recognise"), ...Object.values(PROMO_RULE).map((k) => ruleFor(k))]);
  const promos: Record<string, [string, string, number, number]> = {};
  Object.keys(PROMO_RULE).forEach((k, i) => { const r = ps[i]; if (!r || r.enabled) promos[k] = [PROMO_TXT[k]![0], PROMO_TXT[k]![1], r?.amount ?? 0, PROMO_TXT[k]![2]]; });
  return { baseTokens: base?.amount ?? 10, baseUsd: BASE_USD, promos };
}

export type Rec = { id: string; from_user_id: string | null; to_user_id: string | null; to_name: string; to_email: string; to_key: string; category: string; reason_key: string; message: string;
  visibility: string; promos: string[]; review: string; publication: string; likes: number; status: string; funding: string; created_at: string;
  from_name: string | null; from_image: string | null; from_slug: string | null; to_uname: string | null; to_image: string | null; to_slug: string | null };

const SEL = sql`select r.id::text, r.from_user_id, r.to_user_id, r.to_name, r.to_email, r.to_key, r.category, r.reason_key, r.message, r.visibility, r.promos, r.review, r.publication, r.likes, r.status, r.funding, r.created_at,
  fu.name from_name, fu.image from_image, fp.slug from_slug, tu.name to_uname, tu.image to_image, tp.slug to_slug
  from recognitions r left join "user" fu on fu.id = r.from_user_id left join member_profiles fp on fp.user_id = r.from_user_id
  left join "user" tu on tu.id = r.to_user_id left join member_profiles tp on tp.user_id = r.to_user_id`;

export async function getRec(id: string): Promise<Rec | null> {
  if (!/^\d{1,15}$/.test(id)) return null;
  const [r] = (await sql`${SEL} where r.id = ${id}`) as Rec[];
  return r ?? null;
}
const isPublic = (r: Rec) => r.visibility === "public" && r.publication === "published" && !!r.to_user_id && r.status === "active";
export function canSee(r: Rec | null, uid: string | null, staff = false) {
  if (!r) return false;
  if (staff) return true;
  if (r.status !== "active") return false;
  if (uid && (r.from_user_id === uid || r.to_user_id === uid)) return true;
  return isPublic(r) && !!uid;
}
const short = (name: string | null) => { const p = (name ?? "").trim().split(/\s+/); return p[0] ? p[0] + (p[1] ? ` ${p[1][0]!.toUpperCase()}.` : "") : "A member"; };
const toName = (r: Rec) => (r.to_user_id ? short(r.to_uname) : r.to_name || "Someone special");
export const recUrl = (id: string | number) => `/recognition/?r=${id}`;

// ---------- create ----------
type CreateIn = { who: string; to: string; name: string; email: string; kind: string; reason: string; message: string; vis: string; promo: string[]; pay: string };
export async function createRecognition(from: string, d: CreateIn, staff = false): Promise<{ ok: true; id: string; url: string; pay?: string } | { ok: false; msg: string }> {
  let who = d.who === "outside" ? "outside" : "member";
  let to: string | null = null, name = "", email = "";
  if (who === "member") {
    const [u] = (await sql`select id from "user" where id = ${d.to}`) as { id: string }[];
    if (!u) return { ok: false, msg: "Please choose the member you want to recognise." };
    if (u.id === from) return { ok: false, msg: "You can’t recognise yourself, but we love the confidence!" };
    to = u.id;
  } else {
    name = d.name.replace(/[<>]/g, "").trim().slice(0, 120); email = d.email.trim().toLowerCase().slice(0, 190);
    if (name.length < 2) return { ok: false, msg: "Please add their name." };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, msg: "Please add a valid email address so we can invite them." };
    const [ex] = (await sql`select id from "user" where lower(email) = ${email}`) as { id: string }[];
    if (ex) { if (ex.id === from) return { ok: false, msg: "That’s your own email address." }; to = ex.id; who = "member"; }
  }
  const kind = KINDS[d.kind] ? d.kind : "member";
  if (!REASONS[d.reason]) return { ok: false, msg: "Please choose what you are recognising them for." };
  const msg = d.message.replace(/<[^>]*>/g, "").replace(/[ \t]+/g, " ").trim();
  if (msg.length < 10) return { ok: false, msg: "Please write a short message (at least 10 characters)." };
  if (msg.length > 600) return { ok: false, msg: "Please keep your message under 600 characters." };
  const vis = d.vis === "public" ? "public" : "private";
  const p = await prices();
  const promo = d.promo.filter((k, i, a) => p.promos[k] && a.indexOf(k) === i);
  if (promo.length && vis !== "public") return { ok: false, msg: "To feature it on our website, social media or newsletter, please make the recognition public." };
  const card = d.pay === "card";
  if (card && !payReady()) return { ok: false, msg: "Card payment is coming soon. Please pay with tokens for now." };
  if (!staff) {
    const [n] = (await sql`select count(*)::int n from recognitions where from_user_id = ${from} and created_at > now() - interval '1 day'`) as { n: number }[];
    if ((n?.n ?? 0) >= 10) return { ok: false, msg: "You’ve sent a lot of recognitions today. Please try again tomorrow." };
  }
  if (to) {
    const [n] = (await sql`select count(*)::int n from recognitions where from_user_id = ${from} and to_user_id = ${to} and status = 'active' and created_at > now() - interval '2 days'`) as { n: number }[];
    if (n?.n) return { ok: false, msg: "You recognised this member in the last 2 days. Spread the love to someone else too!" };
  }
  const tokens = p.baseTokens + promo.reduce((s, k) => s + p.promos[k]![2], 0);
  const usd = p.baseUsd + promo.reduce((s, k) => s + p.promos[k]![3], 0);
  const key = to ? "" : crypto.randomUUID().replace(/-/g, "");
  const dest = promo.length ? PROMO_DEST[promo[0]!]! : vis === "public" ? "wall" : "none";
  // Card rows wait unpublished as 'pending' until Stripe confirms; tokens go live straight away.
  const [row] = (await sql`insert into recognitions (from_user_id, attribution, to_user_id, to_name, to_email, to_key, category, reason_key, title, message, visibility, show_sender, destination,
      token_cost, funding, review, publication, published_at, promos, status, created_by)
    values (${from}, 'member', ${to}, ${name}, ${email}, ${key}, ${kind}, ${d.reason}, ${REASONS[d.reason]![0]}, ${msg}, ${vis}, true, ${dest},
      ${card ? 0 : tokens}, ${card ? "card" : "tokens"}, ${card ? "approved" : promo.length ? "submitted" : "approved"}, ${!card && vis === "public" ? "published" : "unpublished"},
      ${!card && vis === "public" ? new Date().toISOString() : null}, ${promo}, ${card ? "pending" : "active"}, ${from})
    returning id::text`) as { id: string }[];
  const id = row!.id;
  const who2 = to ? short(((await sql`select name from "user" where id = ${to}`) as { name: string }[])[0]?.name ?? "") : name;
  if (card) {
    const [u] = (await sql`select email from "user" where id = ${from}`) as { email: string }[];
    try {
      const url = await startCheckout({ type: "recognition", ref: id, amountMinor: Math.round(usd * 100), name: `Recognition for ${who2}${promo.length ? " + feature" : ""}`, email: u?.email ?? null, userId: from, cancelPath: `/recognition/?rgcancel=${id}`, service: "recognition" });
      return { ok: true, id, url: recUrl(id), pay: url };
    } catch {
      await sql`delete from recognitions where id = ${id}`;
      return { ok: false, msg: "We couldn’t start the card payment. Please try again or use tokens." };
    }
  }
  const s = await spend(from, "recognise", `rg:${id}`, `Recognition for ${who2}`, tokens, { type: "recognition", id });
  if (!s.ok) { await sql`delete from recognitions where id = ${id}`; return { ok: false, msg: `${s.why}${payReady() ? " You can pay by card instead." : " You can pay by card once card payments are switched on."}` }; }
  await sql`update recognitions set debit_entry_id = ${s.entry} where id = ${id}`;
  await activate(id);
  return { ok: true, id, url: recUrl(id) };
}

/** Card payment confirmed (onPaid "recognition"): publish the pending row, then notify as for tokens. Runs once. */
export async function activatePaid(id: string) {
  if (!/^\d{1,15}$/.test(id)) return;
  const [r] = (await sql`update recognitions set status = 'active', review = case when cardinality(promos) > 0 then 'submitted' else 'approved' end,
      publication = case when visibility = 'public' then 'published' else 'unpublished' end, published_at = case when visibility = 'public' then now() else null end,
      created_at = now(), updated_at = now(), version = version + 1
    where id = ${id} and status = 'pending' returning id`) as { id: string }[];
  if (r) await activate(id);
}
/** Unpaid card recognitions: the sender cancelled at Stripe (their own row), or it was left for over a day. */
export async function dropUnpaid(id?: string, uid?: string) {
  if (id && uid) { if (/^\d{1,15}$/.test(id)) await sql`delete from recognitions where id = ${id} and from_user_id = ${uid} and status = 'pending' and funding = 'card'`; return; }
  await sql`delete from recognitions where status = 'pending' and funding = 'card' and created_at < now() - interval '1 day'
    and not exists (select 1 from payments p where p.product_type = 'recognition' and p.order_ref = recognitions.id::text and p.paid_at is not null)`;
}

/** Notify and email the recipient (or invite them), credit their tokens, tell the team about feature requests. */
async function activate(id: string) {
  const r = await getRec(id);
  if (!r) return;
  const why = REASONS[r.reason_key]?.[0] ?? "Recognition";
  const from = short(r.from_name);
  const url = `${siteOrigin()}${recUrl(r.id)}`;
  if (r.to_user_id) {
    await linkMember(r);
    await notify(r.to_user_id, "community", `${from} recognised you: ${why}`, { actor: r.from_user_id ?? undefined, body: r.message, url: recUrl(r.id) });
    const [u] = (await sql`select email, name from "user" where id = ${r.to_user_id}`) as { email: string; name: string }[];
    if (u) await sendAccountMail(u.email, `${from} recognised you on Tokunbo Central`, `Hi ${short(u.name)},\n\n${from} recognised you for "${why}":\n\n“${r.message}”\n\nSee it here: ${url}\n\nWith love,\nTokunbo Central`);
  } else {
    const link = `${siteOrigin()}/recognition/?see=${r.to_key}${r.from_slug ? `&ref=${encodeURIComponent(r.from_slug)}` : ""}`;
    await sendAccountMail(r.to_email, `${from} recognised you on Tokunbo Central`, `Hi ${r.to_name},\n\n${from} recognised you on Tokunbo Central, the home for Africans abroad, for "${why}".\n\nTo see their message, join Tokunbo Central for free (it takes a minute):\n${link}\n\nWith love,\nTokunbo Central`);
  }
  if (r.promos.length) await sendAccountMail("info@tokunbocentral.com", `Recognition to feature: ${why}`, `${from} recognised ${toName(r)} and asked for: ${r.promos.join(", ")}${r.funding === "card" ? " (paid by card: refund through Stripe if declined)" : ""}\n\n“${r.message}”\n\nReview it: ${siteOrigin()}/manage/tokens/?tab=recognition`);
}
async function linkMember(r: Rec) {
  if (!r.to_user_id) return;
  await earn(r.to_user_id, "recognised", `rgr:${r.id}`, { note: `Recognised by ${short(r.from_name)}`, relatedType: "recognition", relatedId: r.id });
}

/** Someone recognised before they joined: link by email at sign-in, or by the private link they were sent. */
export async function claimFor(uid: string, key = "") {
  const [u] = (await sql`select email from "user" where id = ${uid}`) as { email: string }[];
  if (!u) return 0;
  const rows = (key ? await sql`select id::text, from_user_id from recognitions where to_user_id is null and to_key = ${key}`
    : await sql`select id::text, from_user_id from recognitions where to_user_id is null and to_email <> '' and lower(to_email) = lower(${u.email})`) as { id: string; from_user_id: string | null }[];
  let n = 0;
  for (const x of rows) {
    if (x.from_user_id === uid) continue;
    await sql`update recognitions set to_user_id = ${uid}, to_key = '', updated_at = now() where id = ${x.id} and to_user_id is null`;
    n++;
    const r = await getRec(x.id);
    if (r?.status === "active") {
      await linkMember(r);
      const [me] = (await sql`select name from "user" where id = ${uid}`) as { name: string }[];
      await notify(r.from_user_id, "community", `${short(me?.name ?? "")} joined and can now see your recognition`, { url: recUrl(r.id) });
    }
  }
  return n;
}

export async function toggleLike(id: string, uid: string, staff: boolean) {
  const r = await getRec(id);
  if (!canSee(r, uid, staff)) return { ok: 0 };
  const del = (await sql`delete from recognition_likes where recognition_id = ${id} and user_id = ${uid} returning 1`) as unknown[];
  if (!del.length) await sql`insert into recognition_likes (recognition_id, user_id) values (${id}, ${uid}) on conflict do nothing`;
  const [c] = (await sql`update recognitions set likes = (select count(*)::int from recognition_likes where recognition_id = ${id}) where id = ${id} returning likes`) as { likes: number }[];
  return { ok: 1, on: !del.length, n: c?.likes ?? 0 };
}

export async function findUsers(q: string, uid: string) {
  q = q.replace(/^@/, "").trim();
  if (q.length < 2) return [];
  const like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
  const rows = (await sql`select u.id, u.name, u.image, p.slug from "user" u join member_profiles p on p.user_id = u.id
    where u.id <> ${uid} and (u.name ilike ${like} or p.slug ilike ${like}) order by (p.slug ilike ${q + "%"}) desc, u.name limit 8`) as { id: string; name: string; image: string | null; slug: string }[];
  return rows.map((u) => ({ id: u.id, n: u.name, h: u.slug, a: avatarSrc(u.name, u.image) }));
}

/** Rejected recognitions with a feature request: refund the tokens once (hourly sweep). */
export async function sweepRefunds() {
  const rows = (await sql`select id::text, debit_entry_id from recognitions where review = 'rejected' and debit_entry_id is not null and refund_entry_id is null and funding = 'tokens' limit 100`) as { id: string; debit_entry_id: number }[];
  const { refundSpend } = await import("@/lib/rewards/engine");
  for (const r of rows) {
    const e = await refundSpend(Number(r.debit_entry_id), "Recognition not approved: tokens refunded");
    if (e) await sql`update recognitions set refund_entry_id = ${e} where id = ${r.id}`;
  }
}

// ---------- page (snippet 215) ----------
const svg = (d: string) => `<svg class="tcrg-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC: Record<string, string> = {
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>', bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>', trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 4.5a3 3 0 0 1 0 6M21 20c0-2.6-1.6-4.8-4-5.6"/>',
  megaphone: '<path d="M3 11v2a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1z"/><path d="M17 8a5 5 0 0 1 0 8M20 5a9 9 0 0 1 0 14"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  check: '<path d="M5 12l5 5 9-10"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.5 9.5c0-1 1-1.5 2.5-1.5s2.5.6 2.5 1.6c0 2.4-5 1.3-5 3.9 0 1 1 1.5 2.5 1.5s2.5-.5 2.5-1.5"/>',
  card: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>', sort: '<path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"/>', pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-7 8-7s8 3 8 7"/>', store: '<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9h16v11H4zM10 20v-5h4v5"/>',
  brush: '<path d="M18 3l3 3-9 9-3-3z"/><path d="M9 12c-3 0-5 2-5 5 0 1.5-1 2-2 2 2 2 7 2 9-1 1-1.5 1-3-2-6"/>', hand: '<path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/><path d="M9 11h6M12 8v6"/>',
};
const ic = (k: string) => (IC[k] ? svg(IC[k]!) : "");
const kicon = (k: string) => ic(({ member: "user", business: "store", professional: "users", creative: "brush", initiative: "hand" } as Record<string, string>)[k] ?? "star");
const rgba = (hex: string, a: number) => { const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex); return m ? `rgba(${parseInt(m[1]!, 16)},${parseInt(m[2]!, 16)},${parseInt(m[3]!, 16)},${a})` : `rgba(47,107,74,${a})`; };
const mdy = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

function card(r: Rec, liked: Set<string>) {
  const kind = KINDS[r.category] ?? KINDS.member!; const why = REASONS[r.reason_key] ?? ["Recognition", "⭐"];
  const img = r.to_user_id && r.to_image ? avatarSrc(r.to_uname ?? "", r.to_image) : "";
  const on = liked.has(r.id); const tn = toName(r);
  let o = `<article class="rc" data-k="${esc(r.category)}" data-l="${r.likes}" data-d="${Math.floor(new Date(r.created_at).getTime() / 1000)}">`;
  o += `<a class="ph" href="${recUrl(r.id)}"${img ? ` style="background-image:url(${esc(img)})"` : ""}>${img ? "" : `<span class="ini">${esc(tn.slice(0, 1).toUpperCase())}</span>`}<span class="em" aria-hidden="true">${esc(why[1])}</span>${r.visibility === "private" ? `<span class="pv">${ic("lock")}Private</span>` : ""}</a>`;
  o += `<div class="bd"><div class="tp"><span class="kd" style="--c:${esc(kind[2])}">${esc(kind[0])}</span><button type="button" class="lk${on ? " on" : ""}" data-r="${r.id}" aria-pressed="${on}" aria-label="Love this recognition">${ic("heart")}<b>${r.likes}</b></button></div>`;
  o += `<h3><a href="${recUrl(r.id)}">${esc(why[0])}</a></h3><p class="to">For <b>${esc(tn)}</b></p><p class="msg">${esc(r.message)}</p>`;
  o += `<div class="ft"><span class="by"><img alt="" src="${esc(avatarSrc(r.from_name ?? "", r.from_image))}" class="avatar" height="48" width="48" loading="lazy"><span><small>Recognised by</small>${esc(short(r.from_name))}</span></span><time>${esc(mdy(r.created_at))}</time></div></div></article>`;
  return o;
}
async function likedBy(ids: string[], uid: string | null) {
  if (!uid || !ids.length) return new Set<string>();
  const r = (await sql`select recognition_id::text id from recognition_likes where user_id = ${uid} and recognition_id = any(${ids}::bigint[])`) as { id: string }[];
  return new Set(r.map((x) => x.id));
}

export type Viewer = { id: string; name: string; image: string | null; slug: string; staff: boolean } | null;
type Q = { r?: string; see?: string; to?: string; rgcancel?: string };

export async function recognitionPage(v: Viewer, q: Q): Promise<string> {
  const uid = v?.id ?? null; const inn = !!v;
  const p = await prices();
  const w = v ? await wallet(v.id) : null; const bal = w?.bal ?? 0;
  const here = "/recognition/";
  const signin = `/sign-in/?redirect_to=${encodeURIComponent(here)}`;
  const reg = "/sign-up/";

  let teaser = "";
  if (q.see && /^[a-f0-9]{16,64}$/.test(q.see)) {
    const [r] = (await sql`${SEL} where r.to_key = ${q.see} and r.to_user_id is null`) as Rec[];
    if (r && v) {
      await claimFor(v.id, q.see);
      teaser = `<div class="tcrg-note ok">${ic("check")}<span>Welcome! Your recognition from <b>${esc(short(r.from_name))}</b> is now yours. <a href="${recUrl(r.id)}">Open it</a></span></div>`;
    } else if (r) {
      const why = REASONS[r.reason_key] ?? ["Recognition", "⭐"];
      const back = `${here}?see=${q.see}`;
      const masked = r.to_email.replace(/(?<=.).(?=[^@]*@)/g, "•");
      return `<div class="tcrg"><section class="tcrg-gate"><span class="em">${esc(why[1])}</span><h1>${esc(short(r.from_name))} recognised you</h1><p>For <b>${esc(why[0])}</b>. Join Tokunbo Central for free to read their message and keep it on your profile.</p><div class="bt"><a class="btn g" href="${esc(`/sign-up/?redirect_to=${encodeURIComponent(back)}`)}">Join free to see it ${ic("arrow")}</a><a class="btn o" href="${esc(`/sign-in/?redirect_to=${encodeURIComponent(back)}`)}">I already have an account</a></div><small>Use ${esc(masked)} when you join so we can connect it to you.</small></section></div>`;
    }
  }

  if (q.r) {
    const r = await getRec(q.r);
    let o = `<div class="tcrg"><p class="tcrg-back"><a href="${here}">← All recognitions</a></p>`;
    if (!r || !canSee(r, uid, v?.staff)) {
      o += `<section class="tcrg-gate"><span class="em">🔒</span><h1>${inn ? "This recognition is private" : "Sign in to see this recognition"}</h1><p>${inn ? "Only the sender and the person recognised can see it." : "Recognitions are shared with members of the Tokunbo Central community."}</p>${inn ? "" : `<div class="bt"><a class="btn g" href="${esc(`/sign-in/?redirect_to=${encodeURIComponent(recUrl(q.r))}`)}">Sign in</a><a class="btn o" href="${reg}">Join free</a></div>`}</section></div>`;
      return o;
    }
    o += `<div class="tcrg-one">${card(r, await likedBy([r.id], uid))}<aside>`;
    if (r.from_user_id === uid) {
      const st = ["submitted", "in_review", "changes_requested"].includes(r.review) ? "Waiting for our team to schedule it" : r.review === "approved" ? "Approved and scheduled" : "Not featured this time (refunded)";
      o += `<h2>Your recognition</h2><p>${r.visibility === "private" ? `Private: only you and ${esc(toName(r))} can see it.` : "Public: members can see it on this page."}</p>${r.to_user_id ? "" : `<p class="tcrg-note">${ic("mail")}<span>We invited ${esc(r.to_name)} to join. They’ll see it once they do.</span></p>`}${r.promos.length ? `<p><b>Feature request:</b> ${esc(st)}</p>` : ""}`;
    } else if (r.to_user_id === uid) {
      o += `<h2>Someone sees you ${ic("heart")}</h2><p>Pass the love on. Recognise someone who has made a difference for you.</p>${r.from_user_id ? `<a class="btn g" href="${here}?to=${encodeURIComponent(r.from_user_id)}#send">Recognise ${esc(short(r.from_name))} back</a>` : ""}`;
    } else {
      o += `<h2>Know someone like this?</h2><p>Recognise someone who makes life abroad a little better.</p><a class="btn g" href="${here}#send">Submit a recognition</a>`;
    }
    return o + "</aside></div></div>";
  }

  let o = `<div class="tcrg">`;
  o += `<section class="tcrg-hero" style="--img:url(/wp-content/uploads/2026/10/tokunbo-connect.jpg)"><div class="tx"><h1>Recognize. Celebrate. Inspire.</h1><p>Shout out amazing people in our community and help us highlight their impact.</p><ul><li><span>${ic("heart")}</span>Recognize people making a difference</li><li><span>${ic("users")}</span>Celebrate businesses, professionals and creatives</li><li><span>${ic("megaphone")}</span>Get it featured on our website, social media and newsletter</li></ul></div><p class="sc" aria-hidden="true">People<br>Community<br>Opportunities</p></section>`;
  o += `<div class="tcrg-grid"><aside class="tcrg-l">`;
  if (v) {
    const purl = `/participant/${v.slug}/`;
    o += `<div class="pc"><span class="av"><img src="${esc(avatarSrc(v.name, v.image))}" alt="" width="170" height="170"><a class="ed" href="${purl}account/" aria-label="Edit your profile">${ic("pen")}</a></span><h2>${esc(v.name)}</h2><small>@${esc(v.slug)}</small><div class="bg">${w ? `<a class="b" href="/rewards/">${ic("star")}${esc(w.status.name)}</a>` : ""}</div></div><nav class="mn" aria-label="Profile">`;
    for (const n of [["home", "Overview", purl], ["bolt", "Activity", `${purl}activity/`], ["heart", "Rewards", "/rewards/"], ["trophy", "Recognition", here, 1], ["bell", "Following", `${purl}following/`], ["gear", "Settings", `${purl}account/`]] as [string, string, string, number?][])
      o += `<a href="${esc(n[2])}"${n[3] ? ' class="on" aria-current="page"' : ""}>${ic(n[0])}<span>${esc(n[1])}</span></a>`;
    o += `</nav>`;
  } else {
    o += `<div class="jn"><span class="ci">${ic("trophy")}</span><h2>Celebrate your people</h2><p>Join Tokunbo Central free to recognise the people who make life abroad better.</p><a class="btn g" href="${reg}">Join free</a><a class="lnk" href="${esc(signin)}">Sign in</a></div>`;
  }
  o += `</aside><div class="tcrg-mid">`;
  o += `<nav class="tcrg-tabs" aria-label="Recognition"><a href="#top" class="on">Overview</a><a href="#send" data-open>Submit a Recognition</a><a href="#browse">Browse Recognitions</a>${inn ? '<a href="#mine">My Recognitions</a>' : ""}<a href="#guide">Recognition Guidelines</a></nav>${teaser}`;
  if (q.rgcancel) o += `<div class="tcrg-note">${ic("x")}<span>Payment was cancelled, so your recognition wasn’t sent. You can try again or pay with tokens.</span></div>`;
  o += `<section class="tcrg-band" id="send"><span class="md">${ic("trophy")}</span><div><h2>Submit a Recognition</h2><p>Know someone doing great things, going through something, or reaching a milestone? Let them know you see them.</p><small>Members or people not on Tokunbo yet. Keep it private or share it with the community.</small></div>${inn ? `<button type="button" class="btn g" data-open>Submit a Recognition ${ic("arrow")}</button>` : `<a class="btn g" href="${esc(signin)}">Sign in to recognise ${ic("arrow")}</a>`}</section>`;

  const feat = (await sql`${SEL} where r.visibility = 'public' and r.publication = 'published' and r.status = 'active' and r.to_user_id is not null and 'web' = any(r.promos) and r.review = 'approved' order by r.id desc limit 4`) as Rec[];
  const recent = (await sql`${SEL} where r.visibility = 'public' and r.publication = 'published' and r.status = 'active' and r.to_user_id is not null order by r.id desc limit 48`) as Rec[];
  const got = uid ? ((await sql`${SEL} where r.to_user_id = ${uid} and r.status = 'active' order by r.id desc limit 30`) as Rec[]) : [];
  const sent = uid ? ((await sql`${SEL} where r.from_user_id = ${uid} and r.status = 'active' order by r.id desc limit 30`) as Rec[]) : [];
  const liked = await likedBy([...feat, ...recent, ...got, ...sent].map((r) => r.id), uid);
  if (feat.length) o += `<section class="tcrg-box"><div class="sh"><div><h2>${ic("star")}Featured Recognitions</h2><p>Celebrating the amazing people, businesses and initiatives in our community.</p></div><a href="#browse">View all ${ic("arrow")}</a></div><div class="cards">${feat.map((r) => card(r, liked)).join("")}</div></section>`;
  o += `<section class="tcrg-box" id="browse"><div class="sh"><div><h2>${ic("clock")}Recent Recognitions</h2><p>The latest public shout-outs from our community${inn ? "" : " (members can open each one)"}.</p></div></div>`;
  o += `<div class="fl"><div class="chips" role="tablist"><button type="button" class="on" data-k="all">All</button>${Object.entries(KINDS).map(([k, x]) => `<button type="button" data-k="${k}">${esc(x[0])}</button>`).join("")}</div><label class="so">${ic("sort")}<span class="screen-reader-text">Sort</span><select><option value="d">Newest first</option><option value="l">Most loved</option></select></label></div>`;
  o += `<div class="cards" data-list>${recent.map((r) => card(r, liked)).join("")}</div><div class="empty"${recent.length ? " hidden" : ""}><span class="em">🌱</span><h3>${recent.length ? "Nothing here yet" : "Be the first to recognise someone"}</h3><p>Public recognitions will show up here for the community to celebrate.</p></div></section>`;
  if (inn) {
    o += `<section class="tcrg-box" id="mine"><div class="sh"><div><h2>${ic("heart")}My Recognitions</h2><p>Private and public recognitions you’ve received and sent.</p></div></div><div class="fl"><div class="chips mt" role="tablist"><button type="button" class="on" data-m="got">Received (${got.length})</button><button type="button" data-m="sent">Sent (${sent.length})</button></div></div>`;
    o += `<div class="cards" data-m="got">${got.map((r) => card(r, liked)).join("")}${got.length ? "" : '<p class="none">No recognitions yet. They’ll appear here when someone recognises you.</p>'}</div>`;
    o += `<div class="cards" data-m="sent" hidden>${sent.map((r) => card(r, liked)).join("")}${sent.length ? "" : '<p class="none">You haven’t recognised anyone yet. Who has made a difference for you?</p>'}</div></section>`;
  }
  o += `<section class="tcrg-box" id="guide"><div class="sh"><div><h2>${ic("check")}Recognition Guidelines</h2></div></div><div class="gd"><details open><summary>What can I recognise someone for?</summary><p>Anything that deserves a kind word: being a great support, sharing useful information, a graduation, a new job, a new baby, a business milestone, or simply to say “I see you”, “thinking of you” or “hang in there”.</p></details><details><summary>Private or public?</summary><p><b>Private</b> recognitions are seen only by you, the person you recognise and our team. <b>Public</b> recognitions appear on this page for signed-in members to celebrate.</p></details><details><summary>Can I recognise someone who isn’t on Tokunbo Central?</summary><p>Yes. Add their name and email and we’ll invite them. They’ll need to join (it’s free) to see your message, and you earn invite tokens when they confirm their account.</p></details><details><summary>How much does it cost?</summary><p>A recognition costs ${p.baseTokens} tokens or $${p.baseUsd.toFixed(2)} by card. Features on our website, social media or newsletter are optional extras. We review every feature request and refund it if we can’t use it.</p></details><details><summary>Please keep it kind</summary><p>Be respectful and truthful, don’t share private details someone wouldn’t want shared, and follow our <a href="/community/">community guidelines</a>. We may hide recognitions that break these rules.</p></details></div></section>`;
  o += `</div>`;
  o += `<aside class="tcrg-r"><section class="tcrg-box why"><div class="ch"><span class="ci">${ic("users")}</span><div><h2>Why Recognize?</h2><p>Our community is full of inspiring people. Recognition helps us:</p></div></div><ul>${["Celebrate positive impact", "Encourage and uplift each other", "Showcase businesses, professionals and creatives", "Remind people they are seen, near or far"].map((x) => `<li>${ic("check")}${esc(x)}</li>`).join("")}</ul></section>`;
  o += `<section class="tcrg-box rs"><h2>${ic("heart")}Recognize Someone For</h2><div class="rl">${Object.entries(REASONS).map(([k, x]) => `<button type="button" data-open data-reason="${k}"><span aria-hidden="true">${esc(x[1])}</span>${esc(x[0])}</button>`).join("")}</div></section>`;
  o += `<section class="tcrg-box ty"><h2>${ic("star")}Types of Recognitions</h2><ul>${Object.entries(KINDS).map(([k, x]) => `<li><span class="ki" style="--c:${x[2]};--cb:${rgba(x[2], 0.12)}">${kicon(k)}</span><span><b>${esc(x[0])}</b><small>${esc(x[1])}</small></span></li>`).join("")}</ul></section>`;
  o += `<section class="tcrg-box pr"><h2>${ic("megaphone")}Share It Wider</h2><table><tr><th></th><th>Tokens</th><th>Card</th></tr><tr><td>Recognition</td><td>${p.baseTokens}</td><td>$${p.baseUsd.toFixed(2)}</td></tr>${Object.values(p.promos).map((x) => `<tr><td>+ ${esc(x[0])}</td><td>${x[2]}</td><td>$${x[3].toFixed(2)}</td></tr>`).join("")}</table><p>${inn ? `Your balance: <b>${bal} tokens</b>. <a href="/rewards/">Earn more</a>` : "Earn tokens by taking part in the community."}</p></section></aside></div>`;

  if (v) {
    const [pre] = q.to ? ((await sql`select id, name from "user" where id = ${q.to}`) as { id: string; name: string }[]) : [];
    const tokensOk = bal >= p.baseTokens;
    o += `<div class="tcrg-m" id="tcrg-m" hidden role="dialog" aria-modal="true" aria-labelledby="tcrg-mh"><div class="bx"><button type="button" class="x" data-close aria-label="Close">${ic("x")}</button><form novalidate><h2 id="tcrg-mh">${ic("trophy")}Submit a Recognition</h2>`;
    o += `<fieldset><legend>1. Who are you recognising?</legend><div class="seg"><label><input type="radio" name="who" value="member" checked><span>${ic("users")}A member</span></label><label><input type="radio" name="who" value="outside"><span>${ic("mail")}Someone not on Tokunbo yet</span></label></div>`;
    o += `<div class="wm"><div class="ac"><span class="si">${ic("search")}</span><input type="text" class="uq" placeholder="Search by name or @username" autocomplete="off" aria-label="Find a member"${pre ? ` value="${esc(pre.name)}"` : ""}><input type="hidden" name="to" value="${pre ? esc(pre.id) : ""}"><ul class="sug" hidden></ul></div></div>`;
    o += `<div class="wo" hidden><div class="two"><input type="text" name="name" placeholder="Their name" aria-label="Their name" maxlength="120"><input type="email" name="email" placeholder="Their email" aria-label="Their email"></div><p class="hint">${ic("mail")}We’ll email them an invite. They’ll need to join (free) to see your recognition.</p></div></fieldset>`;
    o += `<fieldset><legend>2. They are a…</legend><div class="kinds">${Object.entries(KINDS).map(([k, x]) => `<label><input type="radio" name="kind" value="${k}"${k === "member" ? " checked" : ""}><span>${kicon(k)}${esc(x[0])}</span></label>`).join("")}</div></fieldset>`;
    o += `<fieldset><legend>3. Recognise them for</legend><div class="rsn">${Object.entries(REASONS).map(([k, x]) => `<label><input type="radio" name="reason" value="${k}"><span><i aria-hidden="true">${esc(x[1])}</i>${esc(x[0])}</span></label>`).join("")}</div></fieldset>`;
    o += `<fieldset><legend>4. Your message</legend><textarea name="message" rows="4" maxlength="600" placeholder="Tell them why they deserve it…"></textarea><small class="cnt"><b>0</b>/600</small></fieldset>`;
    o += `<fieldset><legend>5. Who can see it?</legend><div class="seg"><label><input type="radio" name="vis" value="private" checked><span>${ic("lock")}<b>Private</b><small>Only you, them and our team</small></span></label><label><input type="radio" name="vis" value="public"><span>${ic("globe")}<b>Public</b><small>Members can see and celebrate it</small></span></label></div></fieldset>`;
    o += `<fieldset class="pro"><legend>6. Share it wider <small>(optional, public only)</small></legend>${Object.entries(p.promos).map(([k, x]) => `<label class="op"><input type="checkbox" name="promo[]" value="${k}" data-t="${x[2]}" data-u="${x[3]}"><span><b>${esc(x[0])}</b><small>${esc(x[1])}</small></span><em>${x[2]} tokens · $${x[3].toFixed(2)}</em></label>`).join("")}<p class="hint">${ic("check")}Our team reviews every feature. If we can’t use it, we refund that part.</p></fieldset>`;
    o += `<fieldset><legend>7. Pay with</legend><div class="seg pay"><label><input type="radio" name="pay" value="tokens"${tokensOk ? " checked" : ""}><span>${ic("coin")}<b>Tokens</b><small>You have ${bal}</small></span></label><label><input type="radio" name="pay" value="card"${tokensOk ? "" : " checked"}><span>${ic("card")}<b>Card</b><small>Secure checkout</small></span></label></div></fieldset>`;
    o += `<div class="tot" data-bt="${p.baseTokens}" data-bu="${p.baseUsd}" data-bal="${bal}"><span>Total</span><b></b></div><p class="msgx" role="alert"></p><div class="fb"><button type="button" class="btn o" data-close>Cancel</button><button type="submit" class="btn g go">Send Recognition ${ic("arrow")}</button></div></form></div></div>`;
  }
  return o + "</div>";
}
