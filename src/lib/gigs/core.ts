import "server-only";
import { randomBytes } from "node:crypto";
import { sql } from "@/lib/db";
import { payReady, stripe, startCheckout } from "@/lib/pay";
import { sendAccountMail, siteOrigin } from "@/lib/mail";
import { slugify } from "@/lib/forum";
import { notify } from "@/lib/notify";
import { ensureOrg, orgOf, orgState, type Org } from "@/lib/tickets/core";

/* Gigs marketplace (WordPress snippet 235 "TC: Gigs marketplace", prefix tcg, plus its add-ons 240-254) on the admin
   portal's gig tables. Members list services with up to 3 priced packages. The first gigs are free (snippet 252), then
   each costs a one-time listing fee. Buyers book and pay through Stripe Checkout on the seller's own connected Stripe
   account (the same account used to sell event tickets), and Tokunbo keeps a booking fee as an application fee. */

export const ADMIN_EMAIL = "info@tokunbocentral.com";
export const TZ = "America/New_York"; // WordPress site time zone (wp_timezone)
export const LIST = "/gigs/";
export const MANAGE = "/gigs/manage/";
export const ACCOUNT_CAL = "/my-account/#gig-calendar";

export const CATS: Record<string, string> = { babysitting: "Babysitting & childcare", cleaning: "Cleaning & housekeeping", hair: "Hair braiding & styling", beauty: "Makeup & beauty", gele: "Gele & head-tie styling", eventplan: "Event planning", eventcoord: "Event coordination & ushering", food: "Catering & private chef", cakes: "Cakes, small chops & desserts", decor: "Event decor & rentals", events: "DJ, MC & entertainment", photo: "Photo & video", fashion: "Fashion, tailoring & aso-ebi", eldercare: "Elder care & home help", errands: "Errands, moving & delivery", home: "Handyman & home repairs", tutoring: "Tutoring & lessons", writing: "Writing & translation", design: "Design & creative", tech: "Tech & web", business: "Business, tax & admin", other: "Other services" };
export const CURS: Record<string, string> = { usd: "$", gbp: "£", cad: "CA$", aud: "A$", eur: "€" };
export const CARE = ["babysitting", "eldercare"];
export const DELIVERY: Record<string, string> = { same: "Same day", "1-2": "1–2 days", "3-5": "3–5 days", "1-2w": "1–2 weeks", "2w+": "2+ weeks", appt: "By appointment" };
export const RESP: Record<string, string> = { "1h": "Within an hour", few: "Within a few hours", "1d": "Within a day", "2d": "Within 2 days" };
export const DAYS: Record<string, string> = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" };
export const WHERE: Record<string, [string, string, string]> = { online: ["Online / Remote", "I provide this service online", "laptop"], client: ["At Client Location", "I travel to the client", "pin"], mine: ["At My Location", "Clients come to me", "home"] };
export const RADIUS: Record<string, string> = { "": "Within my city", "10": "Up to 10 miles", "25": "Up to 25 miles", "50": "Up to 50 miles", "100": "Up to 100 miles", any: "Anywhere (travel fee may apply)" };
const HUBS = ["US", "GB", "CA", "IE", "AU", "DE", "NL", "BE", "FR", "IT", "ES", "AE", "NG", "GH", "ZA", "KE"];
const WORLD = "AF:Afghanistan|AL:Albania|DZ:Algeria|AD:Andorra|AO:Angola|AG:Antigua and Barbuda|AR:Argentina|AM:Armenia|AW:Aruba|AU:Australia|AT:Austria|AZ:Azerbaijan|BS:Bahamas|BH:Bahrain|BD:Bangladesh|BB:Barbados|BY:Belarus|BE:Belgium|BZ:Belize|BJ:Benin|BM:Bermuda|BT:Bhutan|BO:Bolivia|BA:Bosnia and Herzegovina|BW:Botswana|BR:Brazil|BN:Brunei|BG:Bulgaria|BF:Burkina Faso|BI:Burundi|CV:Cabo Verde|KH:Cambodia|CM:Cameroon|CA:Canada|KY:Cayman Islands|CF:Central African Republic|TD:Chad|CL:Chile|CN:China|CO:Colombia|KM:Comoros|CG:Congo|CR:Costa Rica|HR:Croatia|CU:Cuba|CW:Curaçao|CY:Cyprus|CZ:Czechia|CI:Côte d'Ivoire|CD:DR Congo|DK:Denmark|DJ:Djibouti|DM:Dominica|DO:Dominican Republic|EC:Ecuador|EG:Egypt|SV:El Salvador|GQ:Equatorial Guinea|ER:Eritrea|EE:Estonia|SZ:Eswatini|ET:Ethiopia|FJ:Fiji|FI:Finland|FR:France|GF:French Guiana|GA:Gabon|GM:Gambia|GE:Georgia|DE:Germany|GH:Ghana|GI:Gibraltar|GR:Greece|GD:Grenada|GP:Guadeloupe|GT:Guatemala|GG:Guernsey|GN:Guinea|GW:Guinea-Bissau|GY:Guyana|HT:Haiti|HN:Honduras|HK:Hong Kong|HU:Hungary|IS:Iceland|IN:India|ID:Indonesia|IR:Iran|IQ:Iraq|IE:Ireland|IM:Isle of Man|IL:Israel|IT:Italy|JM:Jamaica|JP:Japan|JE:Jersey|JO:Jordan|KZ:Kazakhstan|KE:Kenya|KI:Kiribati|KW:Kuwait|KG:Kyrgyzstan|LA:Laos|LV:Latvia|LB:Lebanon|LS:Lesotho|LR:Liberia|LY:Libya|LI:Liechtenstein|LT:Lithuania|LU:Luxembourg|MO:Macau|MG:Madagascar|MW:Malawi|MY:Malaysia|MV:Maldives|ML:Mali|MT:Malta|MH:Marshall Islands|MQ:Martinique|MR:Mauritania|MU:Mauritius|MX:Mexico|FM:Micronesia|MD:Moldova|MC:Monaco|MN:Mongolia|ME:Montenegro|MA:Morocco|MZ:Mozambique|MM:Myanmar|NA:Namibia|NR:Nauru|NP:Nepal|NL:Netherlands|NZ:New Zealand|NI:Nicaragua|NE:Niger|NG:Nigeria|KP:North Korea|MK:North Macedonia|NO:Norway|OM:Oman|PK:Pakistan|PW:Palau|PS:Palestine|PA:Panama|PG:Papua New Guinea|PY:Paraguay|PE:Peru|PH:Philippines|PL:Poland|PT:Portugal|PR:Puerto Rico|QA:Qatar|RO:Romania|RU:Russia|RW:Rwanda|RE:Réunion|WS:Samoa|SM:San Marino|ST:Sao Tome and Principe|SA:Saudi Arabia|SN:Senegal|RS:Serbia|SC:Seychelles|SL:Sierra Leone|SG:Singapore|SK:Slovakia|SI:Slovenia|SB:Solomon Islands|SO:Somalia|ZA:South Africa|KR:South Korea|SS:South Sudan|ES:Spain|LK:Sri Lanka|KN:St Kitts and Nevis|LC:St Lucia|VC:St Vincent and the Grenadines|SD:Sudan|SR:Suriname|SE:Sweden|CH:Switzerland|SY:Syria|TW:Taiwan|TJ:Tajikistan|TZ:Tanzania|TH:Thailand|TL:Timor-Leste|TG:Togo|TO:Tonga|TT:Trinidad and Tobago|TN:Tunisia|TM:Turkmenistan|TV:Tuvalu|TR:Türkiye|UG:Uganda|UA:Ukraine|AE:United Arab Emirates|GB:United Kingdom|US:United States|UY:Uruguay|UZ:Uzbekistan|VU:Vanuatu|VE:Venezuela|VN:Vietnam|YE:Yemen|ZM:Zambia|ZW:Zimbabwe";
/** tc_world_country_names(): the countries most members live in first, then the rest A-Z. */
export const COUNTRY_NAMES: string[] = (() => {
  const by = new Map(WORLD.split("|").map((x) => x.split(":") as [string, string]));
  const n = HUBS.map((c) => by.get(c)!).filter(Boolean);
  for (const name of by.values()) if (!n.includes(name)) n.push(name);
  return n;
})();
export const PAYOUT_COUNTRIES: Record<string, string> = { US: "United States", GB: "United Kingdom", CA: "Canada", AU: "Australia", IE: "Ireland", DE: "Germany", FR: "France", NL: "Netherlands", IT: "Italy", ES: "Spain", BE: "Belgium", SE: "Sweden", NO: "Norway", DK: "Denmark", FI: "Finland", CH: "Switzerland", AT: "Austria", PT: "Portugal", NZ: "New Zealand" };

export const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
const num = (n: number, d = 0) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
/** tcg_money: whole amounts without decimals. */
export function money(cents: number, cur = "usd") {
  const s = CURS[cur] ?? `${cur.toUpperCase()} `;
  const c = Math.round(Number(cents) || 0);
  return s + (c % 100 ? num(c / 100, 2) : num(c / 100));
}
export const q = (base: string, args: Record<string, string | number | undefined | null> = {}) => {
  const p = new URLSearchParams(Object.entries(args).filter(([, v]) => v !== undefined && v !== null && v !== "").map(([k, v]) => [k, String(v)]));
  return p.toString() ? `${base}${base.includes("?") ? "&" : "?"}${p}` : base;
};
export const gigUrl = (slug: string) => `/gig/${slug}/`;

/* ---------- settings (admin_settings.gig_fees, set in the portal) ---------- */
export type Opts = { fee: number; pct: number; max: number; pro_max: number; free_n: number; cur: string };
export async function opts(): Promise<Opts> {
  const [r] = (await sql`select value from admin_settings where key = 'gig_fees'`) as { value: { listing_fee_minor?: number; booking_fee_rate?: number; free_gigs?: number; max_active?: number; currency?: string } }[];
  const v = r?.value ?? {};
  return { fee: Number(v.listing_fee_minor ?? 2500), pct: Math.round(Number(v.booking_fee_rate ?? 0.1) * 1000) / 10, max: Number(v.max_active ?? 5), pro_max: 50, free_n: Number(v.free_gigs ?? 2), cur: v.currency ?? "usd" };
}
export const feeCents = (amt: number, o: Opts) => Math.round((amt * o.pct) / 100);

/* ---------- gigs ---------- */
export type Pk = { n: string; p: number; d: number; x: string };
export type GMeta = {
  short?: string; provide?: string; where?: string; city?: string; state?: string; country?: string; delivery?: string; tags?: string[]; days?: string[];
  from?: string; to?: string; resp?: string; radius?: string; note?: string; video?: string; meet_mode?: string; meet_link?: string;
  cover?: string; gallery?: string[]; hold?: boolean; agree?: number; terms?: Record<string, number>; how?: string; mode?: string;
};
export type Gig = {
  id: number; slug: string; title: string; description: string; category: string; currency: string; pk: Pk[]; from: number; mode: "online" | "person" | "both"; loc: string;
  meta: GMeta; publication: string; review_reason: string; paid: boolean; seller: string; seller_name: string; provider_id: number; created_at: string; rn: number; ravg: number; cover: string;
};
type Row = Record<string, unknown> & { packages: { name: string; price_minor: number; deliverables?: string; days?: number }[]; meta: GMeta; delivery_mode: string; images: string[] };
export const GIG_SELECT = sql`select g.*, gp.user_id seller, coalesce(u.name, 'Member') seller_name, coalesce(r.n, 0)::int rn, coalesce(r.avg, 0)::float ravg
  from gigs g join gig_providers gp on gp.id = g.provider_id left join "user" u on u.id = gp.user_id
  left join lateral (select count(*) n, round(avg(rating)::numeric, 2) avg from gig_reviews where gig_id = g.id and status = 'approved') r on true`;
export function toGig(r: Row): Gig {
  const pk = (r.packages ?? []).map((p) => ({ n: p.name, p: Number(p.price_minor) || 0, d: Number(p.days) || 0, x: p.deliverables ?? "" }));
  const mode = r.delivery_mode === "in_person" ? "person" : r.delivery_mode === "both" ? "both" : "online";
  const meta = (r.meta ?? {}) as GMeta;
  return {
    id: Number(r.id), slug: String(r.slug), title: String(r.title), description: String(r.description ?? ""), category: String(r.category ?? ""), currency: String(r.currency || "usd"),
    pk, from: pk.reduce((m, p) => (!m || p.p < m ? p.p : m), 0), mode, loc: String(r.service_area ?? ""), meta, publication: String(r.publication), review_reason: String(r.review_reason ?? ""),
    paid: Boolean(r.paid_at), seller: String(r.seller), seller_name: String(r.seller_name ?? "Member"), provider_id: Number(r.provider_id), created_at: String(r.created_at),
    rn: Number(r.rn) || 0, ravg: Number(r.ravg) || 0, cover: meta.cover || (r.images ?? [])[0] || "",
  };
}
export async function gigById(id: number) { const [r] = (await sql`${GIG_SELECT} where g.id = ${id}`) as Row[]; return r ? toGig(r) : null; }
export async function gigBySlug(slug: string) { const [r] = (await sql`${GIG_SELECT} where g.slug = ${slug}`) as Row[]; return r ? toGig(r) : null; }
/** tcg_user_gigs: everything but removed (archived) gigs, oldest first. */
export async function userGigs(uid: string, liveOnly = false) {
  const rows = (await sql`${GIG_SELECT} where gp.user_id = ${uid} and g.publication <> 'archived' and (${!liveOnly} or g.publication = 'published') order by g.created_at, g.id`) as Row[];
  return rows.map(toGig);
}
export const modeText = (g: Gig) => (g.mode === "person" ? `In person${g.loc ? ` · ${g.loc}` : ""}` : g.mode === "both" ? `Online or in person${g.loc ? ` · ${g.loc}` : ""}` : "Online");

/* ---------- sellers ---------- */
export async function provider(uid: string) {
  await sql`insert into gig_providers (user_id) values (${uid}) on conflict (user_id) do nothing`;
  const [p] = (await sql`select * from gig_providers where user_id = ${uid}`) as { id: number; free_gigs_used: number; free_credits: number; selling_restricted: boolean; page: Record<string, unknown>; background_checked: boolean; background_checked_on: string | null; badge_requested_at: string | null; feed_token: string | null }[];
  return p!;
}
async function providerIf(uid: string) {
  const [p] = (await sql`select * from gig_providers where user_id = ${uid}`) as { id: number; free_gigs_used: number; free_credits: number; background_checked: boolean; background_checked_on: string | null; badge_requested_at: string | null; page: Record<string, unknown> }[];
  return p ?? null;
}
/** Business Pro (snippet 46) has no app subscription yet: a Premium listing counts. */
export async function isPro(uid: string) {
  const r = (await sql`select 1 from listings l join "user" u on u."wpUserId" = l.owner_wp_user where u.id = ${uid} and l.tier in ('premium','pro') and l.status = 'publish' limit 1`) as unknown[];
  return r.length > 0;
}
export async function hasBiz(uid: string) {
  const r = (await sql`select 1 from listings l join "user" u on u."wpUserId" = l.owner_wp_user where u.id = ${uid} and l.status in ('publish','pending') limit 1`) as unknown[];
  return r.length > 0;
}
export async function limitOf(uid: string, o: Opts) { return (await isPro(uid)) ? o.pro_max : o.max; }
export async function freeLeft(uid: string, o: Opts) {
  const p = await providerIf(uid);
  return Math.max(0, o.free_n - (p?.free_gigs_used ?? 0)) + (p?.free_credits ?? 0);
}
/** Background checked badge: valid 12 months from the date the team reviewed the check (or set in the portal). */
export async function bgc(uid: string) {
  const p = await providerIf(uid);
  if (!p) return false;
  if (p.background_checked_on) return new Date(p.background_checked_on).getTime() > Date.now() - 365 * 86400_000;
  return Boolean(p.background_checked);
}
export async function badgeInfo(uid: string) {
  const p = await providerIf(uid);
  return { on: await bgc(uid), until: p?.background_checked_on ? new Date(new Date(p.background_checked_on).getTime() + 365 * 86400_000) : null, requested: p?.badge_requested_at ? new Date(p.badge_requested_at) : null };
}

/* ---------- Stripe payouts: the seller's ticketing account (event_organizers) ---------- */
export async function acctState(uid: string, refresh = false) { const o = await orgOf(uid); return orgState(o, refresh); }
export async function sellerAcct(uid: string): Promise<{ org: Org | null; state: string }> { const org = await orgOf(uid); return { org, state: await orgState(org) }; }
export async function connectUrl(uid: string, name: string, email: string, country: string): Promise<string> {
  if (!payReady()) throw new Error("Payments are not set up.");
  const o = await ensureOrg(uid, name, email);
  let acct = o.stripe_account;
  if (!acct) {
    const r = await stripe<{ id: string }>("POST", "accounts", {
      "controller[stripe_dashboard][type]": "full", "controller[fees][payer]": "account", "controller[losses][payments]": "stripe", "controller[requirement_collection]": "stripe",
      country, email, "capabilities[card_payments][requested]": "true", "capabilities[transfers][requested]": "true",
      "business_profile[product_description]": "Services (gigs) and event tickets sold through Tokunbo Central", "business_profile[url]": "https://tokunbocentral.com/",
      "metadata[user_id]": uid, "metadata[site]": "tokunbocentral.com",
    });
    acct = r.id;
    await sql`update event_organizers set stripe_account = ${acct}, stripe_country = ${country}, stripe_state = 'started', payment_onboarding = 'pending' where id = ${o.id}`;
  }
  const p = await provider(uid);
  await sql`update gig_providers set payment_gateway = 'stripe', payment_onboarding = case when payment_onboarding = 'complete' then 'complete' else 'pending' end, payment_account_ref = ${acct} where id = ${p.id}`;
  const back = siteOrigin() + MANAGE;
  const l = await stripe<{ url: string }>("POST", "account_links", { account: acct, type: "account_onboarding", refresh_url: `${back}?stripe=refresh`, return_url: `${back}?stripe=return` });
  return l.url;
}
async function syncProvider(uid: string, state: string, acct: string | null) {
  await sql`update gig_providers set payment_gateway = case when ${acct ?? ""} <> '' then 'stripe' else payment_gateway end, payment_account_ref = coalesce(${acct}, payment_account_ref),
    payment_onboarding = ${state === "ready" ? "complete" : state === "none" ? "not_started" : "pending"} where user_id = ${uid}`;
}

/* ---------- create / edit ---------- */
const clip = (s: unknown, n: number) => String(s ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, n);
const line = (s: unknown, n: number) => clip(String(s ?? "").replace(/<[^>]*>/g, "").replace(/\s+/g, " "), n);
const area = (s: unknown, n: number) => clip(String(s ?? "").replace(/<[^>]*>/g, "").replace(/\r\n?/g, "\n"), n);
/** wp_kses with the wizard's tag list: b strong i em ul ol li br p div(display only) a[href]. */
export function kses(html: string, allowDiv = false) {
  const ok = new Set(["b", "strong", "i", "em", "ul", "ol", "li", "br", "p", "a", ...(allowDiv ? ["div"] : [])]);
  return String(html ?? "").replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style)[\s\S]*?<\/\1>/gi, "").replace(/<\/?([a-z0-9]+)([^>]*)>/gi, (m, t: string, attrs: string) => {
    const tag = t.toLowerCase();
    if (!ok.has(tag)) return "";
    if (m.startsWith("</")) return `</${tag}>`;
    if (tag === "a") { const h = /href\s*=\s*("([^"]*)"|'([^']*)')/i.exec(attrs); const u = h ? (h[2] ?? h[3] ?? "") : ""; return /^(https?:|mailto:|\/)/i.test(u) ? `<a href="${esc(u)}">` : "<a>"; }
    return tag === "br" ? "<br>" : `<${tag}>`;
  });
}
export type SaveResult = { to: string } | { pay: { gid: number; title: string } };
type Up = (f: FormData, key: string) => Promise<string>;
type UpMany = (f: FormData, key: string, max: number) => Promise<string[]>;

/** admin_post_tcg_save plus the wizard's extra details (snippets 235, 240, 250). Returns where to send the member. */
export async function saveGig(u: { id: string; name: string; email: string }, f: FormData, up: Up, upMany: UpMany): Promise<SaveResult> {
  const o = await opts();
  const back = MANAGE;
  let gid = Number(f.get("gid")) || 0;
  const isNew = !gid;
  let g: Gig | null = null;
  if (gid) { g = await gigById(gid); if (!g || g.seller !== u.id || g.publication === "archived") return { to: q(back, { m: "denied" }) }; }
  const prov = await provider(u.id);
  if (prov.selling_restricted) return { to: q(back, { m: "denied" }) };
  if (isNew && (await userGigs(u.id)).length >= (await limitOf(u.id, o))) return { to: q(back, { m: "limit" }) };
  const err = (code: string) => ({ to: q(back, { m: code, ...(gid ? { edit: gid } : { new: 1 }) }) + "#tcg-form" });
  const title = line(f.get("title"), 200);
  const desc = area(f.get("desc"), 20000);
  const cat = CATS[String(f.get("cat"))] ? String(f.get("cat")) : "other";
  const cur = CURS[String(f.get("cur"))] ? String(f.get("cur")) : "usd";
  const wiz = f.get("tcgw") === "1";
  let mode = String(f.get("mode") ?? "online");
  if (!["online", "person", "both"].includes(mode)) mode = "online";
  const loc = line(f.get("loc"), 80);
  if (title.length < 5 || title.length > 90) return err("title");
  if (desc.length < 40) return err("desc");
  const pn = f.getAll("pn[]"), pp = f.getAll("pp[]"), pd = f.getAll("pd[]"), px = f.getAll("px[]");
  const pk: Pk[] = [];
  for (let i = 0; i < 3; i++) {
    const n = line(pn[i], 40), p = parseFloat(String(pp[i] ?? "").replace(/[^0-9.]/g, "")) || 0;
    const d = Math.max(0, Math.min(365, parseInt(String(pd[i] ?? ""), 10) || 0)), x = line(px[i], 160);
    if (p <= 0 && n === "") continue;
    if (p < 5 || p > 50000) return err("price");
    pk.push({ n: n || (pk.length === 0 ? "Standard" : `Option ${pk.length + 1}`), p: Math.round(p * 100), d, x });
  }
  if (!pk.length) return err("price");
  if (isNew && !f.get("agree")) return err("agree");
  const from = pk.reduce((m, p) => (!m || p.p < m ? p.p : m), 0);
  const meta: GMeta = { ...(g?.meta ?? {}) };
  meta.mode = mode;
  if (isNew) { meta.agree = Math.floor(Date.now() / 1000); meta.terms = { fee: o.fee / 100, pct: o.pct, max: o.max }; }
  // Wizard details (snippet 240 save_post_tc_gig)
  if (wiz) {
    meta.short = area(f.get("tcgw_short"), 200);
    meta.provide = kses(String(f.get("tcgw_provide") ?? "")).slice(0, 8000);
    const w = String(f.get("tcgw_where") ?? ""); meta.where = WHERE[w] ? w : "online";
    meta.city = line(f.get("tcgw_city"), 60); meta.state = line(f.get("tcgw_state"), 60); meta.country = line(f.get("tcgw_country"), 60);
    meta.from = line(f.get("tcgw_from"), 5); meta.to = line(f.get("tcgw_to"), 5);
    const d = String(f.get("tcgw_delivery") ?? ""); meta.delivery = DELIVERY[d] ? d : "";
    const r = String(f.get("tcgw_resp") ?? ""); meta.resp = RESP[r] ? r : "few";
    const ra = String(f.get("tcgw_radius") ?? ""); meta.radius = ra in RADIUS ? ra : "";
    meta.note = area(f.get("tcgw_note"), 300);
    const v = String(f.get("tcgw_video") ?? "").trim(); meta.video = /^https?:\/\/[^\s"'<>]+$/i.test(v) ? v.slice(0, 500) : "";
    meta.tags = [...new Set(String(f.get("tcgw_tags") ?? "").slice(0, 400).split(",").map((x) => line(x, 30)).filter(Boolean))].slice(0, 10);
    meta.days = f.getAll("tcgw_days[]").map(String).filter((k) => DAYS[k]);
    const mm = String(f.get("tcgb_meet_mode") ?? "");
    if (["auto", "own", "none"].includes(mm)) meta.meet_mode = mm;
    const ml = String(f.get("tcgb_meet_link") ?? "").trim();
    if (/^https:\/\/[^\s"'<>]+$/i.test(ml)) meta.meet_link = ml.slice(0, 500); else if (ml === "") delete meta.meet_link;
  }
  const slug0 = slugify(title) || "gig";
  if (isNew) {
    const [row] = (await sql`insert into gigs (provider_id, title, slug, category, description, currency, price_from_minor, packages, delivery_mode, service_area, publication, entitlement, listing_fee_state, source, meta)
      values (${prov.id}, ${title}, ${slug0} || '-' || substr(md5(random()::text), 1, 5), ${cat}, ${desc}, ${cur}, ${from}, ${JSON.stringify(pk.map(pkOut))}, ${dm(mode)}, ${loc}, 'draft', 'none', 'unpaid', 'member', ${JSON.stringify(meta)})
      returning id`) as { id: number }[];
    gid = row!.id;
    // A clean slug when nobody has it yet (WordPress post_name).
    await sql`update gigs set slug = ${slug0} where id = ${gid} and not exists (select 1 from gigs where slug = ${slug0})`;
  }
  // Photos (cover + gallery). Uploads need Blob storage; a missing store saves the gig without them.
  try {
    const cover = await up(f, "img");
    if (cover) meta.cover = cover;
    if (wiz) {
      let gal = (meta.gallery ?? []).slice();
      const del = f.getAll("tcgw_galdel[]").map(String);
      if (del.length) gal = gal.filter((x) => !del.includes(x));
      if (gal.length < 6) gal = gal.concat(await upMany(f, "gal[]", 6 - gal.length));
      meta.gallery = gal.slice(0, 6);
    }
  } catch { /* photos are optional */ }
  const images = [meta.cover, ...(meta.gallery ?? [])].filter(Boolean);
  await sql`update gigs set title = ${title}, description = ${desc}, category = ${cat}, currency = ${cur}, price_from_minor = ${from}, packages = ${JSON.stringify(pk.map(pkOut))},
    delivery_mode = ${dm(mode)}, service_area = ${loc}, meta = ${JSON.stringify(meta)}, images = ${JSON.stringify(images)}, updated_at = now(), version = version + 1,
    publication = case when publication = 'changes_requested' then 'in_review' else publication end where id = ${gid}`;
  const after = (await gigById(gid))!;
  if (isNew || !after.paid) {
    if (await tryFree(u.id, gid, o)) return { to: q(back, { m: "free" }) };
    if (!payReady()) return { to: q(back, { m: "nopay" }) };
    return { pay: { gid, title } };
  }
  return { to: q(back, { m: "saved" }) };
}
const pkOut = (p: Pk) => ({ name: p.n, price_minor: p.p, deliverables: p.x, days: p.d });
const dm = (m: string) => (m === "person" ? "in_person" : m === "both" ? "both" : "online");

export async function feeCheckout(gid: number, title: string, email: string, uid: string) {
  const o = await opts();
  return startCheckout({ type: "gig_fee", ref: gid, amountMinor: o.fee, name: `Gig listing (one-time): ${title}`, email, userId: uid, cancelPath: q(MANAGE, { m: "feecancel" }), service: "gigs" });
}
/** tcgx_try_free: use a free gig (or a complimentary credit) instead of the listing fee. */
export async function tryFree(uid: string, gid: number, o: Opts) {
  const g = await gigById(gid);
  if (!g || g.seller !== uid || g.paid) return false;
  const [base] = (await sql`update gig_providers set free_gigs_used = free_gigs_used + 1 where user_id = ${uid} and free_gigs_used < ${o.free_n} returning id`) as { id: number }[];
  let how = "free";
  if (!base) {
    const [c] = (await sql`update gig_providers set free_credits = free_credits - 1 where user_id = ${uid} and free_credits > 0 returning id`) as { id: number }[];
    if (!c) return false;
    how = "credit";
  }
  await activate(gid, how, null);
  return true;
}
/** tc_payment_paid gig_fee: mark the listing paid and put it live, or hide it when the member is over their limit. */
export async function activate(gid: number, how: string, paymentRef: string | null) {
  const [g] = (await sql`update gigs set paid_at = now(), entitlement = ${how === "paid" ? "listing_fee" : "free_allowance"}, listing_fee_state = ${how === "paid" ? "paid" : "not_required"},
      listing_payment_ref = case when ${paymentRef ?? ""} <> '' then ${paymentRef ?? ""} else listing_payment_ref end, meta = meta || ${JSON.stringify({ how })}::jsonb
    where id = ${gid} and paid_at is null returning id`) as { id: number }[];
  if (!g) return;
  const gig = (await gigById(gid))!;
  const o = await opts();
  const live = (await userGigs(gig.seller, true)).length;
  if (live >= (await limitOf(gig.seller, o))) await sql`update gigs set publication = 'paused', review_reason = 'Over the gig limit', meta = meta || '{"hold":true}'::jsonb where id = ${gid}`;
  else await sql`update gigs set publication = 'published', published_at = coalesce(published_at, now()), meta = meta - 'hold' where id = ${gid} and publication in ('draft','in_review','changes_requested','paused')`;
  await notify(gig.seller, "community", `Your gig "${gig.title}" is live. Set up payouts so buyers can book you.`, { url: MANAGE });
  await sendAccountMail(ADMIN_EMAIL, `New gig listed: ${gig.title}`, `A member ${how === "paid" ? "paid the gig listing fee" : "used a free gig"} and the gig is now live: ${siteOrigin()}${gigUrl(gig.slug)}`).catch(() => false);
}
export async function removeGig(uid: string, gid: number) {
  const r = (await sql`update gigs g set publication = 'archived', review_reason = 'Removed by the seller', updated_at = now() from gig_providers gp
    where gp.id = g.provider_id and gp.user_id = ${uid} and g.id = ${gid} and g.publication <> 'archived' returning g.id`) as unknown[];
  return r.length > 0;
}

/** tcg_enforce_limits: gigs beyond a member's limit are hidden until they upgrade, and come back when they do. */
export async function enforceLimits(only?: string) {
  const o = await opts();
  const users = only ? [only] : ((await sql`select distinct gp.user_id from gigs g join gig_providers gp on gp.id = g.provider_id where g.publication in ('published','paused')`) as { user_id: string }[]).map((r) => r.user_id);
  for (const uid of users) {
    const lim = await limitOf(uid, o);
    const live = await userGigs(uid, true);
    if (live.length > lim) {
      for (const g of live.slice(lim)) await sql`update gigs set publication = 'paused', review_reason = 'Over the gig limit', meta = meta || '{"hold":true}'::jsonb where id = ${g.id}`;
      await notify(uid, "community", `Some of your gigs are hidden: you can have ${o.max} live gigs without Business Pro.`, { url: MANAGE });
    } else {
      let room = lim - live.length;
      const held = (await sql`select g.id from gigs g join gig_providers gp on gp.id = g.provider_id where gp.user_id = ${uid} and g.publication = 'paused' and g.meta->>'hold' = 'true' order by g.created_at`) as { id: number }[];
      for (const h of held) { if (room < 1) break; await sql`update gigs set publication = 'published', review_reason = '', meta = meta - 'hold' where id = ${h.id}`; room--; }
    }
  }
}

/* ---------- bookings ---------- */
export type Booking = {
  id: number; gid: number | null; title: string; slug: string; pk: string; pkObj: Pk | null; buyer: string; seller: string; status: string; payment: string; when: string; time: string; ts: number;
  conf: boolean; meet: string; online: boolean; loc: string; amt: number; fee: number; cur: string; note: string; paid_at: string | null; done_at: string | null; meta: Record<string, unknown>; sid: string | null; acct: string;
};
type BRow = { id: number; gig_id: number | null; buyer_user_id: string; seller: string; status: string; payment_state: string; meta: Record<string, unknown>; service_snapshot: Record<string, unknown>; subtotal_minor: number; platform_fee_minor: number; currency: string; provider_ref: string | null; connected_account: string; g_title: string | null; g_slug: string | null; g_mode: string | null; g_loc: string | null };
const B_SELECT = sql`select b.*, gp.user_id seller, g.title g_title, g.slug g_slug, g.delivery_mode g_mode, g.service_area g_loc from gig_bookings b join gig_providers gp on gp.id = b.provider_id left join gigs g on g.id = b.gig_id`;
/** WordPress tco_status from the portal's booking and payment states. */
export function woStatus(status: string, pay: string) {
  if (status === "completed") return "completed";
  if (status === "cancelled" && ["refunded", "partially_refunded"].includes(pay)) return "cancelled";
  if (pay === "paid" && ["awaiting_provider", "confirmed", "in_progress", "completion_pending"].includes(status)) return "paid";
  if (status === "requested" && pay === "pending") return "pending";
  if (pay === "abandoned") return "abandoned";
  return status === "cancelled" ? "cancelled" : "failed";
}
/** "Y-m-d" + "H:i" in the site's time zone to a timestamp (seconds). */
export function siteTs(date: string, time: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return 0;
  const [y, m, d] = date.split("-").map(Number); const [hh, mm] = (time || "09:00").split(":").map(Number);
  const guess = Date.UTC(y!, m! - 1, d!, hh || 0, mm || 0);
  const off = (at: number) => { const p = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(at)); const v = (t: string) => Number(p.find((x) => x.type === t)!.value); return Date.UTC(v("year"), v("month") - 1, v("day"), v("hour"), v("minute")) - at; };
  let t = guess - off(guess); t = guess - off(t);
  return Math.floor(t / 1000);
}
function toBooking(r: BRow): Booking {
  const m = r.meta ?? {}; const snap = r.service_snapshot ?? {};
  const when = String(m.when ?? ""), time = String(m.time ?? "");
  const pkObj = (snap.pk as Pk) ?? null;
  return {
    id: Number(r.id), gid: r.gig_id ? Number(r.gig_id) : null, title: r.g_title ?? String(snap.title ?? "Gig booking"), slug: r.g_slug ?? "", pk: pkObj?.n ?? String(snap.package ?? ""), pkObj,
    buyer: r.buyer_user_id, seller: r.seller, status: woStatus(r.status, r.payment_state), payment: r.payment_state, when, time, ts: when ? siteTs(when, time) : 0,
    conf: Boolean(m.conf) || r.status === "confirmed", meet: String(m.meet ?? ""), online: ["online", "both"].includes(r.g_mode ?? String(snap.mode ?? "")), loc: r.g_loc ?? "",
    amt: Number(r.subtotal_minor) || 0, fee: Number(r.platform_fee_minor) || 0, cur: r.currency || "usd", note: String(snap.note ?? ""), paid_at: (m.paid_at as string) ?? null, done_at: (m.done_at as string) ?? null,
    meta: m, sid: r.provider_ref, acct: r.connected_account,
  };
}
export async function booking(id: number) { const [r] = (await sql`${B_SELECT} where b.id = ${id}`) as BRow[]; return r ? toBooking(r) : null; }
export async function bookingsAs(uid: string, role: "seller" | "buyer", states: string[]) {
  const rows = (await sql`${B_SELECT} where ${role === "seller" ? sql`gp.user_id = ${uid}` : sql`b.buyer_user_id = ${uid}`} order by b.created_at desc limit 300`) as BRow[];
  return rows.map(toBooking).filter((b) => states.includes(b.status)).slice(0, 100);
}
/** tcgb_orders_for: paid or completed bookings where the member is the seller or the buyer, soonest first. */
export async function ordersFor(uid: string) {
  const rows = (await sql`${B_SELECT} where (gp.user_id = ${uid} or b.buyer_user_id = ${uid}) and b.payment_state = 'paid' order by b.created_at desc limit 200`) as BRow[];
  const all = rows.map(toBooking).filter((b) => ["paid", "completed"].includes(b.status));
  return all.sort((a, b) => (a.ts || Number.MAX_SAFE_INTEGER) - (b.ts || Number.MAX_SAFE_INTEGER));
}

type Sess = { id: string; url?: string; payment_status: string; status?: string; payment_intent?: string | { id: string } | null };
/** admin_post_tcg_book: start Stripe Checkout on the seller's account. Returns where to send the buyer. */
export async function book(u: { id: string; name: string; email: string }, gid: number, f: FormData): Promise<string> {
  const g = await gigById(gid);
  const gl = g ? gigUrl(g.slug) : LIST;
  const bad = (c: string) => q(gl, { gb: c }) + "#tcg-book";
  if (!g || g.publication !== "published") return bad("gone");
  if (u.id === g.seller) return bad("own");
  const i = Number(f.get("pk")) || 0; const p = g.pk[i];
  if (!p) return bad("pk");
  const { org, state } = await sellerAcct(g.seller);
  if (!org?.stripe_account || state !== "ready" || !payReady()) return bad("seller");
  const o = await opts();
  const note = area(f.get("note"), 1000);
  const whenRaw = String(f.get("when") ?? ""); const when = /^\d{4}-\d{2}-\d{2}$/.test(whenRaw) ? whenRaw : "";
  const tRaw = String(f.get("tcgb_time") ?? ""); const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(tRaw) ? tRaw : "";
  const amt = p.p, fee = feeCents(amt, o), cur = g.currency || "usd";
  const ts = when ? siteTs(when, time) : 0;
  const [row] = (await sql`insert into gig_bookings (gig_id, provider_id, buyer_user_id, buyer_name, buyer_email, service_snapshot, service_at, timezone, remote, location, requirements, status, payment_state, currency,
      subtotal_minor, total_minor, platform_fee_minor, fee_snapshot, gateway, connected_account, transfer_state, payout_state, meta)
    values (${g.id}, ${g.provider_id}, ${u.id}, ${u.name}, ${u.email}, ${JSON.stringify({ title: g.title, pk: p, package: p.n, price_minor: amt, note, mode: g.mode === "person" ? "in_person" : g.mode, source: "member" })},
      ${ts ? new Date(ts * 1000) : null}, ${TZ}, ${g.mode !== "person"}, ${g.loc}, ${note}, 'requested', 'pending', ${cur}, ${amt}, ${amt}, ${fee}, ${JSON.stringify({ rate: o.pct / 100, pct: o.pct })},
      'stripe', ${org.stripe_account}, 'not_applicable', 'not_applicable', ${JSON.stringify({ when, time })}) returning id`) as { id: number }[];
  const oid = row!.id;
  const origin = siteOrigin();
  let s: Sess;
  try {
    s = await stripe<Sess>("POST", "checkout/sessions", {
      mode: "payment", "line_items[0][quantity]": 1, "line_items[0][price_data][currency]": cur, "line_items[0][price_data][unit_amount]": amt,
      "line_items[0][price_data][product_data][name]": `${g.title} — ${p.n}`, success_url: `${origin}${gl}?gb=done&o=${oid}&session_id={CHECKOUT_SESSION_ID}`, cancel_url: `${origin}${gl}?gb=cancel&o=${oid}`,
      client_reference_id: `gig-${oid}`, customer_email: u.email, expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
      "metadata[tc_type]": "gig_order", "metadata[tc_id]": oid, "metadata[user_id]": u.id, "metadata[gig_id]": g.id, "metadata[site]": "tokunbocentral.com",
      "payment_intent_data[description]": `Gig booking: ${g.title}`, "payment_intent_data[application_fee_amount]": fee, "payment_intent_data[metadata][tc_gig_order]": oid,
    }, org.stripe_account);
  } catch {
    await sql`update gig_bookings set status = 'cancelled', payment_state = 'failed', updated_at = now() where id = ${oid}`;
    return bad("stripe");
  }
  await sql`update gig_bookings set provider_ref = ${s.id}, updated_at = now() where id = ${oid}`;
  try { await sql`insert into payments (product_type, order_ref, amount_minor, currency, mode, provider, provider_ref, user_id, fulfillment)
    values ('gig_order', ${String(oid)}, ${amt}, ${cur}, 'payment', 'stripe', ${s.id}, ${u.id}, 'unfulfilled')`; } catch { /* recorded best-effort */ }
  await sql`insert into gig_booking_events (booking_id, kind, note, created_by) values (${oid}, 'checkout_started', '', ${u.id})`;
  return s.url ?? bad("stripe");
}
/** The buyer lands back on the gig page (template_redirect in snippet 235). */
export async function bookingReturn(uid: string | null, oid: number, gb: string, sid: string) {
  const b = await booking(oid);
  if (!b || !uid || b.buyer !== uid) return;
  if (gb === "cancel") { await sql`update gig_bookings set status = 'expired', payment_state = 'abandoned', updated_at = now() where id = ${oid} and status = 'requested' and payment_state = 'pending'`; return; }
  if (gb !== "done" || !/^cs_(live|test)_[A-Za-z0-9]+$/.test(sid) || b.sid !== sid) return;
  await checkBooking(oid);
}
export async function checkBooking(oid: number) {
  const b = await booking(oid);
  if (!b || b.status !== "pending" || !b.sid || !payReady()) return b?.status ?? "unknown";
  let s: Sess;
  try { s = await stripe<Sess>("GET", `checkout/sessions/${encodeURIComponent(b.sid)}`, undefined, b.acct || undefined); } catch { return b.status; }
  if (s.payment_status === "paid") { await orderPaid(oid, s); return "paid"; }
  if (s.status === "expired") { await sql`update gig_bookings set status = 'expired', payment_state = 'abandoned', updated_at = now() where id = ${oid} and payment_state = 'pending'`; return "abandoned"; }
  return b.status;
}
/** tcg_order_paid plus snippet 250's paid hook (video link and calendar details). Runs once per booking. */
export async function orderPaid(oid: number, s: Sess) {
  const pi = typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent?.id ?? "";
  const won = (await sql`update gig_bookings set status = 'awaiting_provider', payment_state = 'paid', payment_intent = ${pi}, updated_at = now(),
      meta = meta || ${JSON.stringify({ paid_at: new Date().toISOString() })}::jsonb where id = ${oid} and status = 'requested' and payment_state = 'pending' returning id`) as unknown[];
  if (!won.length) return;
  await sql`update payments set paid_at = coalesce(paid_at, now()), settlement_ref = ${pi}, fulfillment = 'fulfilled' where provider = 'stripe' and provider_ref = ${s.id}`;
  await sql`insert into gig_booking_events (booking_id, kind, note) values (${oid}, 'paid', ${s.id})`;
  let b = (await booking(oid))!;
  const o = await opts();
  const [bu] = (await sql`select name, email from "user" where id = ${b.buyer}`) as { name: string; email: string }[];
  const [sl] = (await sql`select name, email from "user" where id = ${b.seller}`) as { name: string; email: string }[];
  const origin = siteOrigin();
  await notify(b.seller, "community", `New booking: ${bu?.name ?? "A member"} booked "${b.title}" (${money(b.amt, b.cur)}).`, { url: q(MANAGE, { t: "orders" }) });
  await notify(b.buyer, "community", `Your booking for "${b.title}" is confirmed.`, { url: q(MANAGE, { t: "mine" }) });
  if (sl) await sendAccountMail(sl.email, `New gig booking: ${b.title}`, `You have a new booking on Tokunbo Central.\n\nGig: ${b.title}\nOption: ${b.pk}\nPrice: ${money(b.amt, b.cur)}\nYou receive: ${money(b.amt - b.fee, b.cur)} (after the ${o.pct}% Tokunbo Central fee, before Stripe's processing fee)\nBuyer: ${bu ? `${bu.name} <${bu.email}>` : ""}\nPreferred date: ${b.when || "not given"}\nNote: ${b.note}\n\nManage your bookings: ${origin}${q(MANAGE, { t: "orders" })}`).catch(() => false);
  if (bu) await sendAccountMail(bu.email, `Booking confirmed: ${b.title}`, `Thanks for booking on Tokunbo Central.\n\nGig: ${b.title}\nSeller: ${sl?.name ?? ""}\nPaid: ${money(b.amt, b.cur)}\n\nThe seller has your details and will be in touch. See your bookings: ${origin}${q(MANAGE, { t: "mine" })}`).catch(() => false);
  // snippet 250: video room for online gigs, then calendar details to both
  await makeMeet(oid);
  b = (await booking(oid))!;
  await calMail(b.seller, `Please confirm: ${b.title} booking`, ["You have a new paid booking. Please confirm the date and time (or suggest another) from your calendar on Tokunbo Central so your client knows it is set.", "", ...(await details(b, b.seller))]);
  await calMail(b.buyer, `Booking details: ${b.title}`, ["Thanks for booking. Here are your booking details. The seller will confirm the date and time shortly.", "", ...(await details(b, b.buyer))]);
  await notify(b.seller, "community", `Please confirm the date and time for "${b.title}".`, { url: ACCOUNT_CAL });
}
/** Seller actions on a booking: mark completed, or cancel with a full refund (admin_post_tcg_order). */
export async function orderAction(uid: string, oid: number, act: string): Promise<string> {
  const back = q(MANAGE, { t: "orders" });
  const b = await booking(oid);
  if (!b || b.seller !== uid || b.status !== "paid") return back;
  if (act === "complete") {
    await sql`update gig_bookings set status = 'completed', updated_at = now(), meta = meta || ${JSON.stringify({ done_at: new Date().toISOString() })}::jsonb where id = ${oid}`;
    await sql`insert into gig_booking_events (booking_id, kind, note, created_by) values (${oid}, 'completed', 'Marked completed by the seller', ${uid})`;
    await notify(b.buyer, "community", `Your booking for "${b.title}" was marked as completed.`, { url: q(MANAGE, { t: "mine" }) });
    await askReview(oid);
    return q(back, { m: "completed" });
  }
  if (act === "cancel") {
    const pi = String((await sql`select payment_intent from gig_bookings where id = ${oid}`).at(0)?.payment_intent ?? "");
    if (!pi || !payReady()) return q(back, { m: "refundfail", why: "No payment found" });
    let r: { id: string };
    try { r = await stripe<{ id: string }>("POST", "refunds", { payment_intent: pi, refund_application_fee: "true", "metadata[tc_gig_order]": oid }, b.acct || undefined); }
    catch (x) { return q(back, { m: "refundfail", why: (x as Error).message.slice(0, 140) }); }
    await sql`update gig_bookings set status = 'cancelled', payment_state = 'refunded', refunded_minor = total_minor, updated_at = now() where id = ${oid}`;
    try { await sql`insert into gig_refunds (booking_id, amount_minor, currency, reason, status, provider_ref, requested_by, decided_by, decided_at) values (${oid}, ${b.amt}, ${b.cur}, 'Cancelled by the seller', 'recorded', ${r.id}, ${uid}, ${uid}, now())`; } catch { /* recorded best-effort */ }
    await sql`insert into gig_booking_events (booking_id, kind, note, created_by) values (${oid}, 'cancelled', 'Cancelled and refunded by the seller', ${uid})`;
    await notify(b.buyer, "community", `The seller cancelled your booking for "${b.title}". You have been refunded in full.`, { url: q(MANAGE, { t: "mine" }) });
    const [bu] = (await sql`select email from "user" where id = ${b.buyer}`) as { email: string }[];
    if (bu) await sendAccountMail(bu.email, `Booking cancelled and refunded: ${b.title}`, `The seller cancelled your booking for "${b.title}" on Tokunbo Central. A full refund is on its way to your card; it usually arrives within 5 to 10 business days.`).catch(() => false);
    return q(back, { m: "cancelled" });
  }
  return back;
}

/* ---------- calendar, video links and reminders (snippet 250) ---------- */
export async function nameOf(uid: string) { const [u] = (await sql`select name from "user" where id = ${uid}`) as { name: string }[]; return u?.name || "Member"; }
const fmt = (ts: number, o: Intl.DateTimeFormatOptions) => new Date(ts * 1000).toLocaleString("en-GB", { timeZone: TZ, ...o });
export const wpDate = {
  /** D j M Y */ long: (ts: number) => fmt(ts, { weekday: "short", day: "numeric", month: "short", year: "numeric" }).replace(/,/g, ""),
  /** g:i a */ time: (ts: number) => new Date(ts * 1000).toLocaleString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase().replace(/\s?([ap]m)/, " $1"),
  day: (ts: number) => fmt(ts, { day: "numeric" }), mon: (ts: number) => fmt(ts, { month: "short" }),
  ymd: (ts: number) => new Date(ts * 1000).toLocaleDateString("en-CA", { timeZone: TZ }),
  mdy: (ts: number) => new Date(ts * 1000).toLocaleDateString("en-US", { timeZone: TZ, month: "short", day: "numeric", year: "numeric" }),
};
export const today = () => wpDate.ymd(Date.now() / 1000);
export function whenText(b: Booking) { return !b.when ? "Date to be agreed" : wpDate.long(b.ts) + (b.time ? ` · ${wpDate.time(b.ts)}` : ""); }
export async function meetPref(gid: number | null) { if (!gid) return "auto"; const g = await gigById(gid); const p = g?.meta.meet_mode; return p && ["auto", "own", "none"].includes(p) ? p : "auto"; }
export async function makeMeet(oid: number) {
  const b = await booking(oid);
  if (!b || !b.online || b.meet) return b?.meet ?? "";
  const mode = await meetPref(b.gid);
  let url = "";
  if (mode === "own" && b.gid) url = (await gigById(b.gid))?.meta.meet_link ?? "";
  if (mode === "auto" || (mode === "own" && !url)) url = `https://meet.jit.si/TokunboCentral-${oid}-${randomBytes(8).toString("base64url").replace(/[^a-z0-9]/gi, "").toLowerCase().slice(0, 10)}`;
  if (url) await sql`update gig_bookings set meta = meta || ${JSON.stringify({ meet: url })}::jsonb where id = ${oid}`;
  return url;
}
const icsEsc = (s: string) => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const gm = (ts: number) => new Date(ts * 1000).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
export async function vevent(b: Booking, forUid: string) {
  if (!b.ts) return "";
  const other = forUid === b.seller ? b.buyer : b.seller; const on = await nameOf(other);
  const desc = `Tokunbo Central gig booking${b.pk ? ` (${b.pk})` : ""} with ${on}.${b.meet ? `\nVideo call: ${b.meet}` : ""}\nManage: ${siteOrigin()}${ACCOUNT_CAL}`;
  const l = ["BEGIN:VEVENT", `UID:tcgig-${b.id}@tokunbocentral.com`, `DTSTAMP:${gm(Date.now() / 1000)}`];
  if (b.time) { l.push(`DTSTART:${gm(b.ts)}`, `DTEND:${gm(b.ts + 3600)}`); } else { l.push(`DTSTART;VALUE=DATE:${b.when.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${wpDate.ymd(b.ts + 86400).replace(/-/g, "")}`); }
  l.push(`SUMMARY:${icsEsc(`${b.title} — ${on}`)}`, `DESCRIPTION:${icsEsc(desc)}`);
  if (b.meet) l.push(`LOCATION:${icsEsc(b.meet)}`, `URL:${b.meet}`); else if (b.loc) l.push(`LOCATION:${icsEsc(b.loc)}`);
  l.push(`STATUS:${b.status === "completed" || b.conf ? "CONFIRMED" : "TENTATIVE"}`, "BEGIN:VALARM", "TRIGGER:-PT1H", "ACTION:DISPLAY", `DESCRIPTION:${icsEsc(b.title)}`, "END:VALARM", "END:VEVENT");
  return l.join("\r\n");
}
export const ics = (events: string[], name = "Tokunbo Central gigs") => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Tokunbo Central//Gigs//EN\r\nCALSCALE:GREGORIAN\r\nMETHOD:PUBLISH\r\nX-WR-CALNAME:${icsEsc(name)}\r\n${events.filter(Boolean).join("\r\n")}\r\nEND:VCALENDAR\r\n`;
export async function gcal(b: Booking, forUid: string) {
  if (!b.ts) return "";
  const other = forUid === b.seller ? b.buyer : b.seller;
  const dates = b.time ? `${gm(b.ts)}/${gm(b.ts + 3600)}` : `${b.when.replace(/-/g, "")}/${wpDate.ymd(b.ts + 86400).replace(/-/g, "")}`;
  const e = encodeURIComponent;
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${e(`${b.title} — ${await nameOf(other)}`)}&dates=${dates}&details=${e(`Tokunbo Central gig booking.${b.meet ? ` Video call: ${b.meet}` : ""}`)}&location=${e(b.meet || b.loc)}`;
}
export async function feedToken(uid: string) {
  const p = await provider(uid);
  if (p.feed_token) return p.feed_token;
  const t = randomBytes(24).toString("base64url").replace(/[^A-Za-z0-9]/g, "").slice(0, 32);
  await sql`update gig_providers set feed_token = ${t} where id = ${p.id} and feed_token is null`;
  return (await provider(uid)).feed_token!;
}
export async function feedUrl(uid: string) { return `${siteOrigin()}/api/gigs/feed/?t=${await feedToken(uid)}&u=${encodeURIComponent(uid)}`; }
export async function resetFeed(uid: string) { const p = await provider(uid); await sql`update gig_providers set feed_token = null where id = ${p.id}`; await feedToken(uid); }
export async function details(b: Booking, forUid: string) {
  const l = [`Gig: ${b.title}${b.pk ? ` (${b.pk})` : ""}`, `${forUid === b.seller ? "Client: " : "Seller: "}${await nameOf(forUid === b.seller ? b.buyer : b.seller)}`, `When: ${whenText(b)}${b.when ? " (US Eastern time)" : ""}`];
  if (b.meet) l.push(`Video call link: ${b.meet}`); else if (b.loc) l.push(`Where: ${b.loc}`);
  if (b.ts) { l.push(`Add to Google Calendar: ${await gcal(b, forUid)}`); l.push(`Add to Outlook or Apple Calendar: ${siteOrigin()}/api/gigs/ics/?b=${b.id}`); }
  return l;
}
async function calMail(uid: string, subject: string, lines: string[]) {
  const [u] = (await sql`select name, email from "user" where id = ${uid}`) as { name: string; email: string }[];
  if (!u) return;
  await sendAccountMail(u.email, subject, `Hi ${u.name},\n\n${lines.join("\n")}\n\nYour bookings and calendar: ${siteOrigin()}${ACCOUNT_CAL}\n\nTokunbo Central`).catch(() => false);
}
/** admin_post_tcgb_act: the seller confirms the booking, optionally with a new date, time or video link. */
export async function confirmBooking(uid: string, oid: number, f: FormData): Promise<string> {
  const b = await booking(oid);
  if (!b) return "expired";
  if (b.seller !== uid) return "denied";
  const d = String(f.get("when") ?? ""), t = String(f.get("time") ?? "");
  const m: Record<string, unknown> = {};
  let moved = false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(d) && (d !== b.when || t !== b.time)) { m.when = d; moved = true; }
  if (moved || t !== b.time) { if (/^([01]\d|2[0-3]):[0-5]\d$/.test(t)) m.time = t; else if (t === "") m.time = ""; moved = moved || t !== b.time; }
  const meet = String(f.get("meet") ?? "").trim();
  if (f.has("meet") && b.online && /^https:\/\/[^\s"'<>]+$/i.test(meet)) m.meet = meet.slice(0, 500);
  m.conf = true; m.conf_at = new Date().toISOString();
  const drop = moved ? ["r24", "r1"] : [];
  const when = (m.when as string) ?? b.when, time = (m.time as string) ?? b.time;
  const ts = when ? siteTs(when, time) : 0;
  await sql`update gig_bookings set meta = (meta - ${drop}::text[]) || ${JSON.stringify(m)}::jsonb, status = case when status = 'awaiting_provider' then 'confirmed' else status end,
    service_at = ${ts ? new Date(ts * 1000) : null}, updated_at = now() where id = ${oid}`;
  await sql`insert into gig_booking_events (booking_id, kind, note, created_by) values (${oid}, ${moved ? "rescheduled" : "confirmed"}, ${when ? `${when} ${time}`.trim() : ""}, ${uid})`;
  let nb = (await booking(oid))!;
  if (!nb.meet) { await makeMeet(oid); nb = (await booking(oid))!; }
  const sn = await nameOf(nb.seller);
  await calMail(nb.buyer, `${moved ? "New time confirmed: " : "Booking confirmed: "}${nb.title}`, [moved ? `${sn} confirmed your booking for a new date or time.` : `${sn} confirmed your booking.`, "", ...(await details(nb, nb.buyer))]);
  await notify(nb.buyer, "community", `${sn} confirmed "${nb.title}" for ${whenText(nb)}.`, { url: ACCOUNT_CAL });
  return moved ? "moved" : "confirmed";
}
/** Hourly (tcg_hourly + tcgb_cron): settle open checkouts, enforce gig limits and send reminders. */
export async function gigsHourly() {
  if (payReady()) {
    const pend = (await sql`select id from gig_bookings where status = 'requested' and payment_state = 'pending' and provider_ref is not null and created_at > now() - interval '2 days' limit 50`) as { id: number }[];
    for (const p of pend) await checkBooking(p.id).catch(() => null);
  }
  await enforceLimits().catch(() => null);
  const rows = (await sql`${B_SELECT} where b.payment_state = 'paid' and b.status in ('awaiting_provider','confirmed') and b.service_at between now() - interval '1 hour' and now() + interval '2 days' limit 300`) as BRow[];
  const now = Date.now() / 1000;
  for (const b of rows.map(toBooking)) {
    if (!b.ts) continue;
    const left = b.ts - now;
    if (left > 0 && left <= 86400 + 1800 && !b.meta.r24) {
      await sql`update gig_bookings set meta = meta || ${JSON.stringify({ r24: Math.floor(now) })}::jsonb where id = ${b.id}`;
      for (const u of [b.seller, b.buyer]) { await calMail(u, `Reminder: ${b.title} is tomorrow`, ["This is a reminder about your booking.", "", ...(await details(b, u))]); await notify(u, "community", `Reminder: "${b.title}" is coming up ${whenText(b)}.`, { url: ACCOUNT_CAL }); }
    }
    if (b.time && left > 0 && left <= 90 * 60 && !b.meta.r1) {
      await sql`update gig_bookings set meta = meta || ${JSON.stringify({ r1: Math.floor(now) })}::jsonb where id = ${b.id}`;
      for (const u of [b.seller, b.buyer]) { await calMail(u, `Starting soon: ${b.title}`, ["Your booking starts in about an hour.", "", ...(await details(b, u))]); await notify(u, "community", `"${b.title}" starts soon${b.meet ? ". Join the video call from your calendar." : "."}`, { url: ACCOUNT_CAL }); }
    }
  }
}

/* ---------- reviews (snippet 254) ---------- */
export type Review = { id: number; gig_id: number; gig_title: string; gig_slug: string; seller: string; user_id: string; name: string; image: string | null; rating: number; body: string; photos: string[]; reply: string; created_at: string };
const R_SELECT = sql`select r.*, g.title gig_title, g.slug gig_slug, gp.user_id seller, coalesce(u.name, 'Member') name, u.image from gig_reviews r join gigs g on g.id = r.gig_id join gig_providers gp on gp.id = g.provider_id left join "user" u on u.id = r.user_id`;
export async function reviewsFor(gid: number, n = 20) { return (await sql`${R_SELECT} where r.gig_id = ${gid} and r.status = 'approved' order by r.created_at desc limit ${n}`) as Review[]; }
export async function reviewsOfSeller(uid: string, n: number) { return (await sql`${R_SELECT} where gp.user_id = ${uid} and r.status = 'approved' and g.publication in ('published','paused') order by r.created_at desc limit ${n}`) as Review[]; }
export async function sellerRating(uid: string) {
  const [r] = (await sql`select count(*)::int n, coalesce(round(avg(r.rating)::numeric, 2), 0)::float avg from gig_reviews r join gigs g on g.id = r.gig_id join gig_providers gp on gp.id = g.provider_id where gp.user_id = ${uid} and r.status = 'approved'`) as { n: number; avg: number }[];
  return r ?? { n: 0, avg: 0 };
}
export async function ratingDist(gid: number) {
  const rows = (await sql`select rating, count(*)::int n from gig_reviews where gig_id = ${gid} and status = 'approved' group by rating`) as { rating: number; n: number }[];
  const d: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }; for (const r of rows) d[r.rating] = r.n; return d;
}
/** Completed bookings this member can still review for a gig. */
export async function eligible(uid: string | null, gid: number) {
  if (!uid) return [];
  return ((await sql`select b.id from gig_bookings b where b.buyer_user_id = ${uid} and b.gig_id = ${gid} and b.status = 'completed' and not exists (select 1 from gig_reviews r where r.booking_id = b.id) order by b.id limit 10`) as { id: number }[]).map((r) => r.id);
}
/** tcgr_name: first name and last initial. */
export function shortName(name: string) { const p = String(name || "Member").trim().split(/\s+/); return p[0] + (p[1] ? ` ${p[1].charAt(0).toUpperCase()}.` : ""); }
export async function saveReview(uid: string, oid: number, f: FormData, upMany: UpMany): Promise<{ to: string }> {
  const b = await booking(oid);
  const back = b?.slug ? gigUrl(b.slug) : LIST;
  const bad = (m: string) => ({ to: q(back, { rv: m }) + "#reviews" });
  if (!b || b.buyer !== uid || b.status !== "completed" || !b.gid) return bad("denied");
  if (((await sql`select 1 from gig_reviews where booking_id = ${oid}`) as unknown[]).length) return bad("denied");
  const r = Number(f.get("rating")) || 0; const t = area(f.get("text"), 1000);
  if (r < 1 || r > 5 || t.length < 20) return bad("short");
  let photos: string[] = [];
  try { photos = await upMany(f, "photos[]", 4); } catch { photos = []; }
  const [row] = (await sql`insert into gig_reviews (gig_id, booking_id, user_id, rating, body, photos) values (${b.gid}, ${oid}, ${uid}, ${r}, ${t}, ${JSON.stringify(photos)}) on conflict (booking_id) do nothing returning id`) as { id: number }[];
  if (!row) return bad("denied");
  const [me] = (await sql`select name from "user" where id = ${uid}`) as { name: string }[];
  const nm = shortName(me?.name ?? "");
  const link = `${siteOrigin()}${back}#review-${row.id}`;
  await notify(b.seller, "community", `${nm} left a ${r}-star review on "${b.title}".`, { url: `${back}#review-${row.id}` });
  const [sl] = (await sql`select email from "user" where id = ${b.seller}`) as { email: string }[];
  if (sl) await sendAccountMail(sl.email, `New ${r}-star review: ${b.title}`, `${nm} reviewed your gig on Tokunbo Central.\n\nRating: ${r}/5\n\n"${t}"\n\nRead and reply: ${link}`).catch(() => false);
  return { to: q(back, { rv: "thanks" }) + "#reviews" };
}
export async function replyReview(uid: string, rid: number, text: string): Promise<string> {
  const [r] = (await sql`${R_SELECT} where r.id = ${rid}`) as Review[];
  if (!r) return LIST;
  const back = `${gigUrl(r.gig_slug)}#review-${rid}`;
  const t = area(text, 800);
  if (r.seller === uid && !r.reply && t) {
    await sql`update gig_reviews set reply = ${t}, replied_at = now() where id = ${rid} and reply = ''`;
    await notify(r.user_id, "community", `${await nameOf(uid)} replied to your review.`, { url: back });
  }
  return back;
}
async function askReview(oid: number) {
  const b = await booking(oid);
  if (!b || b.meta.asked || !b.slug) return;
  await sql`update gig_bookings set meta = meta || ${JSON.stringify({ asked: Math.floor(Date.now() / 1000) })}::jsonb where id = ${oid}`;
  const link = `${gigUrl(b.slug)}#review`;
  await notify(b.buyer, "community", `How was "${b.title}"? Leave a review.`, { url: link });
  const [u] = (await sql`select name, email from "user" where id = ${b.buyer}`) as { name: string; email: string }[];
  if (u) await sendAccountMail(u.email, `How was your booking? ${b.title}`, `Hi ${u.name},\n\nYour booking for "${b.title}" is marked as completed. Would you take a minute to leave a review? It helps other members book with confidence.\n\nLeave a review: ${siteOrigin()}${link}\n\nTokunbo Central`).catch(() => false);
}

/* ---------- safety badge request (snippet 251) ---------- */
export async function requestBadge(uid: string) {
  const p = await provider(uid);
  if (p.badge_requested_at) return;
  await sql`update gig_providers set badge_requested_at = now() where id = ${p.id}`;
  const [u] = (await sql`select name, email from "user" where id = ${uid}`) as { name: string; email: string }[];
  await sendAccountMail(ADMIN_EMAIL, `Background check badge request: ${u?.name ?? ""}`, `A member asked for the Background checked badge on Gigs.\n\nName: ${u?.name ?? ""}\nEmail: ${u?.email ?? ""}\nGigs: ${siteOrigin()}${LIST}\n\nReply to them to review a recent background check. To give the badge, open their provider record in the admin portal (Gigs → Providers) and tick "Background checked":\n${siteOrigin()}/manage/gigs/?tab=providers`).catch(() => false);
}

/* ---------- seller page (snippet 253) ---------- */
export type SellerPage = { name: string; tag: string; about: string; area: string; phone: string; email: string; cover: string; why: string[]; faq: { q: string; a: string }[] };
export async function sellerPage(uid: string): Promise<SellerPage> {
  const p = await providerIf(uid);
  const d = (p?.page ?? {}) as Partial<SellerPage>;
  return { name: d.name ?? "", tag: d.tag ?? "", about: d.about ?? "", area: d.area ?? "", phone: d.phone ?? "", email: d.email ?? "", cover: d.cover ?? "", why: d.why ?? [], faq: d.faq ?? [] };
}
export async function saveSellerPage(uid: string, f: FormData, up: Up) {
  const p = await provider(uid);
  const s = await sellerPage(uid);
  s.name = line(f.get("name"), 70); s.tag = line(f.get("tag"), 60); s.area = line(f.get("area"), 80); s.phone = line(f.get("phone"), 30);
  const e = String(f.get("email") ?? "").trim(); s.email = /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(e) ? e.slice(0, 100) : "";
  s.about = area(f.get("about"), 1500);
  s.why = String(f.get("why") ?? "").split("\n").map((l) => line(l, 90)).filter(Boolean).slice(0, 6);
  const fq = f.getAll("fq[]"), fa = f.getAll("fa[]");
  s.faq = fq.map((qq, i) => ({ q: line(qq, 140), a: area(fa[i], 500) })).filter((x) => x.q && x.a);
  try { const c = await up(f, "cover"); if (c) s.cover = c; } catch { /* cover is optional */ }
  await sql`update gig_providers set page = ${JSON.stringify(s)} where id = ${p.id}`;
}
/** Profile slug for /gigs/by/{slug}/ and /participant/{slug}/ (member_profiles.slug, like WordPress user_nicename). */
export async function slugOf(uid: string) { const [r] = (await sql`select slug from member_profiles where user_id = ${uid}`) as { slug: string }[]; return r?.slug ?? ""; }
export async function uidBySlug(slug: string) { const [r] = (await sql`select user_id from member_profiles where slug = ${slug}`) as { user_id: string }[]; return r?.user_id ?? ""; }
export async function sellerUrl(uid: string) { const s = await slugOf(uid); return s ? `/gigs/by/${encodeURIComponent(s)}/` : LIST; }
export async function profileUrl(uid: string) { const s = await slugOf(uid); return s ? `/participant/${encodeURIComponent(s)}/` : ""; }

export { syncProvider };
