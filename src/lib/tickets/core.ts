import "server-only";
import { randomBytes } from "node:crypto";
import { sql } from "@/lib/db";
import { payReady, stripe, startCheckout } from "@/lib/pay";
import { sendAccountMail, siteOrigin } from "@/lib/mail";
import { slugify } from "@/lib/forum";

/* Public ticketing (WordPress snippet 180 "TC: Tickets core", prefix tctx) on the admin portal's ticket tables.
   Organisers connect their own Stripe account (Connect, full dashboard); buyers pay through Stripe Checkout on that
   account (direct charges) and the Tokunbo service fee is taken as an application fee, so ticket money never sits
   with Tokunbo. Free tickets register instantly. Every order, ticket and check-in is visible in the portal. */

export const ADMIN_EMAIL = "info@tokunbocentral.com";
export const FEE_PCT = 5;          // tctx_opt fee_pct
export const FEE_FIXED = 100;      // per paid ticket, minor units
export const LISTING_FEE = 2500;   // snippet 209: one-time $25 per new organiser event
export const CURRENCIES: Record<string, string> = { usd: "US$", gbp: "£", cad: "CA$", aud: "A$", eur: "€" };
export const COUNTRIES: Record<string, string> = { US: "United States", GB: "United Kingdom", CA: "Canada", AU: "Australia", IE: "Ireland", DE: "Germany", FR: "France", NL: "Netherlands", BE: "Belgium", IT: "Italy", ES: "Spain", SE: "Sweden", NO: "Norway", DK: "Denmark", FI: "Finland", AT: "Austria", CH: "Switzerland", NZ: "New Zealand" };
export const CATS = ["Concert / live music", "Festival", "Party / owambe", "Church / faith", "Business / networking", "Food & drink", "Fashion & beauty", "Arts & culture", "Community / meetup", "Sports & fitness", "Education / workshop", "Fundraiser / charity", "Other"];
export const TZS: Record<string, string> = { "America/New_York": "US Eastern", "America/Chicago": "US Central", "America/Denver": "US Mountain", "America/Phoenix": "Arizona", "America/Los_Angeles": "US Pacific", "America/Toronto": "Canada Eastern (Toronto)", "America/Winnipeg": "Canada Central", "America/Edmonton": "Canada Mountain (Calgary)", "America/Vancouver": "Canada Pacific (Vancouver)", "America/Halifax": "Canada Atlantic", "Europe/London": "UK (London)", "Europe/Dublin": "Ireland", "Europe/Paris": "Central Europe (Paris, Berlin, Rome…)", "Europe/Helsinki": "Eastern Europe", "Australia/Sydney": "Australia Eastern (Sydney, Melbourne)", "Australia/Brisbane": "Queensland", "Australia/Adelaide": "Australia Central", "Australia/Perth": "Australia Western", "Pacific/Auckland": "New Zealand", "Africa/Lagos": "West Africa (Lagos)", "Africa/Accra": "Ghana", "Africa/Johannesburg": "South Africa", "Africa/Nairobi": "East Africa" };

export const DASH = "/organizer-dashboard/";
export const MY = "/my-tickets/";
export const SELL = "/sell-tickets/";

export const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
export const strip = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#0?39;|&rsquo;/g, "’").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ").trim();
export function money(minor: number, cur = "usd") {
  const sym = CURRENCIES[cur] ?? `${cur.toUpperCase()} `;
  return sym + (Number(minor || 0) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
export const fee = (sub: number, paidQty: number) => (sub <= 0 ? 0 : Math.round((sub * FEE_PCT) / 100) + FEE_FIXED * paidQty);
export const q = (base: string, args: Record<string, string | number | undefined> = {}) => {
  const p = new URLSearchParams(Object.entries(args).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)]));
  return p.toString() ? `${base}?${p}` : base;
};

/* ---------- time zones (any IANA zone, unlike the portal's short list) ---------- */
export function validZone(z: string) { try { new Intl.DateTimeFormat("en-US", { timeZone: z }); return /\//.test(z) || z === "UTC"; } catch { return false; } }
function offsetMs(zone: string, at: Date) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(at);
  const v = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return Date.UTC(v("year"), v("month") - 1, v("day"), v("hour"), v("minute"), v("second")) - at.getTime();
}
/** "2026-12-03" + "19:00" in zone → Date (null when invalid). */
export function zoned(date: string, time: string, zone: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date), t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!m || !t || !validZone(zone)) return null;
  const guess = Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +t[1]!, +t[2]!);
  let x = guess - offsetMs(zone, new Date(guess));
  x = guess - offsetMs(zone, new Date(x));
  return new Date(x);
}
export function local(at: string | Date | null, zone: string) {
  if (!at) return { date: "", time: "" };
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: validZone(zone) ? zone : "UTC", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(at));
  const v = (k: string) => parts.find((p) => p.type === k)?.value ?? "00";
  return { date: `${v("year")}-${v("month")}-${v("day")}`, time: `${v("hour")}:${v("minute")}` };
}
const fmt = (at: Date, zone: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: validZone(zone) ? zone : "UTC", ...o }).format(at);

/* ---------- loading an event with its tickets ---------- */
export type TType = { id: number; name: string; desc: string; price: number; qty: number; max: number; end: string | null; kind: string; active: boolean; currency: string; sold: number };
export type TEvent = {
  wp: number; title: string; path: string; status: string; publication: string; lifecycle: string; mode: string; sales: string; starts_at: string | null; ends_at: string | null;
  tz: string; image: string; desc: string; cap: number | null; refund: string; online: boolean; online_url: string; org_id: number | null; org_user: string | null; org_name: string;
  stripe_account: string | null; stripe_state: string; fee_state: string; source: string; host: string; contact: string; cat: string; gallery: string[];
  venue: string; address: string; city: string; region: string; zip: string; country: string; venue_wp: number | null; cur: string; types: TType[]; total_used: number;
};

export async function loadEvent(wp: number): Promise<TEvent | null> {
  const [e] = (await sql`select e.wp_id::int wp, e.title, e.path, e.status, e.starts_at, e.ends_at, coalesce(e.timezone, 'America/Chicago') tz, coalesce(e.image_url, '') image,
      e.description_html "desc", e.meta, e.venue_wp_id::int venue_wp,
      coalesce(a.publication, 'published') publication, coalesce(a.lifecycle, 'scheduled') lifecycle, coalesce(a.ticketing_mode, 'none') mode, coalesce(a.sales_state, 'not_applicable') sales,
      a.capacity cap, coalesce(a.cancellation_policy, '') refund, coalesce(a.online, false) online, coalesce(a.online_url, '') online_url, a.organizer_id::int org_id,
      coalesce(a.listing_fee_state, 'not_required') fee_state, coalesce(a.source, 'wordpress') source,
      o.user_id org_user, coalesce(o.name, '') org_name, o.stripe_account, coalesce(o.stripe_state, 'none') stripe_state,
      coalesce(v.name, '') venue, coalesce(v.address, '') address, coalesce(v.city, '') city, coalesce(v.state, '') region, coalesce(v.zip, '') zip, coalesce(v.country, '') country
    from events e left join event_admin a on a.event_wp_id = e.wp_id left join event_organizers o on o.id = a.organizer_id left join venues v on v.wp_id = e.venue_wp_id
    where e.wp_id = ${wp}`) as (Omit<TEvent, "types" | "total_used" | "host" | "contact" | "cat" | "gallery" | "cur"> & { meta: Record<string, unknown> })[];
  if (!e) return null;
  const types = (await sql`select t.id::int id, t.name, t.description "desc", t.price_minor price, t.quantity qty, t.per_order_limit max, t.sales_closes_at "end", t.kind, t.active, t.currency,
      coalesce((select sum(i.qty) from ticket_order_items i join ticket_orders o on o.id = i.order_id where i.ticket_type_id = t.id
        and (o.state = 'confirmed' or (o.state = 'reserved' and o.reserved_until > now()))), 0)::int sold
    from ticket_types t where t.event_wp_id = ${wp} and t.kind <> 'complimentary' order by t.sort, t.id`) as TType[];
  const m = e.meta ?? {};
  const { meta: _m, ...rest } = e;
  void _m;
  return {
    ...rest, types, total_used: types.reduce((a, t) => a + t.sold, 0), cur: types[0]?.currency ?? String(m.tix_cur ?? "usd"),
    host: String(m.tix_host ?? ""), contact: String(m.tix_contact ?? ""), cat: String(m.tix_cat ?? ""), gallery: Array.isArray(m.tix_gallery) ? (m.tix_gallery as string[]) : [],
  };
}
export const ticketed = (e: TEvent | null) => Boolean(e && ["native", "rsvp"].includes(e.mode) && e.types.length);
export const cancelled = (e: TEvent) => e.lifecycle === "cancelled";
export const ended = (e: TEvent) => { const t = e.ends_at ?? e.starts_at; return Boolean(t && new Date(t).getTime() < Date.now()); };
export const live = (e: TEvent) => e.publication === "published" && e.status === "publish";
export function left(e: TEvent, t: TType) {
  let l = Math.max(0, t.qty - t.sold);
  if (e.cap) l = Math.min(l, Math.max(0, e.cap - e.total_used));
  return l;
}
export function onSale(e: TEvent, t: TType) {
  if (cancelled(e) || !live(e) || !t.active || ["paused", "closed"].includes(e.sales)) return false;
  const end = t.end ? new Date(t.end).getTime() : e.starts_at ? new Date(e.starts_at).getTime() : Infinity;
  return Date.now() < end;
}
export function info(e: TEvent) {
  const s = e.starts_at ? new Date(e.starts_at) : null, en = e.ends_at ? new Date(e.ends_at) : null;
  const z = e.tz;
  const short = e.city ? [e.city, e.region || e.country].filter(Boolean).join(", ") : e.online ? "Online" : "";
  return {
    title: strip(e.title), url: e.path, img: e.image,
    date: s ? fmt(s, z, { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : "",
    mon: s ? fmt(s, z, { month: "short" }) : "", day: s ? fmt(s, z, { day: "numeric" }) : "", dow: s ? fmt(s, z, { weekday: "short" }) : "",
    time: s ? fmt(s, z, { hour: "numeric", minute: "2-digit" }) + (en ? ` – ${fmt(en, z, { hour: "numeric", minute: "2-digit" })}` : "") : "",
    tz: s ? (fmt(s, z, { timeZoneName: "short" }).split(" ").pop() ?? "") : "",
    venue: e.venue, addr: [e.address, e.city, [e.region, e.zip].filter(Boolean).join(" ")].filter(Boolean).join(", "), short, online: e.online && !e.venue_wp,
    host: e.host || e.org_name, contact: e.contact, s: s?.getTime() ?? 0, e: en?.getTime() ?? (s ? s.getTime() + 3 * 3600_000 : 0),
  };
}
export function when(e: TEvent) { const i = info(e); return i.date + (i.time ? ` · ${i.time.split(" – ")[0]}` : ""); }
export function where(e: TEvent) { const w = [e.venue, e.city].filter(Boolean).join(", "); return w || (e.online ? "Online event" : ""); }

/* ---------- organisers and Stripe Connect ---------- */
export type Org = { id: number; name: string; user_id: string; stripe_account: string | null; stripe_state: string; stripe_country: string; stripe_checked_at: string | null; restricted: boolean; notify_sales: boolean };
export async function orgOf(uid: string): Promise<Org | null> {
  const [o] = (await sql`select id::int, name, user_id, stripe_account, stripe_state, stripe_country, stripe_checked_at, restricted, notify_sales from event_organizers
    where user_id = ${uid} and source = 'organiser' order by id limit 1`) as Org[];
  return o ?? null;
}
export async function ensureOrg(uid: string, name: string, email: string): Promise<Org> {
  const have = await orgOf(uid);
  if (have) return have;
  let nm = name.trim() || "Organiser";
  if (((await sql`select 1 from event_organizers where lower(name) = lower(${nm})`) as unknown[]).length) nm = `${nm} (${uid.slice(0, 6)})`;
  await sql`insert into event_organizers (name, user_id, public_email, source, ticketing_eligible) values (${nm}, ${uid}, ${email}, 'organiser', true) on conflict do nothing`;
  return (await orgOf(uid))!;
}
/** none · started · review · ready (tctx_org_state). Refreshes from Stripe at most every 10 minutes unless asked. */
export async function orgState(o: Org | null, refresh = false): Promise<string> {
  if (!o?.stripe_account) return "none";
  const stale = !o.stripe_checked_at || Date.now() - new Date(o.stripe_checked_at).getTime() > 600_000;
  if (payReady() && (refresh || (o.stripe_state !== "ready" && stale))) {
    try {
      const r = await stripe<{ charges_enabled?: boolean; payouts_enabled?: boolean; details_submitted?: boolean }>("GET", `accounts/${encodeURIComponent(o.stripe_account)}`);
      const s = r.charges_enabled && r.payouts_enabled ? "ready" : r.details_submitted ? "review" : "started";
      await sql`update event_organizers set stripe_state = ${s}, stripe_checked_at = now(), payment_onboarding = ${s === "ready" ? "complete" : "pending"} where id = ${o.id}`;
      return s;
    } catch { /* keep the stored state */ }
  }
  return o.stripe_state === "none" ? "started" : o.stripe_state;
}
export async function connectUrl(o: Org, email: string, country: string): Promise<string> {
  if (!payReady()) throw new Error("Card payments are being switched on for the new site. Please try again soon, or make your tickets free for now.");
  let acct = o.stripe_account;
  if (!acct) {
    const r = await stripe<{ id: string }>("POST", "accounts", {
      "controller[stripe_dashboard][type]": "full", "controller[fees][payer]": "account", "controller[losses][payments]": "stripe", "controller[requirement_collection]": "stripe",
      country, email, "capabilities[card_payments][requested]": "true", "capabilities[transfers][requested]": "true",
      "business_profile[product_description]": "Event tickets sold through Tokunbo Central", "business_profile[url]": "https://tokunbocentral.com/",
      "metadata[user_id]": o.user_id, "metadata[site]": "tokunbocentral.com",
    });
    acct = r.id;
    await sql`update event_organizers set stripe_account = ${acct}, stripe_country = ${country}, stripe_state = 'started', payment_onboarding = 'pending' where id = ${o.id}`;
  }
  const dash = siteOrigin() + DASH;
  const l = await stripe<{ url: string }>("POST", "account_links", { account: acct, type: "account_onboarding", refresh_url: `${dash}?stripe=refresh`, return_url: `${dash}?stripe=return` });
  return l.url;
}

/** Can this member manage the event? The organiser, their team (event managers) or staff. */
export async function canManage(uid: string, wp: number, staff = false) {
  if (staff) return true;
  const r = (await sql`select 1 from event_admin a join event_organizers o on o.id = a.organizer_id where a.event_wp_id = ${wp}
      and (o.user_id = ${uid} or exists (select 1 from event_organizer_team t where t.organizer_id = o.id and t.user_id = ${uid} and t.role in ('event_manager','ticket_support','checkin_staff')))`) as unknown[];
  return r.length > 0;
}
export async function myEvents(uid: string) {
  return (await sql`select e.wp_id::int wp from events e join event_admin a on a.event_wp_id = e.wp_id join event_organizers o on o.id = a.organizer_id
    where (o.user_id = ${uid} or exists (select 1 from event_organizer_team t where t.organizer_id = o.id and t.user_id = ${uid})) and a.ticketing_mode in ('native','rsvp')
      and a.publication <> 'archived' order by e.starts_at desc nulls last limit 100`) as { wp: number }[];
}
/** The first approved event unlocks auto-publishing for an organiser (tc_org_approved). */
export async function orgApproved(orgId: number) {
  const r = (await sql`select 1 from event_organizers o where o.id = ${orgId} and (o.verification = 'verified' or exists (select 1 from event_admin a where a.organizer_id = o.id and a.publication = 'published'))`) as unknown[];
  return r.length > 0;
}

/* ---------- saving an organiser's event ---------- */
export class Bad extends Error { constructor(msg: string, public fields: string[] = []) { super(msg); } }
export type EventInput = Record<string, string> & { tt?: Record<string, string>[] };

export async function saveEvent(uid: string, uname: string, uemail: string, staff: boolean, inp: EventInput, photo: string, gallery: string[]): Promise<{ wp: number; state: string; feeDue: boolean }> {
  const wp = Number(inp.eid) || 0;
  const cur = wp ? await loadEvent(wp) : null;
  if (wp && (!cur || !(await canManage(uid, wp, staff)))) throw new Bad("You can only edit your own events.");
  const t = (k: string, max = 200) => String(inp[k] ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);
  const title = t("title", 140), descRaw = String(inp.desc ?? "").replace(/\r\n?/g, "\n").trim().slice(0, 20000);
  const sd = t("sdate", 10), st = t("stime", 5), ed = t("edate", 10) || sd, et = t("etime", 5);
  let tz = t("tz", 60); if (!validZone(tz)) tz = "America/Chicago";
  const online = inp.online === "1";
  const miss: string[] = [];
  for (const [k, v] of Object.entries({ title, sdate: sd, stime: st, etime: et })) if (!v) miss.push(k);
  if (!online) for (const k of ["venue", "city", "country"]) if (!t(k)) miss.push(k);
  if (descRaw.length < 40) miss.push("desc");
  if (miss.length) throw new Bad("Please complete the highlighted fields.", miss);
  const s = zoned(sd, st, tz), e = zoned(ed, et, tz);
  if (!s || !e) throw new Bad("Please check the dates and times.", ["sdate", "edate"]);
  if (e <= s) throw new Bad("The event must end after it starts.", ["edate", "etime"]);
  if (!wp && s.getTime() < Date.now()) throw new Bad("The start date is in the past.", ["sdate"]);
  const curr = CURRENCIES[inp.cur ?? ""] ? String(inp.cur) : "usd";
  const rows = (inp.tt ?? []).filter((r) => String(r.name ?? "").trim());
  const types: { id: number | null; name: string; desc: string; price: number; qty: number; max: number; end: Date | null }[] = [];
  let paid = false;
  for (const r of rows) {
    const price = Math.round(Number(String(r.price ?? "").replace(/[^0-9.]/g, "") || 0) * 100);
    if (price > 0 && price < 100) throw new Bad("Paid tickets must cost at least 1.00.", ["tt"]);
    const id = Number(r.id) && cur?.types.some((x) => x.id === Number(r.id)) ? Number(r.id) : null;
    const sold = id ? cur!.types.find((x) => x.id === id)!.sold : 0;
    let end: Date | null = null;
    if (r.end) { const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(String(r.end)); end = m ? zoned(m[1]!, m[2]!, tz) : null; }
    types.push({ id, name: String(r.name).trim().slice(0, 60), desc: String(r.desc ?? "").trim().slice(0, 160), price, qty: Math.max(1, sold, Math.min(100000, Number(r.qty) || 0)), max: Math.max(1, Math.min(50, Number(r.max) || 10)), end });
    if (price > 0) paid = true;
  }
  if (!types.length) throw new Bad("Add at least one ticket type (it can be free).", ["tt"]);
  if (cur && cur.total_used > 0 && cur.cur !== curr) throw new Bad("The currency can't be changed after tickets are sold.", ["cur"]);
  const org = await ensureOrg(uid, t("host", 100) || uname, uemail);
  if (org.restricted) throw new Bad("Your organiser account is restricted. Please contact info@tokunbocentral.com.");
  if (paid) {
    const state = await orgState(org);
    if (state !== "ready" && state !== "review") throw new Bad("Connect your Stripe account before selling paid tickets, or make all tickets free for now.", ["tt"]);
  }

  const desc = descRaw.split(/\n{2,}/).map((p) => `<p>${esc(p.trim()).replace(/\n/g, "<br>")}</p>`).filter((p) => p !== "<p></p>").join("\n");
  const host = t("host", 100) || uname;
  const meta = { tix_on: true, tix_host: host, tix_contact: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(t("contact")) ? t("contact") : "", tix_cat: CATS.includes(t("cat", 60)) ? t("cat", 60) : "", tix_cur: curr, tix_org_user: uid,
    ...(gallery.length ? { tix_gallery: [...(cur?.gallery ?? []), ...gallery].slice(-8) } : {}) };
  const onlineUrl = online ? (() => { try { const u = new URL(t("online_url", 500)); return ["http:", "https:"].includes(u.protocol) ? u.toString() : ""; } catch { return ""; } })() : "";
  const cap = Math.max(0, Number(inp.cap) || 0) || null;
  const refund = String(inp.refund ?? "").trim().slice(0, 600);
  const startLocal = new Intl.DateTimeFormat("en-US", { timeZone: tz, dateStyle: "medium", timeStyle: "short" }).format(s);

  // Venue: organisers own the venue row they created; edits update it.
  let venueWp: number | null = online ? null : cur?.venue_wp ?? null;
  if (!online) {
    const own = cur && venueWp && ((await sql`select 1 from venues where wp_id = ${venueWp} and meta->>'tix_org' = ${String(org.id)}`) as unknown[]).length;
    if (own) {
      await sql`update venues set name = ${t("venue", 120)}, address = ${t("address", 160)}, city = ${t("city", 80)}, state = ${t("region", 60)}, zip = ${t("zip", 20)}, country = ${t("country", 60)}, lat = null, lon = null where wp_id = ${venueWp}`;
    } else {
      const [v] = (await sql`select nextval('new_event_wp_id')::int id`) as { id: number }[];
      venueWp = v!.id;
      await sql`insert into venues (wp_id, name, slug, address, city, state, zip, country, meta) values (${venueWp}, ${t("venue", 120)}, ${slugify(t("venue", 120))}, ${t("address", 160)}, ${t("city", 80)},
        ${t("region", 60)}, ${t("zip", 20)}, ${t("country", 60)}, ${JSON.stringify({ tix_org: String(org.id) })})`;
    }
  }

  const wantDraft = inp.draft === "1";
  const approved = staff || (await orgApproved(org.id));
  let id = wp;
  let feeDue = false;
  if (!cur) {
    const [seq] = (await sql`select nextval('new_event_wp_id')::int id`) as { id: number }[];
    id = seq!.id;
    let slug = slugify(title);
    if (((await sql`select 1 from events where path = ${`/events/${slug}/`}`) as unknown[]).length) slug = `${slug}-${String(id).slice(-4)}`;
    // New organiser events owe the one-time listing fee before they're submitted (snippet 209). Staff are exempt.
    const feeState = staff ? "not_required" : "unpaid";
    feeDue = !staff && payReady() && !wantDraft;
    const pub = wantDraft || feeDue ? "draft" : approved ? "published" : "in_review";
    await sql`insert into events (wp_id, slug, path, status, title, description_html, starts_at, ends_at, start_local, timezone, venue_wp_id, image_url, published_at, modified_at, meta)
      values (${id}, ${slug}, ${`/events/${slug}/`}, ${pub === "published" ? "publish" : "draft"}, ${title}, ${desc}, ${s.toISOString()}, ${e.toISOString()}, ${startLocal}, ${tz}, ${venueWp},
        ${photo || null}, ${pub === "published" ? new Date().toISOString() : null}, now(), ${JSON.stringify({ ...meta, tix_want: approved ? "published" : "in_review", tix_created: Date.now() })})`;
    await sql`insert into event_admin (event_wp_id, publication, ticketing_mode, sales_state, capacity, category, online, online_url, cancellation_policy, organizer_id, source,
        listing_fee_state, image_rights, original_starts_at, original_ends_at, updated_by)
      values (${id}, ${pub}, ${paid ? "native" : "rsvp"}, 'on_sale', ${cap}, ${meta.tix_cat}, ${online}, ${onlineUrl}, ${refund}, ${org.id}, 'submission', ${feeState}, 'organizer',
        ${s.toISOString()}, ${e.toISOString()}, ${uid})`;
    if (pub === "in_review") await notifyReview(id, title, uname, uemail, when2(s, tz));
  } else {
    const keepPub = cur.publication;
    let pub = keepPub;
    if (keepPub === "draft" && !wantDraft) {
      feeDue = cur.fee_state === "unpaid" && payReady();
      pub = feeDue ? "draft" : approved ? "published" : "in_review";
    }
    await sql`update events set title = ${title}, description_html = ${desc}, starts_at = ${s.toISOString()}, ends_at = ${e.toISOString()}, start_local = ${startLocal}, timezone = ${tz},
        venue_wp_id = ${venueWp}, image_url = coalesce(${photo || null}, image_url), status = ${pub === "published" ? "publish" : "draft"},
        published_at = case when ${pub === "published"} then coalesce(published_at, now()) else published_at end, modified_at = now(), meta = meta || ${JSON.stringify(meta)}::jsonb where wp_id = ${id}`;
    await sql`update event_admin set publication = ${pub}, ticketing_mode = case when ${paid} then 'native' when ticketing_mode = 'native' and exists (select 1 from ticket_orders where event_wp_id = ${id} and kind = 'paid') then 'native' else 'rsvp' end,
        capacity = ${cap}, category = ${meta.tix_cat}, online = ${online}, online_url = ${onlineUrl},
        policy_version = policy_version + case when cancellation_policy <> ${refund} then 1 else 0 end, cancellation_policy = ${refund}, version = version + 1, updated_by = ${uid}, updated_at = now()
      where event_wp_id = ${id}`;
    if (pub === "in_review" && keepPub !== "in_review") await notifyReview(id, title, uname, uemail, when2(s, tz));
  }
  // Ticket types: update the ones kept, add new ones, deactivate removed ones that sold nothing (sold ones stay, inactive).
  const keep: number[] = [];
  for (const [i, ty] of types.entries()) {
    const kind = ty.price > 0 ? "paid" : "free";
    if (ty.id) {
      keep.push(ty.id);
      await sql`update ticket_types set name = ${ty.name}, description = ${ty.desc}, kind = ${kind}, price_minor = ${ty.price}, currency = ${curr}, quantity = ${ty.qty}, per_order_limit = ${ty.max},
          sales_closes_at = ${ty.end ? ty.end.toISOString() : null}, active = true, sort = ${i}, version = version + 1 where id = ${ty.id} and event_wp_id = ${id}`;
    } else {
      const [n] = (await sql`insert into ticket_types (event_wp_id, name, description, kind, price_minor, currency, quantity, per_order_limit, sales_closes_at, sort)
        values (${id}, ${ty.name}, ${ty.desc}, ${kind}, ${ty.price}, ${curr}, ${ty.qty}, ${ty.max}, ${ty.end ? ty.end.toISOString() : null}, ${i}) returning id::int`) as { id: number }[];
      keep.push(n!.id);
    }
  }
  await sql`update ticket_types set active = false where event_wp_id = ${id} and kind <> 'complimentary' and not (id = any(${keep}::bigint[]))`;
  const [row] = (await sql`select publication from event_admin where event_wp_id = ${id}`) as { publication: string }[];
  return { wp: id, state: row!.publication, feeDue };
}
const when2 = (s: Date, tz: string) => new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).format(s);
async function notifyReview(wp: number, title: string, name: string, email: string, whenS: string) {
  await sendAccountMail(ADMIN_EMAIL, `New event waiting for approval: ${title}`, `A new organiser submitted an event with tickets.\n\nEvent: ${title}\nWhen: ${whenS}\nOrganiser: ${name} (${email})\n\nReview and publish it in the admin portal: ${siteOrigin()}/manage/events/?open=${wp}\nOnce it's published, this organiser's future events go live automatically.`).catch(() => false);
}

/** Starts the $25 listing-fee checkout for an organiser event (snippet 209). */
export async function listingFeeCheckout(wp: number, title: string, email: string, uid: string) {
  return startCheckout({ type: "event_fee", ref: wp, amountMinor: LISTING_FEE, name: `Event listing (one-time): ${strip(title)}`, email, userId: uid, cancelPath: q(DASH, { e: wp, fee: "cancel" }), service: "events" });
}

/* ---------- buying ---------- */
export const shortCode = (credential: string) => `${credential.slice(0, 4)}-${credential.slice(4, 8)}`.toUpperCase();

export async function placeOrder(u: { id: string; name: string; email: string }, wp: number, qty: Record<string, number>, names: string[]): Promise<{ url: string } | { msg: string; login?: boolean }> {
  const e = await loadEvent(wp);
  if (!e || !ticketed(e) || !live(e) || cancelled(e)) return { msg: "Tickets for this event are not available." };
  const items: { type: number; qty: number }[] = [];
  let sub = 0, paidQ = 0, totalQ = 0;
  for (const ty of e.types) {
    const n = Math.max(0, Math.floor(Number(qty[String(ty.id)]) || 0));
    if (!n) continue;
    if (!onSale(e, ty)) return { msg: `${ty.name} is no longer on sale.` };
    if (n > ty.max) return { msg: `You can buy up to ${ty.max} ${ty.name} tickets per order.` };
    if (n > left(e, ty)) return { msg: `Only ${left(e, ty)} ${ty.name} tickets left.` };
    items.push({ type: ty.id, qty: n });
    sub += n * ty.price; if (ty.price > 0) paidQ += n; totalQ += n;
  }
  if (!items.length) return { msg: "Choose at least one ticket." };
  let acct: string | null = null;
  if (sub > 0) {
    if (!payReady()) return { msg: "Card payments for tickets are being switched on. Please try again soon." };
    const org = e.org_user ? await orgOf(e.org_user) : null;
    const state = org ? await orgState(org) : "none";
    if (e.source === "submission" || org) {
      if (!org?.stripe_account || state !== "ready") return { msg: "The organiser is still finishing their payment setup. Please try again soon." };
      acct = org.stripe_account;
    }
  }
  const f = fee(sub, paidQ);
  const idem = `web:${u.id}:${randomBytes(9).toString("hex")}`;
  let oid: number;
  try {
    const [r] = (await sql`select tickets_reserve_multi(${wp}, ${JSON.stringify(items)}::jsonb, ${idem}, ${u.id}, ${u.name}, ${u.email}, 31)::int id`) as { id: number }[];
    oid = r!.id;
  } catch (x) {
    return { msg: (x as Error).message.replace(/^.*?ERROR:\s*/, "") || "Could not start your order. Please try again." };
  }
  const holders = names.slice(0, totalQ).map((n) => String(n ?? "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 80));
  await sql`update ticket_orders set buyer_fee_minor = ${f}, platform_fee_minor = ${f}, total_minor = subtotal_minor + ${f}, stripe_account = ${acct}, holder_names = ${JSON.stringify(holders)},
      fee_snapshot = ${JSON.stringify({ pct: FEE_PCT, fixed: FEE_FIXED, paid_qty: paidQ })} where id = ${oid}`;
  const [o] = (await sql`select access_key from ticket_orders where id = ${oid}`) as { access_key: string }[];
  if (sub === 0) {
    await fulfil(oid, null);
    return { url: q(MY, { o: oid, k: o!.access_key, new: 1 }) };
  }
  const origin = siteOrigin();
  const back = origin + e.path;
  const b: Record<string, string | number> = {
    mode: "payment", success_url: `${origin}/api/tickets/return/?o=${oid}&session_id={CHECKOUT_SESSION_ID}`, cancel_url: `${back}?tix=cancel&o=${oid}#tickets`,
    client_reference_id: `tix-${oid}`, customer_email: u.email, expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
    "metadata[tc_type]": "tix", "metadata[tc_id]": oid, "metadata[user_id]": u.id, "metadata[event_id]": wp, "metadata[site]": "tokunbocentral.com",
    "payment_intent_data[description]": `Tickets: ${strip(e.title)}`, "payment_intent_data[metadata][tc_order]": oid,
  };
  if (acct) b["payment_intent_data[application_fee_amount]"] = f;
  let i = 0;
  const lines = (await sql`select i.qty, i.unit_minor, t.name from ticket_order_items i join ticket_types t on t.id = i.ticket_type_id where i.order_id = ${oid}`) as { qty: number; unit_minor: number; name: string }[];
  for (const it of lines) {
    if (!it.unit_minor) continue;
    b[`line_items[${i}][quantity]`] = it.qty; b[`line_items[${i}][price_data][currency]`] = e.cur; b[`line_items[${i}][price_data][unit_amount]`] = it.unit_minor;
    b[`line_items[${i}][price_data][product_data][name]`] = `${strip(e.title)} — ${it.name}`; i++;
  }
  if (f) { b[`line_items[${i}][quantity]`] = 1; b[`line_items[${i}][price_data][currency]`] = e.cur; b[`line_items[${i}][price_data][unit_amount]`] = f; b[`line_items[${i}][price_data][product_data][name]`] = "Service fee"; }
  try {
    const s = await stripe<{ id: string; url: string }>("POST", "checkout/sessions", b, acct ?? undefined);
    await sql`update ticket_orders set checkout_session = ${s.id}, provider = 'stripe' where id = ${oid}`;
    await sql`insert into payments (product_type, order_ref, amount_minor, currency, mode, provider, provider_ref, user_id, fulfillment)
      values ('ticket', ${String(oid)}, ${sub + f}, ${e.cur}, 'payment', 'stripe', ${s.id}, ${u.id}, 'unfulfilled')`;
    return { url: s.url };
  } catch (x) {
    await sql`update ticket_orders set state = 'cancelled', payment_state = 'failed' where id = ${oid}`;
    return { msg: `Payment could not start: ${(x as Error).message}` };
  }
}

type Sess = { id: string; payment_status: string; status?: string; payment_intent?: string | null; metadata?: Record<string, string> };
/** Checks an order's Checkout Session on its account and fulfils it once paid. Returns the order's state. */
export async function checkOrder(oid: number): Promise<string> {
  const [o] = (await sql`select id, state, checkout_session, stripe_account from ticket_orders where id = ${oid}`) as { id: number; state: string; checkout_session: string | null; stripe_account: string | null }[];
  if (!o) return "unknown";
  if (o.state !== "reserved" || !o.checkout_session || !payReady()) return o.state;
  let s: Sess;
  try { s = await stripe<Sess>("GET", `checkout/sessions/${encodeURIComponent(o.checkout_session)}`, undefined, o.stripe_account ?? undefined); } catch { return o.state; }
  if (s.payment_status === "paid") { await fulfil(oid, s); return "confirmed"; }
  if (s.status === "expired") { await sql`update ticket_orders set state = 'expired', payment_state = 'failed' where id = ${oid} and state = 'reserved'`; return "expired"; }
  return o.state;
}

/** Issues the tickets (once), names them, records the payment and sends the emails (tctx_fulfil). */
export async function fulfil(oid: number, s: Sess | null) {
  let issued = 0;
  try {
    const [r] = (await sql`select tickets_confirm(${oid}, ${s ? "stripe" : "free"}, ${s?.id ?? null}) n`) as { n: number }[];
    issued = r!.n;
  } catch (x) {
    // A late payment after the reservation lapsed: confirm anyway (the buyer paid) and tell the team to check capacity.
    if (s && /expired/i.test((x as Error).message)) {
      await sql`update ticket_orders set reserved_until = now() + interval '5 minutes' where id = ${oid} and state = 'reserved'`;
      const [r] = (await sql`select tickets_confirm(${oid}, 'stripe', ${s.id}) n`) as { n: number }[];
      issued = r!.n;
      await sendAccountMail(ADMIN_EMAIL, `Ticket order #${oid} paid after its hold expired`, `Order #${oid} was paid after its 30-minute hold ran out, so its tickets were issued anyway. Please check the event isn't over capacity.`).catch(() => false);
    } else throw x;
  }
  if (!issued) return;
  if (s) {
    await sql`update ticket_orders set payment_intent = ${s.payment_intent ?? null} where id = ${oid}`;
    await sql`update payments set paid_at = coalesce(paid_at, now()), settlement_ref = ${s.payment_intent ?? ""}, fulfillment = 'fulfilled' where provider = 'stripe' and provider_ref = ${s.id}`;
  }
  const [o] = (await sql`select o.event_wp_id::int wp, o.holder_names, o.buyer_name, o.buyer_email, o.kind, o.subtotal_minor, o.buyer_fee_minor, o.total_minor, o.currency, o.access_key
    from ticket_orders o where o.id = ${oid}`) as { wp: number; holder_names: string[]; buyer_name: string; buyer_email: string; kind: string; subtotal_minor: number; buyer_fee_minor: number; total_minor: number; currency: string; access_key: string }[];
  const tix = (await sql`select id from tickets where order_id = ${oid} order by ticket_type_id, seq`) as { id: number }[];
  for (const [i, t] of tix.entries()) { const n = o!.holder_names?.[i]; if (n) await sql`update tickets set holder_name = ${n} where id = ${t.id}`; }
  const e = (await loadEvent(o!.wp))!;
  const { ticketEmail } = await import("@/lib/tickets/mail");
  const free = o!.subtotal_minor === 0;
  const sent = await ticketEmail(oid).catch(() => false);
  await sql`update ticket_orders set delivery_state = ${sent ? "sent" : "not_sent"} where id = ${oid}`;
  if (e.org_user) {
    const org = await orgOf(e.org_user);
    const [ou] = (await sql`select email from "user" where id = ${e.org_user}`) as { email: string }[];
    if (org?.notify_sales !== false && ou) {
      const lines = (await sql`select i.qty, t.name, i.unit_minor from ticket_order_items i join ticket_types t on t.id = i.ticket_type_id where i.order_id = ${oid}`) as { qty: number; name: string; unit_minor: number }[];
      await sendAccountMail(ou.email, `${free ? "New registration: " : "New ticket order: "}${strip(e.title)}`,
        `${o!.buyer_name || "Someone"} just ${free ? "registered for" : "bought tickets to"} ${strip(e.title)}:\n\n${lines.map((l) => `${l.qty} × ${l.name}${l.unit_minor ? ` (${money(l.unit_minor, o!.currency)})` : " (free)"}`).join("\n")}\n\nSee all sales and attendees: ${siteOrigin()}${q(DASH, { e: o!.wp })}`).catch(() => false);
    }
  }
}
export const orderUrl = (oid: number, key: string) => siteOrigin() + q(MY, { o: oid, k: key });

/* ---------- refunds and cancellations ---------- */
export async function refundOrder(oid: number, includeFee: boolean, by: string | null): Promise<string | null> {
  const [o] = (await sql`select o.*, o.event_wp_id::int wp from ticket_orders o where o.id = ${oid}`) as { id: number; wp: number; state: string; kind: string; payment_state: string; subtotal_minor: number; total_minor: number; currency: string; payment_intent: string | null; stripe_account: string | null; buyer_email: string; buyer_name: string; access_key: string }[];
  if (!o || o.state !== "confirmed") return "This order cannot be refunded.";
  const e = await loadEvent(o.wp);
  if (o.kind !== "paid" || o.subtotal_minor === 0) {
    await sql`update ticket_orders set state = 'cancelled' where id = ${oid}`;
    await sql`update tickets set status = 'cancelled' where order_id = ${oid} and status = 'valid'`;
    return null;
  }
  if (o.payment_state !== "paid") return "This order cannot be refunded.";
  if (!payReady() || !o.payment_intent) return "Refunds can't be made automatically for this order. Please contact info@tokunbocentral.com.";
  const amt = includeFee ? o.total_minor : o.subtotal_minor;
  const body: Record<string, string | number> = { payment_intent: o.payment_intent, amount: amt, "metadata[tc_order]": oid };
  if (includeFee && o.stripe_account) body.refund_application_fee = "true";
  let r: { id: string };
  try { r = await stripe<{ id: string }>("POST", "refunds", body, o.stripe_account ?? undefined); } catch (x) { return (x as Error).message; }
  await sql`insert into event_refunds (order_id, amount_minor, currency, reason, status, provider_ref, requested_by, decided_by, decided_at)
    values (${oid}, ${amt}, ${o.currency}, ${includeFee ? "Event cancelled by the organiser" : "Refunded by the organiser"}, 'recorded', ${r.id}, ${by}, ${by}, now())`;
  await sql`update ticket_orders set payment_state = 'refunded', refund_state = 'recorded', refund_ref = ${r.id} where id = ${oid}`;
  await sql`update tickets set status = 'refunded' where order_id = ${oid} and status = 'valid'`;
  const title = e ? strip(e.title) : "your event";
  await sendAccountMail(o.buyer_email, `Refund for ${title}`, `Hi ${o.buyer_name},\n\nYour order #${oid} for ${title} has been refunded: ${money(amt, o.currency)}.\nRefunds usually reach your card within 5 to 10 business days.`).catch(() => false);
  return null;
}
export async function cancelEvent(wp: number, by: string): Promise<number> {
  const e = (await loadEvent(wp))!;
  await sql`update event_admin set lifecycle = 'cancelled', sales_state = 'closed', status_reason = 'Cancelled by the organiser', version = version + 1, updated_by = ${by}, updated_at = now() where event_wp_id = ${wp}`;
  await sql`insert into event_changes (event_wp_id, kind, from_value, to_value, reason, created_by) values (${wp}, 'cancel', ${JSON.stringify({ lifecycle: e.lifecycle })}, '{"lifecycle":"cancelled"}', 'Cancelled by the organiser', ${by})`;
  let fails = 0;
  const orders = (await sql`select id::int, kind, subtotal_minor, buyer_email, buyer_name from ticket_orders where event_wp_id = ${wp} and state = 'confirmed' and payment_state in ('paid','not_required')`) as { id: number; kind: string; subtotal_minor: number; buyer_email: string; buyer_name: string }[];
  for (const o of orders) {
    const err = await refundOrder(o.id, true, by);
    if (err) { fails++; continue; }
    if (o.subtotal_minor === 0) await sendAccountMail(o.buyer_email, `Event cancelled: ${strip(e.title)}`, `Hi ${o.buyer_name},\n\nThe organiser has cancelled ${strip(e.title)}. Your registration has been cancelled. We're sorry for the change of plans.`).catch(() => false);
  }
  await sendAccountMail(ADMIN_EMAIL, `Event cancelled by organiser: ${strip(e.title)}`, `Paid orders were refunded in full.${fails ? ` ${fails} order(s) could not be refunded automatically and need attention.` : ""}\n\n${siteOrigin()}/manage/events/?open=${wp}`).catch(() => false);
  return fails;
}

/* ---------- check-in (tctx_checkin) ---------- */
export async function checkin(wp: number, raw: string, by: string, method: string, undo: boolean) {
  let code = raw.toUpperCase().replace(/[^A-Z0-9-]/g, "").replace(/^TC-?/, "");
  if (/^[0-9A-F]{8}$/.test(code)) code = `${code.slice(0, 4)}-${code.slice(4)}`;
  const [t] = (await sql`select k.id::int id, k.credential, k.holder_name holder, k.checked_in_at, tt.name type_name, o.buyer_email, k.ticket_type_id::int type_id
    from tickets k join ticket_types tt on tt.id = k.ticket_type_id join ticket_orders o on o.id = k.order_id
    where k.event_wp_id = ${wp} and upper(left(k.credential, 4) || '-' || substr(k.credential, 5, 4)) = ${code} limit 1`) as { id: number; credential: string; holder: string; checked_in_at: string | null; type_name: string; buyer_email: string; type_id: number }[];
  if (!t) return { ok: false, msg: `No valid ticket with code ${code} for this event.` };
  if (undo) {
    await sql`update tickets set checked_in_at = null, checked_in_by = null, checkin_method = '' where id = ${t.id}`;
    await sql`insert into ticket_checkins (ticket_id, event_wp_id, code_hint, result, reason, created_by) values (${t.id}, ${wp}, ${code.slice(-4)}, 'reversed', 'Undone at the door', ${by})`;
    return { ok: true, state: "undone", holder: t.holder, type: t.type_name };
  }
  const [r] = (await sql`select * from tickets_checkin(${t.credential}, ${wp}, ${by})`) as { result: string; at: string | null }[];
  const types = (await sql`select id::int from ticket_types where event_wp_id = ${wp} order by sort, id`) as { id: number }[];
  const cls = ["g", "y", "r", "p", "b"][Math.max(0, types.findIndex((x) => x.id === t.type_id)) % 5];
  if (r!.result === "ok") {
    await sql`update tickets set checkin_method = ${method === "qr" ? "qr" : "manual"} where id = ${t.id}`;
    return { ok: true, state: "ok", holder: t.holder, type: t.type_name, code, email: t.buyer_email, time: timeIn(r!.at), cls };
  }
  if (r!.result === "already") return { ok: true, state: "already", holder: t.holder, type: t.type_name, at: timeIn(r!.at) };
  const why: Record<string, string> = { refunded: "This ticket was refunded.", cancelled: "This ticket was cancelled.", wrong_event: "This ticket is for a different event.", not_yet_valid: "This ticket isn't valid yet.", expired: "This ticket has expired." };
  return { ok: false, msg: why[r!.result] ?? `No valid ticket with code ${code} for this event.` };
}
const timeIn = (at: string | null) => (at ? new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" }).format(new Date(at)) : "");

/* ---------- stats (tctx_stats) ---------- */
export async function stats(wp: number) {
  const [s] = (await sql`select
      count(*) filter (where state = 'confirmed' and payment_state in ('paid','not_required'))::int orders,
      coalesce(sum(subtotal_minor) filter (where state = 'confirmed' and payment_state = 'paid'), 0)::int gross,
      coalesce(sum(buyer_fee_minor) filter (where state = 'confirmed' and payment_state = 'paid'), 0)::int fees,
      count(*) filter (where payment_state = 'refunded')::int refunded
    from ticket_orders where event_wp_id = ${wp}`) as { orders: number; gross: number; fees: number; refunded: number }[];
  const [k] = (await sql`select count(*) filter (where status = 'valid')::int tickets, count(*) filter (where status = 'valid' and checked_in_at is not null)::int "in" from tickets where event_wp_id = ${wp}`) as { tickets: number; in: number }[];
  return { ...s!, ...k!, paid_out: s!.gross, pending_out: 0 };
}

/* ---------- hourly upkeep: expire holds, catch missed returns, 24-hour reminders (tctx_daily) ---------- */
export async function ticketsHourly() {
  const out = { expired: 0, reconciled: 0, reminded: 0 };
  const pend = (await sql`select id::int from ticket_orders where state = 'reserved' and checkout_session is not null and created_at > now() - interval '2 days' order by id limit 50`) as { id: number }[];
  for (const p of pend) if ((await checkOrder(p.id)) === "confirmed") out.reconciled++;
  const [x] = (await sql`select tickets_expire() n`) as { n: number }[];
  out.expired = x!.n;
  const soon = (await sql`select e.wp_id::int wp from events e join event_admin a on a.event_wp_id = e.wp_id where a.ticketing_mode in ('native','rsvp') and a.publication = 'published'
      and a.lifecycle <> 'cancelled' and e.starts_at between now() and now() + interval '24 hours' and not (e.meta ? 'tix_reminded') limit 50`) as { wp: number }[];
  for (const s of soon) {
    await sql`update events set meta = meta || ${JSON.stringify({ tix_reminded: Date.now() })}::jsonb where wp_id = ${s.wp}`;
    const e = (await loadEvent(s.wp))!;
    const orders = (await sql`select distinct on (buyer_email) id::int, buyer_email, buyer_name, access_key from ticket_orders where event_wp_id = ${s.wp} and state = 'confirmed' and payment_state in ('paid','not_required')`) as { id: number; buyer_email: string; buyer_name: string; access_key: string }[];
    for (const o of orders) {
      await sendAccountMail(o.buyer_email, `Tomorrow: ${strip(e.title)}`, `Hi ${o.buyer_name},\n\nA reminder that ${strip(e.title)} is coming up.\n\nWhen: ${when(e)}\nWhere: ${where(e)}\n\nYour tickets (show the QR code at the door): ${orderUrl(o.id, o.access_key)}`).catch(() => false);
      out.reminded++;
    }
  }
  return out;
}
