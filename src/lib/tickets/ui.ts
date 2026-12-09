import "server-only";
import { sql } from "@/lib/db";
import { payReady } from "@/lib/pay";
import { siteOrigin } from "@/lib/mail";
import {
  CATS, COUNTRIES, CURRENCIES, DASH, FEE_FIXED, FEE_PCT, LISTING_FEE, MY, SELL, TZS, type TEvent, cancelled, ended, esc, fee, info, left, live, loadEvent, local, money,
  myEvents, onSale, orgApproved, orgOf, orgState, q, shortCode, stats, strip, ticketed, when, where,
} from "@/lib/tickets/core";
import { calLinks, shareLinks } from "@/lib/tickets/mail";
import { TCTU_ICONS, TCTV_BRANDS, TCTV_ICONS } from "@/lib/tickets/assets";

/* The Sell Tickets pages from WordPress snippets 181 (TC: Tickets UI), 185 (TC: Tickets design v2) and 209 (listing fee),
   rendered as the same HTML so the WordPress styles and scripts apply unchanged. Forms post to /api/tickets/. */

export type Viewer = { id: string; name: string; email: string; staff: boolean } | null;
type Q = Record<string, string | undefined>;

const I = (k: string) => `<svg class="tctu-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TCTU_ICONS[k] ?? ""}</svg>`;
const V = (k: string, sw = "1.8") => `<svg class="tctv-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TCTV_ICONS[k] ?? ""}</svg>`;
const B = (k: string) => TCTV_BRANDS[k] ?? "";
const API = "/api/tickets/";
const signin = (back: string) => q("/sign-in/", { redirect_to: back });
const dash = (a: Record<string, string | number> = {}) => q(DASH, a);
const pct = () => String(FEE_PCT).replace(/\.0+$/, "");
const tzAt = (at: string | null, zone: string, o: Intl.DateTimeFormatOptions) => (at ? new Intl.DateTimeFormat("en-US", { timeZone: zone, ...o }).format(new Date(at)) : "");
const mdhm = (at: string | null, zone: string) => tzAt(at, zone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
export const tctxJs = () => `window.TCTX=${JSON.stringify({ ajax: API, n: "", pct: FEE_PCT, fixed: FEE_FIXED })};`;

function chip(e: TEvent): [string, string] {
  if (cancelled(e)) return ["x", "Cancelled"];
  if (e.publication === "draft") return ["d", "Draft"];
  if (e.publication === "in_review" || e.publication === "changes_requested") return ["p", "Waiting for approval"];
  if (ended(e)) return ["e", "Ended"];
  return ["l", "On sale"];
}
/** WordPress order statuses (tc_status) from the portal's order states. */
function ostate(o: { state: string; payment_state: string }) {
  if (o.payment_state === "refunded") return "refunded";
  if (o.state === "cancelled") return "cancelled";
  if (o.state === "expired") return "expired";
  if (o.state === "reserved") return "pending";
  return o.payment_state === "paid" ? "paid" : "free";
}
const ucf = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* ======================= Event page: ticket box ======================= */
export function ticketBox(e: TEvent, u: Viewer, qs: Q): string {
  const anyPaid = e.types.some((t) => t.price > 0);
  const url = e.path;
  let o = `<section class="tctu tctu-box" id="tickets"><div class="tctu-bh"><span class="ic">${I("tix")}</span><div><h2>${anyPaid ? "Tickets" : "Register"}</h2><p>${esc(when(e))}${where(e) ? ` · ${esc(where(e))}` : ""}</p></div></div>`;
  if (qs.tix === "cancel") o += `<p class="tctu-note warn">Checkout was cancelled. You have not been charged.</p>`;
  if (cancelled(e)) return `${o}<p class="tctu-note warn">This event has been cancelled. Ticket holders have been refunded.</p></section>`;
  if (ended(e)) return `${o}<p class="tctu-note">This event has ended.</p></section>`;
  if (!live(e)) return `${o}<p class="tctu-note">Tickets go on sale once this event is approved.</p></section>`;
  o += `<form class="tctu-buy" data-e="${e.wp}" data-cur="${esc(e.cur)}" data-sym="${esc(CURRENCIES[e.cur] ?? "")}"><ul class="tctu-types">`;
  let any = false;
  for (const t of e.types) {
    if (!t.active) continue;
    const l = left(e, t), on = onSale(e, t), max = Math.min(t.max, l);
    if (on && l) any = true;
    const note = !on ? "Sales ended" : !l ? "Sold out" : l <= 20 ? `Only ${l} left` : t.end ? `Sales end ${esc(mdhm(t.end, e.tz))}` : "";
    o += `<li${!on || !l ? ' class="off"' : ""}><div class="tx"><b>${esc(t.name)}</b><span class="pr">${t.price ? esc(money(t.price, e.cur)) : "Free"}</span>${t.desc ? `<small>${esc(t.desc)}</small>` : ""}<small class="lf">${note}</small></div>`
      + (on && l ? `<div class="qty"><button type="button" data-d="-1" aria-label="Fewer">−</button><input type="number" name="q[${t.id}]" value="0" min="0" max="${max}" data-p="${t.price}" data-n="${esc(t.name)}" inputmode="numeric" aria-label="${esc(t.name)} quantity"><button type="button" data-d="1" aria-label="More">+</button></div>` : "") + `</li>`;
  }
  o += `</ul>`;
  if (!any) return `${o}</form><p class="tctu-note">Tickets are not available right now.</p></section>`;
  o += `<div class="tctu-names" hidden><p class="lbl">Names on tickets <small>(optional, for check-in)</small></p><div></div></div><div class="tctu-sum" hidden><p><span>Tickets</span><b data-sub></b></p><p data-feerow><span>Service fee</span><b data-fee></b></p><p class="tot"><span>Total</span><b data-tot></b></p></div>`;
  o += u ? `<button type="submit" class="tctu-btn green full" disabled>${I("tix")}<span>Select tickets</span></button>`
    : `<a class="tctu-btn green full" href="${esc(signin(`${url}#tickets`))}">${I("tix")}Sign in to get tickets</a><p class="tctu-fine">New here? <a href="/sign-up/">Create a free account</a>. It takes a minute.</p>`;
  o += `<p class="tctu-msg" role="alert"></p>`;
  o += `<p class="tctu-fine">${anyPaid ? `${I("shield")}Secure checkout by Stripe.${e.refund ? ` Refund policy: ${esc(e.refund)}` : ""}` : "Free registration. Your ticket is emailed to you."}</p>`;
  if (e.host) o += `<p class="tctu-host">Hosted by <b>${esc(e.host)}</b></p>`;
  o += `</form></section>`;
  if (e.gallery.length) o += `<div class="tctu-gal">${e.gallery.map((g) => `<img src="${esc(g)}" alt="" loading="lazy">`).join("")}</div>`;
  return o;
}

/* ======================= Landing: Sell tickets ======================= */
export function sellLanding(u: Viewer): string {
  const go = u ? dash({ new: 1 }) : signin(dash({ new: 1 }));
  const ex = 2000, exfee = fee(ex, 1);
  let o = `<div class="tctu tctu-land"><section class="tctu-hero"><div><p class="kick">Tokunbo Events</p><h1>Sell tickets to your event. Reach Africans abroad.</h1><p>Concerts, owambes, conferences, church programmes, food festivals and meetups. Create your event page in minutes, sell tickets or take free registrations, check people in at the door, and get paid straight into your own Stripe account.</p><div class="acts"><a class="tctu-btn gold" href="${esc(go)}">${I("plus")}Create your event</a>${u ? `<a class="tctu-btn ghost" href="${DASH}">Organiser dashboard</a>` : `<a class="tctu-btn ghost" href="/sign-up/">Create a free account</a>`}</div></div></section>`;
  o += `<section class="tctu-steps"><h2>How it works</h2><ol><li><b>1</b><h3>Create your event</h3><p>Add your photos, date, venue or online link, and ticket types: early bird, regular, VIP, tables or free.</p></li><li><b>2</b><h3>Connect your payout account</h3><p>Paid events connect a Stripe account in a few minutes. Stripe verifies you and pays into your bank. Free events can skip this.</p></li><li><b>3</b><h3>Share and sell</h3><p>Your event appears on Tokunbo Events. Buyers pay securely and get tickets with QR codes by email.</p></li><li><b>4</b><h3>Check in and get paid</h3><p>Scan tickets at the door with your phone. Ticket money goes straight into your own Stripe account as people buy.</p></li></ol></section>`;
  o += `<section class="tctu-fees"><div><h2>Simple pricing</h2><p class="big">Free events are free. For paid tickets the buyer pays a <b>${pct()}% + ${esc(money(FEE_FIXED))}</b> service fee per ticket on top of your price.</p><p class="ex">Example: a ${esc(money(ex))} ticket. The buyer pays ${esc(money(ex + exfee))} and you receive ${esc(money(ex))}, less the Stripe card processing fee. No monthly fees, no setup fees.</p></div><ul><li>${I("check")}Unlimited ticket types and quantities</li><li>${I("check")}QR-code tickets and phone check-in</li><li>${I("check")}Attendee list, CSV export and messaging</li><li>${I("check")}Sell in US$, £, CA$, A$ or €</li><li>${I("check")}Reminder emails sent to attendees for you</li><li>${I("check")}Featured to the Tokunbo Central community</li></ul></section>`;
  const faq: [string, string][] = [
    ["When do I get paid?", "Ticket money goes straight into your own Stripe account when someone buys, and Stripe pays it into your bank on your payout schedule. Stripe takes its card processing fee (about 2.9% + 30¢ per payment in the US; rates vary by country). Our service fee is paid by the buyer on top of your ticket price."],
    ["Which countries can I be paid in?", "Organisers in the US, UK, Canada, Australia, Ireland, much of Europe and New Zealand can connect a Stripe account. Free events can be hosted from anywhere."],
    ["What about refunds?", "You set your refund policy on your event. You can refund any order from your dashboard; refunds come from your Stripe balance. If you cancel your event, every buyer is refunded in full automatically."],
    ["Do buyers need an account?", "Yes. Buyers sign in with a free Tokunbo Central account, so their tickets are always in one place and fake orders are kept out."],
    ["Is there a review?", "Your first event is reviewed by our team, usually within a day. After that, your events go live as soon as you publish them."],
  ];
  o += `<section class="tctu-faq"><h2>Questions</h2>${faq.map((f, i) => `<details${i === 0 ? " open" : ""}><summary>${esc(f[0])}</summary><p>${esc(f[1])}</p></details>`).join("")}</section>`;
  return `${o}<section class="tctu-cta"><h2>Ready when you are</h2><a class="tctu-btn gold" href="${esc(go)}">${I("plus")}Create your event</a></section></div>`;
}

/* ======================= Organiser dashboard ======================= */
const FEE_CSS = `.tcef-n{max-width:1180px;margin:14px auto;padding:14px 18px;border-radius:12px;font:14px/1.6 Montserrat,system-ui,sans-serif;display:block}.tcef-n.due{background:#fbefd5;border:1px solid #efd8a6;color:#5b3d00}.tcef-n.info{background:#eef4ee;border:1px solid #dbe8de;color:#1f4d36}.tcef-b{margin:8px 0 0;display:inline-flex;vertical-align:middle;align-items:center;height:40px;padding:0 18px;border-radius:9px;background:#7a1a31;color:#fff!important;font-weight:700;text-decoration:none!important;border:0;cursor:pointer;font-size:14px}`;

async function payoutCard(uid: string, refresh: boolean) {
  const org = await orgOf(uid);
  const st = await orgState(org, refresh);
  let o = `<section class="tctu-card tctu-pay"><span class="ic">${I("bank")}</span><div class="tx"><h3>Stripe account</h3>`;
  const form = (inner: string, cls = "") => `<form method="post" action="${API}"${cls ? ` class="${cls}"` : ""}>${inner}</form>`;
  if (st === "ready") return `${o}<p><span class="tctu-chip l">Connected</span> Ticket sales go straight into your Stripe account.</p></div>${form(`<input type="hidden" name="action" value="tctx_stripe_dash"><button class="tctu-btn line sm">${I("eye")}Open Stripe Dashboard</button>`)}</section>`;
  if (st === "review") return `${o}<p><span class="tctu-chip p">Being verified</span> Stripe is reviewing your details. You can create paid events now. Tickets go on sale once Stripe finishes.</p></div>${form(`<input type="hidden" name="action" value="tctx_connect"><button class="tctu-btn line sm">Check or update details</button>`)}</section>`;
  if (st === "started") return `${o}<p><span class="tctu-chip p">Not finished</span> Finish connecting your Stripe account to sell paid tickets.</p></div>${form(`<input type="hidden" name="action" value="tctx_connect"><button class="tctu-btn green sm">Continue setup ${I("arrow")}</button>`)}</section>`;
  const sel = Object.entries(COUNTRIES).map(([c, l]) => `<option value="${c}">${esc(l)}</option>`).join("");
  o += `<p>To sell <b>paid</b> tickets, connect a free Stripe account. Buyers pay you directly through Stripe, which verifies your identity and bank. We never see your bank details. Free events don't need this.</p></div>`;
  o += form(`<input type="hidden" name="action" value="tctx_connect"><label><span>Where is your bank account?</span><select name="country">${sel}</select></label><button class="tctu-btn green sm">Connect with Stripe ${I("arrow")}</button>`, "tctu-conn");
  return `${o}<p class="tctu-fine" style="flex-basis:100%">Connecting means you agree to the <a href="https://stripe.com/connect-account/legal" target="_blank" rel="noopener">Stripe Connected Account Agreement</a>.</p></section>`;
}

async function feeNotice(u: NonNullable<Viewer>, qs: Q, e: TEvent | null): Promise<string> {
  const box = (h: string, tone: string) => `<style>${FEE_CSS}</style><div class="tcef-n ${tone}" role="status">${h}</div>`;
  const price = LISTING_FEE / 100;
  if (e && e.fee_state === "unpaid" && e.publication === "draft" && payReady()) {
    const approved = u.staff || (e.org_id ? await orgApproved(e.org_id) : false);
    const msg = qs.fee === "error" ? "We couldn’t start the payment. Please try again in a moment." : qs.fee === "cancel" ? "Payment was cancelled, so your event is saved as a draft." : "Your event is saved as a draft.";
    return box(`<b>${esc(msg)}</b> Pay the one-time $${price} listing fee to ${approved ? "publish it" : "send it for review"}.<br><form method="post" action="${API}" style="display:inline"><input type="hidden" name="action" value="tcef_pay"><input type="hidden" name="e" value="${e.wp}"><button class="tcef-b">Pay $${price} and continue</button></form>`, "due");
  }
  if (!u.staff && payReady() && (qs.new !== undefined || (e && qs.edit && e.publication === "draft" && e.fee_state === "unpaid"))) {
    return box(`Each event has a one-time <b>$${price} listing fee</b>. You’ll pay securely by card when you submit. Drafts are free to save.`, "info");
  }
  return "";
}

export async function organizerDashboard(u: Viewer, qs: Q): Promise<string> {
  if (!u) return `<div class="tctu"><section class="tctu-card c"><h2>Organiser dashboard</h2><p>Sign in to create events and manage tickets.</p><p><a class="tctu-btn green" href="${esc(signin(DASH))}">Sign in</a> <a class="tctu-btn line" href="/sign-up/">Create a free account</a></p></section></div>`;
  let o = `<div class="tctu tctu-dash">`;
  const msg: Record<string, string> = {
    saved: "Event saved.", pending: "Thanks! Your event was sent for review. We usually approve first events within a day, and we'll email you when it's live.", refunded: "Order refunded.",
    cancelled: "Event cancelled. Buyers are being refunded and notified.", emailed: "Your message was sent to your attendees.", return: "Welcome back from Stripe.", refresh: "Your Stripe link expired. Click Continue setup to carry on.",
    paid: "Thanks! Your listing fee is paid.",
  };
  for (const k of ["ok", "stripe"]) { const v = qs[k]; if (v && msg[v]) o += `<p class="tctu-note ok">${esc(msg[v])}</p>`; }
  if (qs.err) o += `<p class="tctu-note warn">${esc(qs.err)}</p>`;
  if (qs.stripe === "error") o += `<p class="tctu-note warn">Stripe: ${esc(qs.msg || "something went wrong")}</p>`;
  const eid = Number(qs.e || qs.edit) || 0;
  const ev = eid ? await loadEvent(eid) : null;
  const { canManage } = await import("@/lib/tickets/core");
  if (eid && (!ev || !(await canManage(u.id, eid, u.staff)))) return `${o}<p class="tctu-note warn">You can only manage your own events.</p></div>`;
  o += await feeNotice(u, qs, ev);
  if (qs.new !== undefined || qs.edit) return `${o}${await eventForm(u, ev, qs)}</div>`;
  if (ev) return `${o}${qs.view === "checkin" ? await checkinView(ev) : await manageView(ev)}</div>`;

  const evs = await myEvents(u.id);
  o += `<header class="tctu-dh"><div><p class="kick">Tokunbo Events</p><h1>Organiser dashboard</h1><p>Create events, sell tickets, check people in and track sales.</p></div><a class="tctu-btn gold" href="${dash({ new: 1 })}">${I("plus")}Create event</a></header>`;
  o += await payoutCard(u.id, qs.stripe !== undefined);
  if (!evs.length) return `${o}<section class="tctu-card c"><h2>Your first event starts here</h2><p>Add your event details and tickets. It takes about five minutes. Free events can go up before you connect a payout account.</p><p><a class="tctu-btn green" href="${dash({ new: 1 })}">${I("plus")}Create your event</a> <a class="tctu-btn line" href="${SELL}">How it works</a></p></section></div>`;
  o += `<h2 class="tctu-h2">Your events</h2><div class="tctu-evs">`;
  for (const { wp } of evs) {
    const e = await loadEvent(wp);
    if (!e) continue;
    const s = await stats(wp), [cc, cl] = chip(e);
    let cap = e.types.filter((t) => t.active).reduce((a, t) => a + t.qty, 0);
    if (e.cap) cap = Math.min(cap, e.cap);
    const m = dash({ e: wp });
    o += `<article class="tctu-ev"><a class="im" href="${m}"${e.image ? ` style="background-image:url(${esc(e.image)})"` : ""}></a><div class="tx"><span class="tctu-chip ${cc}">${esc(cl)}</span><h3><a href="${m}">${esc(strip(e.title))}</a></h3><p>${I("cal")}${esc(when(e))}</p><div class="nums"><span><b>${s.tickets}</b>/${cap} tickets</span><span><b>${esc(money(s.gross, e.cur))}</b> sales</span></div><div class="pg"><i style="width:${cap ? Math.min(100, Math.round((s.tickets / cap) * 100)) : 0}%"></i></div></div><div class="ac"><a class="tctu-btn green sm" href="${m}">Manage</a><a class="tctu-btn line sm" href="${dash({ edit: wp })}">${I("edit")}Edit</a><a class="tctu-btn line sm" href="${esc(e.path)}" target="_blank" rel="noopener">${I("eye")}View</a></div></article>`;
  }
  return `${o}</div></div>`;
}

/* ----- create / edit form ----- */
type TRow = { id: string; name: string; price: string; qty: string; max: string; end: string; desc: string };
function ttRow(i: string | number, t: TRow, sold: number) {
  return `<div class="tctu-ttr"><input type="hidden" name="tt[${i}][id]" value="${esc(t.id)}"><div class="g5"><label class="tctu-f"><span>Ticket name <i>*</i></span><input name="tt[${i}][name]" value="${esc(t.name)}" maxlength="60" placeholder="e.g. Early bird, VIP, Table for 10"></label><label class="tctu-f"><span>Price</span><input name="tt[${i}][price]" value="${esc(t.price)}" inputmode="decimal" placeholder="Free"></label><label class="tctu-f"><span>Quantity <i>*</i></span><input type="number" name="tt[${i}][qty]" value="${esc(t.qty)}" min="${Math.max(1, sold)}"></label><label class="tctu-f"><span>Max per order</span><input type="number" name="tt[${i}][max]" value="${esc(t.max)}" min="1" max="50"></label><label class="tctu-f"><span>Sales end</span><input type="datetime-local" name="tt[${i}][end]" value="${esc(t.end)}"></label></div><label class="tctu-f"><span>Description (optional)</span><input name="tt[${i}][desc]" value="${esc(t.desc)}" maxlength="160" placeholder="What's included, e.g. front-row seat and a drink"></label>`
    + (sold ? `<small class="sold">${sold} sold</small>` : `<button type="button" class="rm" data-rm-tt aria-label="Remove ticket type">${I("x")}</button>`) + `</div>`;
}

async function eventForm(u: NonNullable<Viewer>, ev: TEvent | null, qs: Q): Promise<string> {
  const v: Record<string, string> = {
    title: "", desc: "", sdate: "", stime: "19:00", edate: "", etime: "23:00", tz: "America/Chicago", venue: "", address: "", city: "", region: "", zip: "", country: "United States", online: "0", online_url: "", cur: "usd", cap: "",
    refund: "Refunds up to 7 days before the event. No refunds after that, unless the event is cancelled.", host: u.name, cat: "", contact: u.email,
  };
  let types: TRow[] = [{ id: "", name: "General admission", price: "", qty: "100", max: "10", end: "", desc: "" }];
  const sold: Record<string, number> = {};
  if (ev) {
    const s = local(ev.starts_at, ev.tz), e = local(ev.ends_at, ev.tz);
    Object.assign(v, {
      title: strip(ev.title), desc: ev.desc.replace(/<\/p>\s*/g, "\n\n").replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").trim(),
      sdate: s.date, stime: s.time, edate: e.date, etime: e.time, tz: ev.tz, online: ev.online && !ev.venue_wp ? "1" : "0", online_url: ev.online_url, cur: ev.cur, cap: ev.cap ? String(ev.cap) : "", refund: ev.refund,
      host: ev.host, cat: ev.cat, contact: ev.contact, venue: ev.venue, address: ev.address, city: ev.city, region: ev.region, zip: ev.zip, country: ev.country || v.country,
    });
    types = ev.types.filter((t) => t.active).map((t) => {
      sold[String(t.id)] = t.sold;
      const l = t.end ? local(t.end, ev.tz) : null;
      return { id: String(t.id), name: t.name, price: t.price ? (t.price / 100).toFixed(2) : "", qty: String(t.qty), max: String(t.max), end: l ? `${l.date}T${l.time}` : "", desc: t.desc };
    });
    if (!types.length) types = [{ id: "", name: "", price: "", qty: "50", max: "10", end: "", desc: "" }];
  }
  // After a failed save, the form comes back with what was typed (WordPress kept it in a transient).
  let bad: string[] = [];
  if (qs.err) {
    const [row] = (await sql`delete from feed_cache where key = ${`tixform:${u.id}`} and updated_at > now() - interval '10 minutes' returning data`) as { data: { v: Record<string, string>; tt: TRow[]; bad: string[] } }[];
    const d = row?.data;
    if (d) {
      for (const k of Object.keys(v)) if (typeof d.v?.[k] === "string") v[k] = d.v[k]!;
      if (Array.isArray(d.tt) && d.tt.length) types = d.tt.map((t) => Object.assign({ id: "", name: "", price: "", qty: "1", max: "10", end: "", desc: "" }, t));
      bad = (d.bad ?? []).map((x) => String(x).replace(/[^a-z_]/g, ""));
    }
  }
  const anySold = Object.values(sold).some((n) => n > 0);
  const f = (label: string, html: string, req = false, help = "", cls = "") => `<label class="tctu-f ${cls}"><span>${esc(label)}${req ? " <i>*</i>" : ""}</span>${html}${help ? `<small>${esc(help)}</small>` : ""}</label>`;
  const inp = (n: string, type = "text", attr = "") => `<input type="${type}" name="${n}" value="${esc(v[n])}" ${attr}>`;
  const sel = (n: string, opts: [string, string][]) => `<select name="${n}">${opts.map(([k, l]) => `<option value="${esc(k)}"${v[n] === k ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  const eid = ev?.wp ?? 0;
  let o = `<header class="tctu-dh"><div><p class="kick"><a href="${DASH}">← Organiser dashboard</a></p><h1>${eid ? "Edit event" : "Create an event"}</h1></div></header>`;
  o += `<form class="tctu-form" method="post" enctype="multipart/form-data" action="${API}" novalidate data-bad="${esc(bad.join(","))}"><input type="hidden" name="action" value="tctx_event_save"><input type="hidden" name="eid" value="${eid}">`;
  o += `<section class="tctu-card"><h2><b>1</b>Basics</h2>${f("Event name", inp("title", "text", 'maxlength="140" required placeholder="e.g. Afrobeats Night London"'), true)}<div class="g2">${f("Category", sel("cat", [["", "Choose…"], ...CATS.map((c) => [c, c] as [string, string])]))}${f("Hosted by", inp("host", "text", 'maxlength="100"'), false, "Your name, brand, church or organisation")}</div>${f("Description", `<textarea name="desc" rows="7" required placeholder="What should people expect? Line-up, dress code, food, parking, age limits…">${esc(v.desc)}</textarea>`, true, "At least a few sentences. Blank lines start new paragraphs.")}${f("Contact email for attendees", inp("contact", "email"), false, "Included in ticket emails so attendees can reach you")}</section>`;
  o += `<section class="tctu-card"><h2><b>2</b>Photos</h2><div class="g2">${f("Cover photo", `${ev?.image ? `<img class="prev" src="${esc(ev.image)}" alt="">` : ""}<input type="file" name="photo" accept="image/jpeg,image/png,image/webp"${eid ? "" : " required"}>`, !eid, "Landscape works best, at least 1600 × 900. JPG, PNG or WebP up to 8 MB.")}${f("More photos (optional)", `<input type="file" name="gallery[]" accept="image/jpeg,image/png,image/webp" multiple>`, false, "Up to 6: the venue, past events, performers.")}</div></section>`;
  const tzs: [string, string][] = [...Object.entries(TZS), ...(TZS[v.tz!] ? [] : [[v.tz!, v.tz!] as [string, string]])];
  o += `<section class="tctu-card"><h2><b>3</b>Date and time</h2><div class="g4">${f("Starts", inp("sdate", "date", "required"), true)}${f("Start time", inp("stime", "time", "required"), true)}${f("Ends", inp("edate", "date"), false, "Leave blank if same day")}${f("End time", inp("etime", "time", "required"), true)}</div>${f("Time zone", sel("tz", tzs), true)}</section>`;
  o += `<section class="tctu-card"><h2><b>4</b>Location</h2><div class="tctu-seg"><label><input type="radio" name="online" value="0"${v.online !== "1" ? " checked" : ""}><span>${I("pin")}In person</span></label><label><input type="radio" name="online" value="1"${v.online === "1" ? " checked" : ""}><span>${I("globe")}Online</span></label></div>`
    + `<div class="loc-in">${f("Venue name", inp("venue", "text", 'maxlength="120"'), true)}${f("Street address", inp("address", "text", 'maxlength="160"'))}<div class="g4">${f("City", inp("city", "text", 'maxlength="80"'), true)}${f("State / region", inp("region", "text", 'maxlength="60"'))}${f("Postcode / ZIP", inp("zip", "text", 'maxlength="20"'))}${f("Country", inp("country", "text", 'maxlength="60"'), true)}</div></div>`
    + `<div class="loc-on">${f("Link to join", inp("online_url", "url", 'placeholder="https://zoom.us/… or YouTube, Teams, Meet"'), false, "Only shown to people with tickets, on their ticket page. You can add it later.")}</div></section>`;
  o += `<section class="tctu-card"><h2><b>5</b>Tickets</h2><div class="g2">${f("Currency", sel("cur", [["usd", "US dollar (US$)"], ["gbp", "British pound (£)"], ["cad", "Canadian dollar (CA$)"], ["aud", "Australian dollar (A$)"], ["eur", "Euro (€)"]]) + (anySold ? "<small>Currency can't be changed after tickets are sold.</small>" : ""))}${f("Total capacity (optional)", inp("cap", "number", 'min="0" placeholder="No limit"'), false, "Caps all ticket types together, e.g. the venue size")}</div><div class="tctu-tt" data-fee-pct="${FEE_PCT}">`;
  types.forEach((t, i) => { o += ttRow(i, t, sold[t.id] ?? 0); });
  o += `</div><template id="tctu-tt-tpl">${ttRow("__i__", { id: "", name: "", price: "", qty: "50", max: "10", end: "", desc: "" }, 0)}</template><button type="button" class="tctu-btn line sm" data-add-tt>${I("plus")}Add a ticket type</button><p class="tctu-fine">Leave the price empty for a free ticket. Buyers pay a ${pct()}% + ${(FEE_FIXED / 100).toFixed(2)} service fee on top of paid tickets. You receive the full ticket price.</p>${f("Refund policy", `<textarea name="refund" rows="2" maxlength="600">${esc(v.refund)}</textarea>`, false, "Shown next to your tickets. If you cancel the event, everyone is refunded in full.")}</section>`;
  const org = await orgOf(u.id);
  const approved = u.staff || (org ? await orgApproved(org.id) : false);
  const isDraft = !ev || ev.publication === "draft";
  o += `<div class="tctu-bar"><p class="tctu-msg" role="alert"></p>${isDraft ? `<button type="submit" name="draft" value="1" class="tctu-btn line">Save draft</button>` : ""}<button type="submit" class="tctu-btn green">${ev && !isDraft ? "Save changes" : approved ? "Publish event" : "Submit for review"}</button></div>`;
  return `${o}</form>`;
}

/* ----- manage one event (the classic view) ----- */
type ORow = { id: number; state: string; payment_state: string; buyer_name: string; buyer_email: string; buyer_user_id: string | null; subtotal_minor: number; created_at: string; items: string; holders: string };
async function orders(wp: number) {
  return (await sql`select o.id::int, o.state, o.payment_state, o.buyer_name, o.buyer_email, o.buyer_user_id, o.subtotal_minor, o.created_at,
      coalesce((select string_agg(i.qty || ' × ' || t.name, ', ' order by t.sort, t.id) from ticket_order_items i join ticket_types t on t.id = i.ticket_type_id where i.order_id = o.id), '') items,
      coalesce((select string_agg(k.holder_name || case when k.checked_in_at is not null then ' ✓' else '' end, ', ' order by k.id) from tickets k where k.order_id = o.id and k.holder_name <> ''), '') holders
    from ticket_orders o where o.event_wp_id = ${wp} and (o.state = 'confirmed' or o.payment_state = 'refunded') order by o.id desc limit 500`) as ORow[];
}

async function manageView(e: TEvent): Promise<string> {
  const s = await stats(e.wp), [cc, cl] = chip(e), cur = e.cur, title = strip(e.title), link = siteOrigin() + e.path;
  let o = `<header class="tctu-dh"><div><p class="kick"><a href="${DASH}">← Organiser dashboard</a></p><h1>${esc(title)}</h1><p><span class="tctu-chip ${cc}">${esc(cl)}</span> ${esc(when(e))}${where(e) ? ` · ${esc(where(e))}` : ""}</p></div><div class="acts"><a class="tctu-btn gold" href="${dash({ e: e.wp, view: "checkin" })}">${I("scan")}Check in</a><a class="tctu-btn line" href="${dash({ edit: e.wp })}">${I("edit")}Edit</a><a class="tctu-btn line" href="${esc(e.path)}" target="_blank" rel="noopener">${I("eye")}View page</a></div></header>`;
  if (live(e) && !cancelled(e)) o += `<div class="tctu-share"><span>Share your event:</span><input readonly value="${esc(link)}" onclick="this.select()"><button type="button" class="tctu-btn line sm" data-copy="${esc(link)}">Copy link</button><a class="tctu-btn line sm" href="https://wa.me/?text=${encodeURIComponent(`${title} ${link}`)}" target="_blank" rel="noopener">WhatsApp</a></div>`;
  o += `<div class="tctu-kpi"><div><b>${s.tickets}</b><small>Tickets issued</small></div><div><b>${s.in}</b><small>Checked in</small></div><div><b>${esc(money(s.gross, cur))}</b><small>Ticket sales</small></div><div><b>${esc(money(s.paid_out, cur))}</b><small>Paid out</small></div></div>`;
  o += `<section class="tctu-card"><h2>${I("tix")}Ticket types</h2><table class="tctu-tbl"><thead><tr><th>Ticket</th><th>Price</th><th>Sold</th><th>Left</th><th>Sales end</th></tr></thead><tbody>`;
  for (const t of e.types) o += `<tr><td>${esc(t.name)}${t.active ? "" : " <small>(removed)</small>"}</td><td>${t.price ? esc(money(t.price, cur)) : "Free"}</td><td>${t.sold}</td><td>${left(e, t)}</td><td>${t.end ? esc(mdhm(t.end, e.tz)) : "When the event starts"}</td></tr>`;
  o += `</tbody></table></section>`;
  const os = await orders(e.wp);
  o += `<section class="tctu-card"><div class="tctu-ch"><h2>${I("ppl")}Attendees &amp; orders</h2>${os.length ? `<a class="tctu-btn line sm" href="${API}csv/?e=${e.wp}">${I("dl")}Download CSV</a>` : ""}</div>`;
  if (!os.length) o += `<p class="tctu-mt">No orders yet. Share your event link to start selling.</p>`;
  else {
    o += `<div class="tctu-scroll"><table class="tctu-tbl"><thead><tr><th>Order</th><th>Buyer</th><th>Tickets</th><th>Paid</th><th>Status</th><th></th></tr></thead><tbody>`;
    for (const x of os) {
      const st = ostate(x), canRefund = st === "paid" || st === "free";
      o += `<tr><td>#${x.id}<br><small>${esc(tzAt(x.created_at, e.tz, { month: "short", day: "numeric" }))}</small></td><td>${esc(x.buyer_name)}<br><small>${esc(x.buyer_email)}</small></td><td>${esc(x.items)}${x.holders ? `<br><small>${esc(x.holders)}</small>` : ""}</td><td>${esc(money(x.subtotal_minor, cur))}</td><td>${esc(ucf(st))}</td><td>`
        + (canRefund ? `<form method="post" action="${API}" onsubmit="return confirm('${st === "free" ? "Cancel this registration?" : "Refund this order? The buyer gets the ticket price back."}')"><input type="hidden" name="action" value="tctx_refund"><input type="hidden" name="o" value="${x.id}"><button class="tctu-link">${st === "free" ? "Cancel" : "Refund"}</button></form>` : "") + `</td></tr>`;
    }
    o += `</tbody></table></div>`;
  }
  o += `</section>`;
  if (os.length && !cancelled(e)) {
    const buyers = new Set(os.filter((x) => ostate(x) !== "refunded" && x.state === "confirmed").map((x) => x.buyer_email.toLowerCase())).size;
    o += `<section class="tctu-card"><h2>${I("mail")}Message your attendees</h2><form method="post" action="${API}"><input type="hidden" name="action" value="tctx_email"><input type="hidden" name="e" value="${e.wp}"><label class="tctu-f"><span>Subject</span><input name="subject" maxlength="120" required placeholder="e.g. Parking info for Saturday"></label><label class="tctu-f"><span>Message</span><textarea name="message" rows="4" maxlength="3000" required></textarea><small>Sent by email to everyone with a ticket. Replies go to your contact email. Up to 3 messages a day.</small></label><button class="tctu-btn green sm">${I("mail")}Send to ${buyers} buyers</button></form></section>`;
  }
  if (!cancelled(e) && !ended(e)) o += `<section class="tctu-card danger"><h2>Cancel event</h2><p>Cancelling refunds every paid order in full (including fees) and emails your attendees. This can't be undone.</p><form method="post" action="${API}" onsubmit="return confirm('Cancel this event and refund everyone?')"><input type="hidden" name="action" value="tctx_cancel"><input type="hidden" name="e" value="${e.wp}"><button class="tctu-btn red sm">Cancel event and refund everyone</button></form></section>`;
  return o;
}

/* ----- check-in screen (design v2) ----- */
const initials = (n: string) => { const p = n.trim().split(/\s+/); return ((p[0]?.[0] ?? "?") + (p.length > 1 ? p[p.length - 1]![0] : "")).toUpperCase(); };
const hue = (n: string) => { let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 5; };

async function checkinView(e: TEvent): Promise<string> {
  const i = info(e), s = await stats(e.wp), remaining = Math.max(0, s.tickets - s.in);
  const order = e.types.map((t) => t.id);
  const recent = (await sql`select k.holder_name, k.checked_in_at, k.ticket_type_id::int type_id, t.name type_name, o.buyer_email from tickets k join ticket_types t on t.id = k.ticket_type_id
      join ticket_orders o on o.id = k.order_id where k.event_wp_id = ${e.wp} and k.checked_in_at is not null order by k.checked_in_at desc limit 60`) as { holder_name: string; checked_in_at: string; type_id: number; type_name: string; buyer_email: string }[];
  const cls = (id: number) => ["g", "y", "r", "p", "b"][Math.max(0, order.indexOf(id)) % 5];
  const tm = (at: string) => new Intl.DateTimeFormat("en-US", { timeZone: e.tz, hour: "numeric", minute: "2-digit" }).format(new Date(at));
  let o = `<div class="tctv tctv-ci" data-e="${e.wp}">`;
  o += `<section class="tctv-hero"${i.img ? ` style="--bg:url(${esc(i.img)})"` : ""}><div class="tx"><a class="bk" href="${dash({ e: e.wp })}">${V("back")}Back to Event</a><h1>${esc(i.title)}</h1><p class="meta"><span>${V("cal")}${esc(i.date)}</span><span>${V("clock")}${esc(i.time)}</span>${i.short ? `<span>${V("pin")}${esc(i.short)}</span>` : ""}</p></div><p class="script" style="font-family:'Great Vibes',cursive!important;font-weight:400!important">Music<br>People<br>Culture</p></section>`;
  o += `<div class="tctv-g"><div class="tctv-main"><section class="tctv-card tctv-ck"><div class="hd"><div><h2>Check In</h2><p>Scan attendee ticket or enter code to check in.</p></div><div class="cnt"><b><span data-in>${s.in}</span> / <span data-tot>${s.tickets}</span></b><small>checked in</small></div></div>`;
  o += `<div class="tctv-seg" role="tablist"><button type="button" class="on" data-mode="all">Check In</button><button type="button" data-mode="scan">QR Scanner</button><button type="button" data-mode="code">Manual Entry</button></div>`;
  o += `<div class="tctv-scan"><button type="button" class="tctv-scanbox" data-cam><span class="ic">${V("scan", "2")}</span><b>Start camera scanner</b><small>Scan the attendee's QR code on their ticket</small></button><div id="tctu-reader" hidden></div><button type="button" class="tctv-stop" data-stop hidden>Stop camera</button></div>`;
  o += `<div class="tctv-or"><span>OR</span></div><form class="tctv-code"><label>${V("search")}<input name="code" placeholder="Enter ticket code, e.g. AB12-CD34" autocomplete="off" autocapitalize="characters" aria-label="Ticket code"></label><button class="tctv-btn green">Check In ${V("arrow")}</button></form><div class="tctv-flash" aria-live="polite"></div></section>`;
  o += `<section class="tctv-recent"><div class="hd"><h2>Recent Check-Ins</h2>${recent.length > 6 ? `<button type="button" class="tctv-link" data-all>View all ${V("arrow")}</button>` : ""}</div><ul data-list>`;
  if (!recent.length) o += `<li class="empty" data-empty>No one checked in yet. Scanned guests appear here.</li>`;
  recent.forEach((r, n) => {
    o += `<li${n >= 6 ? ' class="more" hidden' : ""}><span class="tctv-av c${hue(r.holder_name)}">${esc(initials(r.holder_name))}</span><span class="who"><b>${esc(r.holder_name)}</b><small>${esc(r.buyer_email)}</small></span><span class="pill ${cls(r.type_id)}">${esc(r.type_name)}</span><span class="tm">${esc(tm(r.checked_in_at))}</span><span class="ok">${V("check", "2")}Checked In</span></li>`;
  });
  o += `</ul></section></div>`;
  o += `<aside class="tctv-side"><div class="tctv-poster"${i.img ? ` style="background-image:url(${esc(i.img)})"` : ""}><span class="dt"><small>${esc(i.mon.toUpperCase())}</small><b>${esc(i.day)}</b><small>${esc(i.dow.toUpperCase())}</small></span>${i.img ? "" : `<b class="pt">${esc(i.title)}</b>`}</div><ul class="tctv-facts"><li>${V("cal")}${esc(i.date)}</li><li>${V("clock")}${esc(i.time)}</li>${i.short ? `<li>${V("pin")}${esc(i.venue ? `${i.venue}, ${i.short}` : i.short)}</li>` : ""}</ul><a class="tctv-btn line full" href="${esc(i.url)}" target="_blank" rel="noopener">View Event Details ${V("ext")}</a>`;
  o += `<section class="tctv-card tctv-sum"><h3>Check-In Summary</h3><ul><li><span class="ic g">${V("ppl")}</span><b data-in>${s.in}</b><small>Checked In</small></li><li><span class="ic">${V("ppl")}</span><b data-left>${remaining}</b><small>Remaining</small></li><li><span class="ic">${V("ppl2")}</span><b data-tot>${s.tickets}</b><small>Total Attendees</small></li></ul></section>`;
  o += `<div class="tctv-bad" data-bad hidden><span class="ic">${V("warn", "2")}</span><div><b>Invalid Ticket</b><p data-badmsg></p></div></div></aside></div>`;
  return `${o}</div>`;
}

/* ======================= Buyer: My tickets ======================= */
export async function myTickets(u: Viewer, qs: Q): Promise<string> {
  const oid = Number(qs.o) || 0;
  if (oid) {
    const [x] = (await sql`select buyer_user_id, access_key from ticket_orders where id = ${oid}`) as { buyer_user_id: string | null; access_key: string }[];
    if (x && ((qs.k && qs.k === x.access_key) || (u && x.buyer_user_id === u.id))) return orderView(oid, qs);
  }
  if (!u) return `<div class="tctu"><section class="tctu-card c"><h2>My tickets</h2><p>Sign in to see your tickets.</p><p><a class="tctu-btn green" href="${esc(signin(MY))}">Sign in</a></p></section></div>`;
  const os = (await sql`select o.id::int, o.event_wp_id::int wp, o.state, o.payment_state, o.access_key, (select count(*) from tickets k where k.order_id = o.id)::int n
    from ticket_orders o where o.buyer_user_id = ${u.id} and (o.state in ('confirmed','cancelled') or o.payment_state = 'refunded') order by o.id desc limit 100`) as { id: number; wp: number; state: string; payment_state: string; access_key: string; n: number }[];
  let o = `<div class="tctu"><header class="tctu-dh"><div><p class="kick">Tokunbo Events</p><h1>My tickets</h1></div><a class="tctu-btn line" href="/events/">Find events</a></header>`;
  if (!os.length) return `${o}<section class="tctu-card c"><p>No tickets yet. When you register or buy tickets, they show up here.</p><p><a class="tctu-btn green" href="/events/">Browse events</a></p></section></div>`;
  const up: string[] = [], past: string[] = [];
  const rows: { s: number; html: string; past: boolean }[] = [];
  for (const x of os) {
    const e = await loadEvent(x.wp);
    if (!e) continue;
    const st = ostate(x);
    const html = `<a class="tctu-ev tk" href="${esc(q(MY, { o: x.id, k: x.access_key }))}"><span class="im"${e.image ? ` style="background-image:url(${esc(e.image)})"` : ""}></span><span class="tx">${st === "refunded" || st === "cancelled" ? `<span class="tctu-chip x">${esc(ucf(st))}</span>` : ""}<h3>${esc(strip(e.title))}</h3><p>${I("cal")}${esc(when(e))}</p><p>${I("pin")}${esc(where(e))}</p><p class="n">${I("tix")}${x.n} ticket${x.n === 1 ? "" : "s"}</p></span></a>`;
    rows.push({ s: e.starts_at ? new Date(e.starts_at).getTime() : 0, html, past: ended(e) });
  }
  rows.filter((r) => !r.past).sort((a, b) => a.s - b.s).forEach((r) => up.push(r.html));
  rows.filter((r) => r.past).slice(0, 20).forEach((r) => past.push(r.html));
  o += `<h2 class="tctu-h2">Upcoming</h2>${up.length ? `<div class="tctu-evs">${up.join("")}</div>` : `<p class="tctu-mt">No upcoming events.</p>`}`;
  if (past.length) o += `<h2 class="tctu-h2">Past</h2><div class="tctu-evs past">${past.join("")}</div>`;
  return `${o}</div>`;
}

async function orderView(oid: number, qs: Q): Promise<string> {
  const [x] = (await sql`select o.event_wp_id::int wp, o.state, o.payment_state, o.currency, o.subtotal_minor, o.buyer_fee_minor, o.total_minor, o.access_key from ticket_orders o where o.id = ${oid}`) as
    { wp: number; state: string; payment_state: string; currency: string; subtotal_minor: number; buyer_fee_minor: number; total_minor: number; access_key: string }[];
  const e = (await loadEvent(x!.wp))!;
  const i = info(e), st = ostate(x!), canc = cancelled(e);
  const ok = (st === "paid" || st === "free") && !canc;
  const h1 = st === "pending" ? "Almost there…" : ok ? (st === "free" ? "You're Registered!" : "You're Confirmed!") : canc ? "Event Cancelled" : `Order ${ucf(st)}`;
  const sub = st === "pending" ? "We're confirming your payment. This page updates within a few minutes." : ok ? `Your ticket is ready. We can't wait to see you at ${i.title}.` : canc ? "The organiser cancelled this event. Paid orders are refunded in full." : `This order was ${st}.`;
  let o = `<div class="tctv tctv-conf">`;
  if (qs.new && ok) o += `<p class="tctv-note ok">${st === "free" ? "You're registered!" : "Payment received. You're going!"} We've emailed your tickets too.</p>`;
  o += `<section class="tctv-hero conf"${i.img ? ` style="--bg:url(${esc(i.img)})"` : ""}><div class="tx"><p class="kick">Music · People · Culture · Community</p><h1>${ok ? esc(h1).replace(/(Confirmed!|Registered!)/, "<em>$1</em>") : esc(h1)}</h1><p class="lead">${esc(sub)}</p><i class="rule"></i></div><p class="script${i.title.length > 26 ? " long" : ""}" style="font-family:'Great Vibes',cursive!important;font-weight:400!important">${esc(i.title)}</p></section>`;
  if (st === "pending") return `${o}<p class="tctv-note">Your tickets will also be emailed to you.</p><script>setTimeout(function(){location.reload()},15000)</script></div>`;
  if (ok && e.online && e.online_url) o += `<p class="tctv-note ok">${V("globe")}<span>Online event. Join here: <a href="${esc(e.online_url)}" target="_blank" rel="noopener">${esc(e.online_url)}</a></span></p>`;
  const tix = (await sql`select k.credential, k.holder_name, k.checked_in_at, t.name type_name from tickets k join ticket_types t on t.id = k.ticket_type_id where k.order_id = ${oid} order by k.ticket_type_id, k.seq`) as { credential: string; holder_name: string; checked_in_at: string | null; type_name: string }[];
  tix.forEach((t, n) => {
    const code = shortCode(t.credential);
    o += `<section class="tctv-card tctv-tk"><div class="l"><p class="kick2">Event Confirmation${tix.length > 1 ? ` · Ticket ${n + 1} of ${tix.length}` : ""}</p><h2>${esc(i.title)}</h2>${i.host ? `<p class="by">Hosted by ${esc(i.host)}</p>` : ""}<dl>`
      + `<div>${V("cal")}<dt>Date</dt><dd>${esc(i.date)}</dd></div><div>${V("clock")}<dt>Time</dt><dd>${esc(i.time + (i.tz ? ` (${i.tz})` : ""))}</dd></div>`
      + `<div class="w">${V("pin")}<dt>Location</dt><dd>${i.online ? "Online event" : esc(i.venue) + (i.addr ? `<small>${esc(i.addr)}</small>` : "")}</dd></div>`
      + `<div>${V("tix")}<dt>Ticket Type</dt><dd>${esc(t.type_name)}</dd></div><div>${V("user")}<dt>Attendee Name</dt><dd>${esc(t.holder_name)}</dd></div>`
      + `<div class="w">${V("hash")}<dt>Order / Reference No.</dt><dd>TC-${oid}-${n + 1}</dd></div></dl></div>`
      + `<div class="r"><p class="kick3">Your Event Ticket</p><div class="qrw"><div class="qr" data-qr="TC-${esc(code)}"></div></div><p class="code">${esc(code)}</p>${t.checked_in_at ? `<span class="tctv-in">${V("check", "2")}Checked in ${esc(mdhm(t.checked_in_at, e.tz))}</span>` : `<p class="hint">This QR code will be scanned at check-in. Please keep it handy (on your phone or a printout).</p>`}<i class="rule"></i></div></section>`;
  });
  if (ok) {
    const cl = calLinks(i, oid, x!.access_key), sh = shareLinks(i);
    o += `<section class="tctv-band cal"><div class="lb">${V("cal")}<b>Add to<br>Calendar</b></div><div class="bt"><a href="${esc(cl.google)}" target="_blank" rel="noopener">${B("google")}Google Calendar</a><a href="${esc(cl.apple)}">${B("apple")}Apple Calendar</a><a href="${esc(cl.outlook)}" target="_blank" rel="noopener">${B("outlook")}Outlook Calendar</a></div></section>`;
    o += `<section class="tctv-band share"><div class="lb">${V("share")}<b>Share<br>this event</b></div><p class="mid">Bring your people!<br>Spread the vibe.</p><div class="bt"><a class="wa" href="${esc(sh.whatsapp)}" target="_blank" rel="noopener">${B("whatsapp")}WhatsApp</a><a class="fb" href="${esc(sh.facebook)}" target="_blank" rel="noopener">${B("facebook")}Facebook</a><a class="xx" href="${esc(sh.x)}" target="_blank" rel="noopener">${B("x")}X</a><a class="em" href="${esc(sh.email)}">${V("mail")}Email</a><button type="button" class="cp" data-copy="${esc(siteOrigin() + i.url)}">${V("link")}<span>Copy Link</span></button></div></section>`;
    o += `<section class="tctv-band help"><div class="lb">${V("bulb")}<b>Helpful<br>Event Details</b><small>A few things to know before you go.</small></div><div class="hp"><div>${V("bag")}<span><b>What to bring</b>${i.online ? "A good connection and the join link above." : "Your ticket (QR code) and a valid ID if the event has age limits."}</span></div><div>${V("clock")}<span><b>${i.online ? "Join early" : "Arrive early"}</b>${i.online ? "Log in a few minutes before the start time." : "Arriving 30 minutes early helps check-in go smoothly."}</span></div><div>${V("mega")}<span><b>Stay updated</b>The organiser will email you any changes.${i.contact ? ` Questions? <a href="mailto:${esc(i.contact)}">Email the organiser</a>.` : ""}</span></div></div></section>`;
  }
  o += `<div class="tctv-acts"><a class="tctv-btn dark" href="${esc(i.url)}">View Event Details ${V("arrow")}</a><a class="tctv-btn line" href="${MY}">Manage Booking</a><button type="button" class="tctv-btn line" onclick="window.print()">${V("print")}Print tickets</button></div>`;
  if (st === "paid") o += `<p class="tctv-fine">Paid ${esc(money(x!.total_minor, x!.currency))} (tickets ${esc(money(x!.subtotal_minor, x!.currency))} + service fee ${esc(money(x!.buyer_fee_minor, x!.currency))}).${e.refund ? ` Refund policy: ${esc(e.refund)}` : ""}</p>`;
  return `${o}</div>`;
}

export { ticketed };
