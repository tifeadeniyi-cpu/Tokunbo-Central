import "server-only";
import { sql } from "@/lib/db";
import { users } from "@/lib/members/core";
import { TCG_IC, TCGW_IC, TCGP_IC, TCGB_IC, TCGU_IC, TCGC_IC } from "@/lib/gigs/assets";
import {
  CATS, CURS, CARE, DELIVERY, RESP, DAYS, WHERE, RADIUS, COUNTRY_NAMES, PAYOUT_COUNTRIES, LIST, MANAGE, esc, money, q, gigUrl, modeText, opts, userGigs, limitOf, isPro, hasBiz, freeLeft,
  bgc, badgeInfo, sellerAcct, toGig, GIG_SELECT, reviewsFor, reviewsOfSeller, sellerRating, ratingDist, eligible, shortName, bookingsAs, ordersFor, wpDate, today, whenText, gcal, feedUrl,
  sellerPage, sellerUrl, profileUrl, kses, gigById, type Gig, type Opts, type Review, type Booking,
} from "@/lib/gigs/core";

/* HTML for the gigs pages, matching WordPress snippets 235 (core), 240 (wizard), 249 (browse), 250 (calendar),
   251 (safety), 252 (extras), 253 (seller page) and 254 (reviews) after all their filters have run. */

export type Viewer = { id: string; name: string; email: string; staff: boolean } | null;
type Params = Record<string, string | string[] | undefined>;
const one = (p: Params, k: string) => { const v = p[k]; return Array.isArray(v) ? v[0] ?? "" : v ?? ""; };
const many = (p: Params, k: string) => { const v = p[k]; return Array.isArray(v) ? v : v ? [v] : []; };
const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9_-]/g, "");
const svg = (set: Record<string, string>, cls: string, w = "1.8") => (k: string) => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${set[k] ?? ""}</svg>`;
const ic = svg(TCG_IC, "tcg-i"), wic = svg(TCGW_IC, "tcgw-i"), pic = svg(TCGP_IC, "tcgp-i"), bic = svg(TCGB_IC, "tcgb-i"), uic = svg(TCGU_IC, "tcgu-i");
const catIc = (k: string) => (TCGC_IC[k] ? `<svg class="tcgp-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TCGC_IC[k]}</svg>` : pic("brief"));
const sel = (a: unknown, b: unknown) => (String(a) === String(b) ? ' selected="selected"' : "");
const chk = (on: boolean) => (on ? ' checked="checked"' : "");
const signIn = (to: string) => `/sign-in/?redirect_to=${encodeURIComponent(to)}`;
export const HERO = "/wp-content/uploads/2026/10/tokunbo-gigs-hero.webp";
/** wpautop for escaped plain text. */
export function autop(text: string) {
  const t = String(text ?? "").replace(/\r\n?/g, "\n").trim();
  if (!t) return "";
  return t.split(/\n\s*\n/).map((p) => `<p>${p.trim().replace(/\n/g, "<br />\n")}</p>\n`).join("");
}
export const trimWords = (s: string, n: number) => { const w = String(s ?? "").replace(/<[^>]*>/g, " ").trim().split(/\s+/).filter(Boolean); return w.length > n ? `${w.slice(0, n).join(" ")}…` : w.join(" "); };
function ago(at: string) {
  const s = Math.max(1, (Date.now() - new Date(at).getTime()) / 1000);
  const u: [number, string][] = [[31536000, "year"], [2592000, "month"], [604800, "week"], [86400, "day"], [3600, "hour"], [60, "min"]];
  for (const [n, l] of u) if (s >= n) { const v = Math.round(s / n); return `${v} ${l}${v === 1 ? "" : "s"}`; }
  return `${Math.round(s)} second${Math.round(s) === 1 ? "" : "s"}`;
}
const feeText = (o: Opts) => money(o.fee);

/* ---------- reviews bits (snippet 254) ---------- */
function stars(r: number, size = 16) {
  const v = Math.max(0, Math.min(5, Number(r) || 0));
  let o = `<span class="tcgr-st" role="img" aria-label="${v.toFixed(1)} out of 5 stars" style="--s:${size}px">`;
  for (let i = 1; i <= 5; i++) { const f = v >= i ? 100 : v > i - 1 ? Math.round((v - i + 1) * 100) : 0; o += `<i style="--f:${f}%"></i>`; }
  return o + "</span>";
}
const summary = (avg: number, n: number, size = 15) => (n ? `<span class="tcgr-sum">${stars(avg, size)}<b>${Number(avg).toFixed(1)}</b><small>(${n})</small></span>` : "");
const sellerSum = (r: { n: number; avg: number }) => (r.n ? `<span class="tcgr-sum lg">${stars(r.avg, 20)}<b>${Number(r.avg).toFixed(1)}</b><small>(${r.n} review${r.n === 1 ? "" : "s"})</small></span>` : "");
async function reviewItem(c: Review, v: Viewer, withGig = false) {
  const av = (await users(c.user_id ? [c.user_id] : [])).get(c.user_id)?.avatar ?? "";
  let o = `<article class="tcgr-item" id="review-${c.id}"><img class="av" src="${esc(av)}" alt="" width="48" height="48"><div class="bd"><p class="hd"><b>${esc(shortName(c.name))}</b>${stars(c.rating, 17)}<small>${esc(ago(c.created_at))} ago</small><span class="vb">Verified booking</span></p>`;
  if (withGig) o += `<p class="gg">for <a href="${esc(gigUrl(c.gig_slug))}">${esc(c.gig_title)}</a></p>`;
  o += `<div class="tx">${autop(esc(c.body))}</div>`;
  const ph = (c.photos ?? []).filter(Boolean);
  if (ph.length) o += `<div class="ph">${ph.map((p) => `<a href="${esc(p)}" target="_blank" rel="noopener"><img src="${esc(p)}" alt="Photo from ${esc(shortName(c.name))}" loading="lazy"></a>`).join("")}</div>`;
  if (c.reply) o += `<div class="rp"><b>Reply from ${esc((await users([c.seller])).get(c.seller)!.name)}</b>${autop(esc(c.reply))}</div>`;
  else if (v && v.id === c.seller) o += `<details class="rpf"><summary>Reply to this review</summary><form method="post" action="/api/gigs/"><input type="hidden" name="action" value="tcgr_reply"><input type="hidden" name="cid" value="${c.id}"><textarea name="reply" rows="3" maxlength="800" required placeholder="Thank your client or respond politely. Your reply is public."></textarea><button type="submit">Post reply</button></form></details>`;
  return o + "</div></article>";
}
function reviewForm(oid: number) {
  return `<form class="tcgr-form" id="review" method="post" enctype="multipart/form-data" action="/api/gigs/"><input type="hidden" name="action" value="tcgr_save"><input type="hidden" name="oid" value="${oid}"><h3>How was your booking?</h3><p class="hint">Your review helps other members book with confidence. It shows your first name and last initial.</p><fieldset class="rate"><legend>Your rating</legend>${[5, 4, 3, 2, 1].map((i) => `<input type="radio" id="tcgr-r${i}" name="rating" value="${i}" required><label for="tcgr-r${i}" title="${i} star${i > 1 ? "s" : ""}"><span class="sr">${i} star${i > 1 ? "s" : ""}</span></label>`).join("")}</fieldset><label class="t">Tell others about it<textarea name="text" rows="4" minlength="20" maxlength="1000" required placeholder="What went well? Would you book again?"></textarea></label><label class="p">Add photos <em>optional, up to 4</em><input type="file" name="photos[]" accept="image/jpeg,image/png,image/webp" multiple></label><button type="submit">Post review</button></form>`;
}

/* ---------- safety (snippet 251) ---------- */
const BADGE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="m9 12 2 2 4-4"/></svg>';
export const badge = (small = false) => `<span class="tcgs-badge${small ? " sm" : ""}" title="Our team reviewed a background check this provider shared in the last 12 months">${BADGE_SVG}Background checked</span>`;
async function safetyNote(v: Viewer, owner: boolean, back: string) {
  let o = '<aside class="tcgs-note" role="note"><b><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M12 8v4M12 15.5v.01"/></svg>Safety first when booking care</b><ul>';
  o += "<li>Meet by video call or in a public place before the first booking.</li><li>Ask for references and check photo ID when you meet.</li><li>Look for the <em>Background checked</em> badge on the provider.</li><li>Always book and pay through Tokunbo Central so your booking is recorded.</li></ul>";
  o += "<p>Tokunbo Central does not screen every provider. The <em>Background checked</em> badge means our team reviewed a background check the provider shared with us in the last 12 months. It is not a guarantee, so always use your own judgement.</p>";
  if (owner && v) o += await badgeBox(v, back);
  return o + "</aside>";
}
async function badgeBox(v: NonNullable<Viewer>, back: string) {
  const b = await badgeInfo(v.id);
  if (b.on) return `<p class="tcgs-own">${badge(true)} Your badge is active${b.until ? ` until ${esc(b.until.toLocaleDateString("en-GB", { timeZone: "America/New_York", day: "numeric", month: "short", year: "numeric" }))}` : ""}.</p>`;
  if (b.requested) return `<p class="tcgs-own">We received your badge request on ${esc(b.requested.toLocaleDateString("en-GB", { timeZone: "America/New_York", day: "numeric", month: "short", year: "numeric" }))}. Our team will contact you by email.</p>`;
  return `<form class="tcgs-req" method="post" action="/api/gigs/"><input type="hidden" name="action" value="tcgs_req"><input type="hidden" name="back" value="${esc(back)}"><p><b>Offer babysitting or elder care?</b> Get the <em>Background checked</em> badge. Share a recent check with our team (for example a Checkr or Sterling report in the US, a DBS check in the UK, a vulnerable sector police check in Canada or a Working with Children Check in Australia) and we’ll add the badge to your gigs.</p><button type="submit">Request the badge</button></form>`;
}

/* ---------- sharing (snippet 252) ---------- */
export function share(url: string, title: string, text = "") {
  const e = encodeURIComponent; const u = e(url), t = e(title), tx = e(`${text || title} ${url}`);
  const net: [string, string, string, string][] = [
    ["WhatsApp", `https://wa.me/?text=${tx}`, "#25D366", '<path d="M20 12a8 8 0 0 1-11.8 7L4 20l1.1-4A8 8 0 1 1 20 12z"/><path d="M9 9.5c.3 1.6 1.9 3.6 4.2 4.4l1.3-1.1 1.6.8c-.1 1-.9 1.6-1.9 1.6-3 0-6.2-3.2-6.2-6.2 0-1 .6-1.8 1.6-1.9l.8 1.6z"/>'],
    ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${u}`, "#1877F2", '<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v2H7v4h3v6h4v-6h3l1-4h-4V8z"/>'],
    ["X", `https://twitter.com/intent/tweet?url=${u}&text=${t}`, "#111", '<path d="M4 4l16 16M20 4 4 20"/>'],
    ["LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${u}`, "#0A66C2", '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7"/>'],
    ["Telegram", `https://t.me/share/url?url=${u}&text=${t}`, "#229ED9", '<path d="M21 4 3 11l6 2 2 6 3-4 5 4z"/><path d="m9 13 8-6"/>'],
    ["Pinterest", `https://pinterest.com/pin/create/button/?url=${u}&description=${t}`, "#E60023", '<circle cx="12" cy="12" r="9"/><path d="m11 21 2-9M10 14c-1-1-1-4 2-5s5 1 4 4-3 3-4 2"/>'],
    ["Email", `mailto:?subject=${t}&body=${tx}`, "#5b665e", '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'],
    ["Text", `sms:?&body=${tx}`, "#2f8f4e", '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>'],
  ];
  let o = `<div class="tcgx-share" data-url="${esc(url)}" data-title="${esc(title)}"><b>Share</b><div class="r">`;
  for (const n of net) o += `<a href="${esc(n[1])}" target="_blank" rel="noopener" style="--c:${n[2]}" aria-label="Share on ${esc(n[0])}" title="${esc(n[0])}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${n[3]}</svg></a>`;
  o += '<button type="button" data-copy title="Copy link" aria-label="Copy link"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg></button>';
  o += '<button type="button" data-native title="More ways to share" aria-label="More ways to share" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.6M8.2 13.2l7.6 4.6"/></svg></button></div><span class="ok" role="status" hidden>Link copied</span></div>';
  return o;
}

/* ---------- browse page (snippet 249, with 251 and 252 on top) ---------- */
type A = { q: string; loc: string; cats: string[]; online: boolean; min: number; max: number; day: string; pg: number };
function args(p: Params): A {
  const cats = [...new Set([one(p, "cat"), ...many(p, "cats[]"), ...many(p, "cats")].map(key).filter((c) => CATS[c]))];
  const day = key(one(p, "day"));
  return { q: one(p, "q").trim().slice(0, 100), loc: one(p, "loc").trim().slice(0, 60), cats, online: one(p, "online") === "1", min: Math.max(0, parseInt(one(p, "min"), 10) || 0), max: Math.max(0, parseInt(one(p, "max"), 10) || 0), day: DAYS[day] ? day : "", pg: Math.max(1, parseInt(one(p, "pg"), 10) || 1) };
}
async function search(a: A) {
  const per = 12;
  const l = a.loc.replace(/,.*$/, "").trim();
  const where = sql`g.publication = 'published'
    and (${a.q} = '' or g.title ilike ${"%" + a.q + "%"} or g.description ilike ${"%" + a.q + "%"})
    and (${a.cats.length === 0} or g.category = any(${a.cats}::text[]))
    and (${!a.online} or g.delivery_mode in ('online','both'))
    and (${l} = '' or g.service_area ilike ${"%" + l + "%"} or g.meta->>'city' ilike ${"%" + l + "%"} or g.delivery_mode in ('online','both'))
    and (${a.min} = 0 or g.price_from_minor >= ${a.min * 100}) and (${a.max} = 0 or g.price_from_minor <= ${a.max * 100})
    and (${a.day} = '' or not (g.meta ? 'days') or g.meta->'days' ? ${a.day})`;
  const [c] = (await sql`select count(*)::int n from gigs g where ${where}`) as { n: number }[];
  const rows = (await sql`${GIG_SELECT} where ${where} order by g.published_at desc nulls last, g.created_at desc limit ${per} offset ${(a.pg - 1) * per}`) as Parameters<typeof toGig>[0][];
  return { n: c!.n, pages: Math.ceil(c!.n / per), gigs: rows.map(toGig) };
}
/** tcgp_card with the badge (251) and stars (254) filters. */
export async function card(g: Gig, v: Viewer) {
  const inn = Boolean(v), auth = inn ? "" : " data-tcgp-auth";
  const place = g.mode === "online" ? "Online" : g.meta.city ? g.meta.city + (g.meta.state ? `, ${g.meta.state}` : "") : g.loc || "In person";
  const u = gigUrl(g.slug);
  const b = (await bgc(g.seller)) ? badge(true) : "";
  let o = `<article class="tcgp-card"><a class="ph" href="${esc(u)}" tabindex="-1" aria-hidden="true"${g.cover ? ` style="background-image:url(${esc(g.cover)})"` : ""}>${g.cover ? "" : catIc(g.category)}<em>${esc(CATS[g.category] ?? "Services")}</em>${b}</a>`;
  o += `<div class="bd"><h3><a href="${esc(u)}">${esc(g.title)}</a></h3>${summary(g.ravg, g.rn)}<p class="mt">${inn ? `<span>${pic("user")}<a class="by" href="${esc(await sellerUrl(g.seller))}">${esc(g.seller_name)}</a></span>` : ""}<span>${pic(g.mode === "online" ? "globe" : "pin")}${esc(place)}</span></p>`;
  o += `<div class="ft"><p class="pr"><small>From</small> <b>${esc(money(g.from, g.currency))}</b></p><a class="tcgp-btn g sm"${auth} href="${esc(inn ? `${u}#book` : signIn(u))}">Book Now ${pic("arrow")}</a></div></div></article>`;
  return o;
}
function starters(a: A, filtered: boolean, inn: boolean, o: Opts) {
  const pick = a.cats.length ? a.cats : ["babysitting", "cleaning", "hair", "beauty", "gele", "food", "eventplan", "photo"];
  const newU = q(MANAGE, { new: 1 });
  let h = `<div class="tcgp-starthd"><b>${filtered ? "No gigs match that yet." : "Gigs are brand new on Tokunbo Central."}</b> Be the first to offer one of these services and get booked by the community.</div><div class="tcgp-cards">`;
  let i = 0;
  for (const k of pick) {
    if (!CATS[k]) continue; i++; if (i > 8) break;
    const href = inn ? q(newU, { cat: k }) : signIn(newU);
    h += `<article class="tcgp-card st"><a class="ph c${i % 3}"${inn ? "" : ' data-tcgp-auth data-why="create"'} href="${esc(href)}" tabindex="-1" aria-hidden="true">${catIc(k)}<em>${esc(CATS[k])}</em></a><div class="bd"><h3>Offer ${esc(CATS[k]!.toLowerCase())}</h3><p class="mt"><span>${pic("plus")}Be the first in this category</span></p><div class="ft"><p class="pr"><small>List for</small> <b>${esc(feeText(o))}</b></p><a class="tcgp-btn b sm"${inn ? "" : ' data-tcgp-auth data-why="create"'} href="${esc(href)}">Add a Gig ${pic("arrow")}</a></div></div></article>`;
  }
  return h + "</div>" + (filtered ? `<p class="tcgp-clr"><a href="${LIST}">Clear filters and see all gigs</a></p>` : "");
}
export async function browse(v: Viewer, p: Params, path: string) {
  const inn = Boolean(v), a = args(p), o = await opts();
  const list = LIST, newU = q(MANAGE, { new: 1 }), fee = feeText(o), pct = Math.round(o.pct);
  const login = signIn(path);
  const filtered = Boolean(a.q || a.loc || a.cats.length || a.online || a.min || a.max || a.day);
  const withQ = (pg: number) => { const u = new URLSearchParams(); for (const [k, val] of Object.entries(p)) for (const x of Array.isArray(val) ? val : [val ?? ""]) if (k !== "pg") u.append(k, x); u.set("pg", String(pg)); return `${list}?${u}`; };
  let h = '<div class="tcgp" id="tcgp">';
  h += `<section class="tcgp-hero" style="--hi:url(${HERO})"><div class="tx"><span class="ey">Gigs</span><h1>Find Services. <em>Support Our People.</em></h1><p>Discover, book and pay for trusted services by Africans, for Africans, anywhere in the world.</p><ul><li>${pic("check")}Trusted providers</li><li>${pic("shield")}Secure payments</li><li>${pic("people")}Support African businesses</li></ul></div></section>`;
  const oneCat = a.cats.length === 1 ? a.cats[0] : "";
  h += `<nav class="tcgp-cats" aria-label="Gig categories"><a class="all${!a.cats.length ? " on" : ""}" href="${list}"${!a.cats.length ? ' aria-current="page"' : ""}><span class="ic">${pic("grid")}</span><b>All Services</b></a>`;
  let i = 0;
  for (const [k, l] of Object.entries(CATS)) { i++; h += `<a class="c${i % 3}${oneCat === k ? " on" : ""}" href="${esc(q(list, { cat: k }))}"${oneCat === k ? ' aria-current="page"' : ""}><span class="ic">${catIc(k)}</span><b>${esc(l)}</b></a>`; }
  h += "</nav>";
  h += `<div class="tcgp-bar"><form class="tcgp-sf" method="get" action="${list}" role="search">`;
  for (const c of a.cats) h += `<input type="hidden" name="cats[]" value="${esc(c)}">`;
  h += `<label class="f q"><span class="sr">What service do you need?</span>${pic("search")}<input type="search" name="q" value="${esc(a.q)}" placeholder="What service do you need? e.g. babysitting, catering, photography"></label>`;
  h += `<label class="f"><span class="sr">Location</span>${pic("pin")}<input type="text" name="loc" value="${esc(a.loc)}" placeholder="City, e.g. Dallas" autocomplete="off"></label>`;
  h += `<label class="f"><span class="sr">Day</span>${pic("cal")}<select name="day"><option value="">Any day</option>`;
  for (const [k, l] of Object.entries({ mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" })) h += `<option value="${k}"${sel(a.day, k)}>${l}</option>`;
  h += `</select></label><button type="submit" class="tcgp-btn g">Search Gigs</button></form>`;
  h += `<div class="cr"><a class="tcgp-btn b"${inn ? "" : ' data-tcgp-auth data-why="create"'} href="${esc(inn ? newU : login)}">${pic("plus")}Create a Gig</a><small>List your service for just ${esc(fee)}</small></div></div>`;
  h += '<div class="tcgp-g">';
  h += `<aside class="tcgp-fl"><form method="get" action="${list}"><div class="hd"><h2>Filters</h2><a href="${list}">Clear All</a></div>`;
  if (a.q) h += `<input type="hidden" name="q" value="${esc(a.q)}">`;
  if (a.day) h += `<input type="hidden" name="day" value="${esc(a.day)}">`;
  h += `<h3>Location</h3><label class="li">${pic("pin")}<input type="text" name="loc" value="${esc(a.loc)}" placeholder="City or area" autocomplete="off" aria-label="City or area"></label>`;
  h += `<label class="ck"><input type="checkbox" name="online" value="1"${chk(a.online)}><span>Online / Remote Services</span></label>`;
  h += '<h3>Category</h3><div class="cl">';
  i = 0;
  for (const [k, l] of Object.entries(CATS)) { i++; const on = a.cats.includes(k); h += `<label class="ck${i > 9 && !on ? " more" : ""}"><input type="checkbox" name="cats[]" value="${esc(k)}"${chk(on)}><span>${esc(l)}</span></label>`; }
  h += `</div><button type="button" class="sm" data-tcgp-more aria-expanded="false">Show more ${pic("arrow")}</button>`;
  h += `<h3>Price Range</h3><div class="pr"><label><span>Min</span><input type="number" name="min" min="0" step="5" inputmode="numeric" value="${a.min || ""}" placeholder="$0"></label><span>to</span><label><span>Max</span><input type="number" name="max" min="0" step="5" inputmode="numeric" value="${a.max || ""}" placeholder="$500+"></label></div>`;
  h += '<button type="submit" class="tcgp-btn g full">Apply filters</button></form></aside>';
  h += '<main class="tcgp-main">';
  if (a.cats.some((c) => CARE.includes(c))) h += await safetyNote(v, inn, path);
  const w = await search(a);
  h += `<div class="hd"><h2>${filtered ? pic("search") + esc(`${w.n} ${w.n === 1 ? "gig" : "gigs"} found`) : '<span class="st">★</span>Latest Gigs'}</h2>${filtered ? `<a href="${list}">View all gigs ${pic("arrow")}</a>` : ""}</div>`;
  if (w.gigs.length) {
    h += '<div class="tcgp-cards">'; for (const g of w.gigs) h += await card(g, v); h += "</div>";
    if (w.pages > 1) h += `<nav class="tcgp-pg" aria-label="More gigs">${a.pg > 1 ? `<a class="tcgp-btn ln" href="${esc(withQ(a.pg - 1))}">Previous</a>` : ""}<span>Page ${a.pg} of ${w.pages}</span>${a.pg < w.pages ? `<a class="tcgp-btn ln" href="${esc(withQ(a.pg + 1))}">Next</a>` : ""}</nav>`;
  } else h += starters(a, filtered, inn, o);
  h += "</main>";
  h += '<aside class="tcgp-rl"><div class="bx why"><h2>Why Book on Tokunbo Central?</h2><ul>';
  for (const r of [["badge", "African service providers from our community"], ["shield", "Secure card payments through Stripe"], ["lock", "Members-only: every buyer and seller has an account"], ["people", "Support African-owned businesses"], ["globe", "Find services locally or online"]]) h += `<li>${pic(r[0]!)}<span>${esc(r[1])}</span></li>`;
  h += `</ul></div><div class="bx list"><h2>List Your Gig for Just ${esc(fee)}</h2><p>Reach a global audience, get booked and paid through Tokunbo Central. Only ${pct}% platform fee per booking.</p><a class="tcgp-btn b full"${inn ? "" : ' data-tcgp-auth data-why="create"'} href="${esc(inn ? newU : login)}">Create a Gig ${pic("arrow")}</a></div>`;
  h += `<div class="bx help"><span class="q">${pic("help")}</span><div><h2>Need Help?</h2><p>Questions about booking or selling? Our team is happy to help.</p><a href="/contact-us/">Contact us ${pic("arrow")}</a></div></div></aside>`;
  h += "</div>";
  if (!inn) h += `<div class="tcgp-auth" id="tcgp-auth" hidden role="dialog" aria-modal="true" aria-labelledby="tcgp-auth-t"><div class="bk" data-tcgp-close></div><div class="bx2"><button type="button" class="x" data-tcgp-close aria-label="Close">×</button><span class="ic">${pic("lock")}</span><h2 id="tcgp-auth-t" data-t-book="Sign in to book this gig" data-t-create="Sign in to create a gig">Sign in to book this gig</h2><p data-p-book="Gigs are booked and paid securely by Tokunbo Central members. It’s free to join and takes a minute." data-p-create="Create a free account or sign in to list your service and get booked by the community.">Gigs are booked and paid securely by Tokunbo Central members. It’s free to join and takes a minute.</p><a class="tcgp-btn b full" data-join href="/sign-up/">Join free</a><a class="tcgp-btn ln full" data-in href="${esc(login)}">I already have an account</a></div></div>`;
  h += "</div>";
  // snippet 252: free-gig wording
  const n = o.free_n;
  h = h.replace(`List your service for just ${esc(fee)}`, `Your first ${n} gigs are free`)
    .replace(`<h2>List Your Gig for Just ${esc(fee)}</h2>`, `<h2>Your First ${n} Gigs Are Free</h2>`)
    .replace("Reach a global audience, get booked and paid through Tokunbo Central.", `List your first two gigs free, then ${esc(fee)} per gig. Get booked and paid through Tokunbo Central.`)
    .split(`<small>List for</small> <b>${esc(fee)}</b>`).join("<small>List</small> <b>Free</b>");
  return h;
}

/* ---------- single gig page (235 + 240 details + 250 time + 251 + 252 + 254) ---------- */
const GB_MSG: Record<string, [string, string]> = { done: ["ok", "Payment received. Your booking is confirmed and the seller has been notified."], cancel: ["warn", "Booking not completed. You were not charged."], seller: ["warn", "This seller is still finishing their payout setup, so booking is not open yet. Please check back soon."], own: ["warn", "This is your own gig."], stripe: ["warn", "Payment could not start. Please try again."], expired: ["warn", "That form expired. Please try again."], pk: ["warn", "Please choose an option."], gone: ["warn", "This gig is not available."] };
const RV_MSG: Record<string, [string, string]> = { thanks: ["ok", "Thank you! Your review is live."], short: ["er", "Please choose a rating and write at least 20 characters."], denied: ["er", "Only clients with a completed booking can review this gig, once per booking."], expired: ["er", "That form expired. Please try again."], save: ["er", "We could not save your review. Please try again."] };
function details(g: Gig) {
  const m = g.meta; let h = "";
  const facts: [string, string, string][] = [];
  if (m.where && WHERE[m.where]) facts.push([WHERE[m.where]![2], "Service location", WHERE[m.where]![0]]);
  const loc = [m.city, m.state, m.country].filter(Boolean).join(", "); if (loc) facts.push(["pin", "Based in", loc]);
  if (m.delivery && DELIVERY[m.delivery]) facts.push(["clock", "Delivery time", DELIVERY[m.delivery]!]);
  const t12 = (x: string) => { const [hh, mm] = x.split(":").map(Number); return `${((hh! + 11) % 12) + 1}:${String(mm).padStart(2, "0")}${hh! < 12 ? "am" : "pm"}`; };
  if (m.days?.length) facts.push(["cal", "Available", m.days.map((k) => DAYS[k] ?? k).join(", ") + (m.from && m.to ? ` · ${t12(m.from)}–${t12(m.to)}` : "")]);
  if (m.resp && RESP[m.resp]) facts.push(["chk", "Usually responds", RESP[m.resp]!.toLowerCase()]);
  if (m.where === "client") facts.push(["pin", "Travels", !m.radius ? "within their city" : m.radius === "any" ? "anywhere (travel fee may apply)" : `up to ${m.radius} miles`]);
  if (m.provide) h += `<section class="tcgw-sx"><h3>What you’ll get</h3><div class="pv">${kses(m.provide)}</div></section>`;
  if (facts.length) { h += '<section class="tcgw-sx"><h3>Details</h3><ul class="fx">'; for (const x of facts) h += `<li>${wic(x[0])}<span><small>${esc(x[1])}</small>${esc(x[2])}</span></li>`; h += "</ul>"; if (m.note) h += `<p class="nt">${esc(m.note)}</p>`; h += "</section>"; }
  const gal = m.gallery ?? [];
  if (gal.length || m.video) { h += '<section class="tcgw-sx"><h3>Gallery</h3><div class="gl">'; for (const s of gal) h += `<a href="${esc(s)}" target="_blank" rel="noopener"><img src="${esc(s)}" alt="" loading="lazy"></a>`; h += `</div>${m.video ? `<p class="vd"><a href="${esc(m.video)}" target="_blank" rel="noopener nofollow">${wic("video")}Watch a video of this work</a></p>` : ""}</section>`; }
  if (m.tags?.length) { h += '<p class="tcgw-tg">'; for (const t of m.tags) h += `<span>#${esc(t)}</span>`; h += "</p>"; }
  return h;
}
export const SX_CSS = ".tcgw-sx{margin:22px 0 0;padding:18px;border:1px solid #ece6d8;border-radius:14px;background:#fff}.tcgw-sx h3{font:700 19px Georgia,serif!important;margin:0 0 10px!important;color:#1d2a22!important}.tcgw-sx .pv ul,.tcgw-sx .pv ol{padding-left:1.2em}.tcgw-sx .fx{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px}.tcgw-sx .fx li{display:flex;gap:10px;margin:0;font-size:14.5px;color:#1d2a22}.tcgw-sx .fx small{display:block;color:#6b716c;font-size:12.5px}.tcgw-i{width:20px;height:20px;flex:none;color:#1f4a33}.tcgw-sx .nt{margin:12px 0 0;font-size:14px;color:#4b524d;background:#faf6ec;border-radius:10px;padding:9px 11px}.tcgw-sx .gl{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}.tcgw-sx .gl img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:10px;display:block}.tcgw-sx .vd a{display:inline-flex;gap:8px;align-items:center;font-weight:700;color:#7a1a31}.tcgw-tg{display:flex;flex-wrap:wrap;gap:6px;margin:16px 0 0}.tcgw-tg span{padding:4px 10px;border-radius:999px;background:#eef3ec;color:#1f4a33;font-size:13px;font-weight:700}";

export async function single(g: Gig, v: Viewer, p: Params) {
  const uid = v?.id ?? null, seller = g.seller, own = uid === seller;
  const u = (await users([seller])).get(seller)!;
  const gb = key(one(p, "gb"));
  let h = `<div class="tcg tcg-single" id="tcg"><p class="tcg-crumb"><a href="${LIST}">Gigs</a> / ${esc(CATS[g.category] ?? "Services")}</p>`;
  if (gb && GB_MSG[gb]) h += `<p class="tcg-note ${GB_MSG[gb]![0]}">${esc(GB_MSG[gb]![1])}</p>`;
  h += `<div class="tcg-two"><div class="main"><h1>${esc(g.title)}</h1><p class="by"><img alt='' src='${esc(u.avatar)}' class='avatar avatar-36 photo' height='36' width='36' /><span>${esc(u.name)}</span><em>${ic(g.mode === "online" ? "globe" : "pin")}${esc(modeText(g))}</em></p>`;
  if (g.cover) h += `<img class="cover" src="${esc(g.cover)}" alt="">`;
  h += `<div class="desc">${autop(esc(g.description))}</div>${details(g)}</div>`;
  h += '<aside class="box" id="tcg-book"><h3>Choose an option</h3>';
  const { state } = await sellerAcct(seller);
  const ready = state === "ready";
  h += `<form method="post" action="/api/gigs/"><input type="hidden" name="action" value="tcg_book"><input type="hidden" name="gid" value="${g.id}"><div class="pks">`;
  g.pk.forEach((x, i) => { h += `<label class="pk"><input type="radio" name="pk" value="${i}"${chk(i === 0)}><span><b>${esc(x.n)}</b><strong>${esc(money(x.p, g.currency))}</strong>${x.x ? `<small>${esc(x.x)}</small>` : ""}${x.d ? `<small class="d">${ic("clock")}${esc(`${x.d} day${x.d === 1 ? "" : "s"}`)}</small>` : ""}</span></label>`; });
  h += "</div>";
  if (own) h += `<p class="tcg-note">This is your gig. <a href="${esc(q(MANAGE, { edit: g.id }))}#tcg-form">Edit it</a> or <a href="${MANAGE}">manage your gigs</a>.</p>`;
  else if (!ready) h += '<p class="tcg-note warn">Booking opens once this seller finishes their payout setup.</p>';
  else {
    h += `<label class="f"><span>Preferred date (optional)</span><input type="date" name="when" min="${today()}"></label><label class="f"><span>Preferred time (optional)</span><input type="time" name="tcgb_time" step="900"></label><label class="f"><span>Message for the seller</span><textarea name="note" rows="3" maxlength="1000" placeholder="What do you need, where and when?"></textarea></label>`;
    h += uid ? `<button type="submit" class="tcg-btn bur full">Book and pay ${ic("arrow")}</button>` : `<a class="tcg-btn bur full" href="${esc(signIn(gigUrl(g.slug)))}">Sign in to book</a>`;
    h += `<p class="fine">${ic("shield")}You pay the price shown by card through Stripe. Payment goes to the seller, who will contact you to arrange the details.</p>`;
  }
  h += "</form></aside></div></div>";
  // 251 (priority 45): badge on top, safety note for care categories
  const top = (await bgc(seller)) ? `<p class="tcgs-top">${badge()}</p>` : "";
  const note = CARE.includes(g.category) ? `<div id="tcgs">${await safetyNote(v, own, gigUrl(g.slug))}</div>` : "";
  h = top + h + note;
  // 252 (50): share buttons and "See all gigs by"
  const txt = `${g.title}${CATS[g.category] ? ` (${CATS[g.category]})` : ""} on Tokunbo Central`;
  const { siteOrigin } = await import("@/lib/mail");
  const more = (await profileUrl(seller)) ? `<p class="tcgx-more"><a href="${esc(await sellerUrl(seller))}">See all gigs by ${esc(u.name)} →</a></p>` : "";
  h = share(siteOrigin() + gigUrl(g.slug), txt, `Check out this gig: ${txt}`) + h + more;
  // 254 (55): reviews
  const rtop = g.rn ? `<p class="tcgr-top"><a href="#reviews">${summary(g.ravg, g.rn, 17)}</a></p>` : "";
  const rv = key(one(p, "rv"));
  let r = `<section class="tcgr" id="reviews"><div class="tcgr-h"><h2>Reviews</h2>${g.rn ? summary(g.ravg, g.rn, 20) : ""}</div>`;
  if (rv && RV_MSG[rv]) r += `<p class="tcgr-msg ${RV_MSG[rv]![0]}" role="status">${esc(RV_MSG[rv]![1])}</p>`;
  const el = await eligible(uid, g.id);
  if (el.length) r += reviewForm(el[0]!);
  if (g.rn) {
    const d = await ratingDist(g.id);
    r += '<div class="tcgr-dist">'; for (let i = 5; i >= 1; i--) r += `<p><span>${i} ★</span><i><b style="width:${Math.round((d[i]! / g.rn) * 100)}%"></b></i><small>${d[i]}</small></p>`; r += "</div>";
    for (const x of await reviewsFor(g.id, 20)) r += await reviewItem(x, v);
  } else if (!el.length) r += '<p class="tcgr-none">No reviews yet. Clients can review this gig after a completed booking.</p>';
  return rtop + h + r + "</section>";
}

export { wic, pic, bic, uic, ic, catIc, stars, summary, sellerSum, reviewItem, safetyNote, one, many, key, sel, chk, signIn, feeText, ago };
export type { Params };
export { CURS, DELIVERY, RESP, DAYS, WHERE, RADIUS, COUNTRY_NAMES, PAYOUT_COUNTRIES, userGigs, limitOf, isPro, hasBiz, freeLeft, bookingsAs, ordersFor, wpDate, today, whenText, gcal, feedUrl, sellerPage, sellerUrl, profileUrl, reviewsOfSeller, sellerRating, gigById, opts };
export type { Booking };
