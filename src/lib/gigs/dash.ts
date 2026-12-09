import "server-only";
import { sql } from "@/lib/db";
import { users } from "@/lib/members/core";
import { profileOf } from "@/lib/write/core";
import {
  CATS, CURS, CARE, DELIVERY, RESP, DAYS, WHERE, RADIUS, COUNTRY_NAMES, PAYOUT_COUNTRIES, LIST, MANAGE, TZ, esc, money, q, gigUrl, opts, userGigs, limitOf, isPro, hasBiz, freeLeft,
  acctState, gigById, bookingsAs, ordersFor, wpDate, today, whenText, gcal, feedUrl, bgc, sellerPage, sellerUrl, profileUrl, sellerRating, reviewsOfSeller, kses, toGig, GIG_SELECT,
  type Gig, type Opts, type Booking,
} from "@/lib/gigs/core";
import { ic, wic, bic, uic, badge, share, safetyNote, reviewItem, sellerSum, summary, autop, trimWords, card, HERO, type Viewer, type Params } from "@/lib/gigs/ui";

/* My Gigs (235 tc_gig_dash) with the Create Your Gig wizard (240), video-call options (250), care note (251) and free gigs (252);
   the account calendar panel (250); the gigs block and tile (235); the seller page (253 + 254). */

const one = (p: Params, k: string) => { const v = p[k]; return Array.isArray(v) ? v[0] ?? "" : v ?? ""; };
const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9_-]/g, "");
const sel = (a: unknown, b: unknown) => (String(a) === String(b) ? ' selected="selected"' : "");
const chk = (on: boolean) => (on ? ' checked="checked"' : "");
const priceIn = (c: number) => (c ? (c / 100).toFixed(2).replace(/0+$/, "").replace(/\.$/, "") : "");
const API = "/api/gigs/";
const feeTxt = (o: Opts) => money(o.fee);

const MSGS: Record<string, [string, string]> = {
  saved: ["ok", "Gig saved."], removed: ["ok", "Gig removed."], feecancel: ["warn", "Your gig is saved as a draft. Pay the listing fee to put it live."], limit: ["warn", "You have reached your gig limit."],
  title: ["warn", "Please give your gig a title between 5 and 90 characters."], desc: ["warn", "Please describe your gig in at least 40 characters."], price: ["warn", "Each option needs a price between 5 and 50,000."],
  agree: ["warn", "Please agree to the gig fees to continue."], nopay: ["warn", "Online payment is unavailable right now. Your gig is saved as a draft; please try again shortly."], expired: ["warn", "That form expired. Please try again."],
  denied: ["warn", "You can only edit your own gigs."], save: ["warn", "Could not save. Please try again."], completed: ["ok", "Booking marked as completed."], cancelled: ["ok", "Booking cancelled and refunded in full."],
  refundfail: ["warn", "The refund could not be made: "], stripe: ["warn", "Payout setup could not start: "],
};

function gate(max: number, biz: boolean, pro: boolean, o: Opts) {
  return `<div class="tcg-gate"><h3>You have reached ${max} gigs</h3><p>Members can list up to ${max} gigs. To list more, set up your business on Tokunbo Central:</p><ol><li class="${biz ? "done" : ""}">${ic(biz ? "check" : "briefcase")}<span><b>Create a business profile</b><small>${biz ? "Done." : "Add your business to the directory, or claim its listing."}</small></span>${biz ? "" : '<a class="tcg-btn line" href="/list-your-business/">Add your business</a>'}</li><li class="${pro ? "done" : ""}">${ic(pro ? "check" : "shield")}<span><b>Subscribe to Business Pro</b><small>${pro ? "Active." : "Lets you list more gigs."}</small></span>${pro ? "" : `<a class="tcg-btn bur" href="/community/services/upgrade/">${biz ? "Start Business Pro" : "See Business Pro"}</a>`}</li></ol></div>`;
  void o;
}

/* ---------- Create Your Gig wizard (240) ---------- */
async function wizard(u: NonNullable<Viewer>, g: Gig | null, note: string, o: Opts) {
  const m = g?.meta ?? {};
  const pk = g?.pk ?? [];
  const short = m.short ?? (g ? trimChars(g.description, 200) : "");
  const where = m.where ?? (g ? (g.mode === "online" ? "online" : "client") : "online");
  let city = m.city ?? "", country = m.country ?? "";
  const state = m.state ?? "";
  if (!country || (!city && !g)) {
    const [s] = (await sql`select location from member_settings where user_id = ${u.id}`) as { location: string }[];
    const parts = String(s?.location ?? "").split(",").map((x) => x.trim()).filter(Boolean);
    if (!country && parts.length > 1) country = parts[parts.length - 1]!;
    if (!city && !g && parts.length) city = parts[0]!;
  }
  if (!city && g && g.loc) city = g.loc;
  const tags = m.tags ?? [], days = m.days ?? ["mon", "tue", "wed", "thu", "fri"], gal = m.gallery ?? [];
  const cover = g?.cover ?? "", paid = Boolean(g?.paid), cur = g?.currency ?? "usd", cat = g?.category ?? "";
  const fee = o.fee / 100, pct = o.pct, feeS = feeTxt(o);
  let h = `<div id="tcgw" data-new="${g ? 0 : 1}" data-fee="${esc(fee)}" data-pct="${esc(pct)}" data-curs="${esc(JSON.stringify(CURS))}" data-cats="${esc(JSON.stringify(CATS))}">`;
  h += `<header class="tcgw-hero"><div class="tcgw-hl"><h1>${g ? "Edit Your <span>Gig</span>" : "Create Your <span>Gig</span>"}</h1><p>Turn your skills into opportunities. Offer your services to Africans around the world.</p></div>`;
  h += `<ul class="tcgw-hb"><li>${wic("globe")}Reach a global audience</li><li>${wic("chart")}Showcase your expertise</li><li>${wic("users")}Get paid for your skills</li></ul>`;
  h += '<div class="tcgw-hi" style="background-image:url(/wp-content/uploads/2026/10/tokunbo-promote-video.jpg)" aria-hidden="true"><span>Different Stories<br>Same Roots<br>Brighter Futures</span></div></header>';
  const steps = [["Basic Info", "Tell us about your service"], ["Pricing & Packages", "Set your rates"], ["Gallery", "Add photos or videos"], ["Availability", "Set your location & schedule"], ["Preview & Publish", "Review and go live"]];
  h += '<div class="tcgw-sheet"><ol class="tcgw-steps">';
  steps.forEach((s, i) => { h += `<li data-go="${i}"${i === 0 ? ' class="on"' : ""}><b>${i + 1}</b><span><strong>${esc(s[0])}</strong><small>${esc(s[1])}</small></span></li>`; });
  h += `</ol>${note ? `<div class="tcgw-note">${note}</div>` : ""}<p class="tcgw-draftmsg" hidden></p><div class="tcgw-grid"><div class="tcgw-main">`;
  h += `<form id="tcgw-form" method="post" enctype="multipart/form-data" action="${API}" novalidate><input type="hidden" name="action" value="tcg_save"><input type="hidden" name="gid" value="${g ? g.id : 0}"><input type="hidden" name="tcgw" value="1"><textarea name="desc" hidden></textarea><input type="hidden" name="mode" value=""><input type="hidden" name="loc" value="">`;
  // step 1
  h += '<section class="tcgw-pane on" data-step="0"><div class="tcgw-ph"><h2>Service Details</h2><p><i>*</i> Required fields</p></div>';
  h += `<div class="tcgw-r2"><label class="tcgw-f"><span>Service Title <i>*</i></span><input name="title" maxlength="90" data-count="90" required value="${esc(g?.title ?? "")}" placeholder="e.g. Professional Event Photography"><small class="cnt">0/90</small></label>`;
  h += `<label class="tcgw-f"><span>Category <i>*</i></span><span class="sel">${wic("cam")}<select name="cat" required><option value="">Choose a category</option>`;
  for (const [k, l] of Object.entries(CATS)) h += `<option value="${esc(k)}"${sel(cat, k)}>${esc(l)}</option>`;
  h += "</select></span></label></div>";
  h += `<label class="tcgw-f"><span>Short Description <i>*</i></span><textarea name="tcgw_short" rows="2" maxlength="200" data-count="200" required placeholder="Write a short and clear description of your service. This will appear in search results.">${esc(short)}</textarea><small class="cnt">0/200</small></label>`;
  h += `<div class="tcgw-f"><span>What You’ll Provide <i>*</i></span><div class="tcgw-ed"><div class="tb" role="toolbar" aria-label="Formatting"><button type="button" data-cmd="bold" aria-label="Bold"><b>B</b></button><button type="button" data-cmd="italic" aria-label="Italic"><i>I</i></button><button type="button" data-cmd="insertUnorderedList" aria-label="Bulleted list">&#8226;&#8801;</button><button type="button" data-cmd="insertOrderedList" aria-label="Numbered list">1&#8801;</button><button type="button" data-cmd="createLink" aria-label="Add link">&#128279;</button></div><div class="ce" contenteditable="true" role="textbox" aria-multiline="true" data-ph="Describe your service in detail. What do you offer? What can clients expect? Include any special features or what makes your service unique.">${kses(m.provide ?? "", true)}</div></div><textarea name="tcgw_provide" hidden></textarea></div>`;
  h += '<div class="tcgw-f"><span>Service Location <i>*</i></span><div class="tcgw-where">';
  for (const [k, w] of Object.entries(WHERE)) h += `<label class="w"><input type="radio" name="tcgw_where" value="${k}"${chk(where === k)}>${wic(w[2])}<span><b>${esc(w[0])}</b><small>${esc(w[1])}</small></span></label>`;
  h += `</div></div><div class="tcgw-r3"><label class="tcgw-f"><span>City <i>*</i></span><input name="tcgw_city" maxlength="60" value="${esc(city)}" placeholder="e.g. Dallas" autocomplete="address-level2"></label><label class="tcgw-f"><span>State/Region <i>*</i></span><input name="tcgw_state" maxlength="60" value="${esc(state)}" placeholder="e.g. Texas" autocomplete="address-level1"></label>`;
  h += '<label class="tcgw-f"><span>Country <i>*</i></span><select name="tcgw_country"><option value="">Choose a country</option>';
  for (const c of COUNTRY_NAMES) h += `<option${sel(country, c)}>${esc(c)}</option>`;
  h += "</select></label></div>";
  h += `<div class="tcgw-r2"><label class="tcgw-f"><span>Delivery Time <i>*</i></span><span class="sel">${wic("clock")}<select name="tcgw_delivery" required><option value="">e.g. 3–5 days</option>`;
  for (const [k, l] of Object.entries(DELIVERY)) h += `<option value="${esc(k)}"${sel(m.delivery ?? "", k)}>${esc(l)}</option>`;
  h += `</select></span></label><div class="tcgw-f"><span>Tags</span><div class="tcgw-tags">${wic("tag")}<span class="chips"></span><input type="text" data-tag placeholder="Add tags (e.g. photography, events, wedding, portrait)" maxlength="30"></div><input type="hidden" name="tcgw_tags" value="${esc(tags.join(","))}"><small class="hint">Add up to 10 relevant tags to help people find your gig.</small></div></div>`;
  h += `<div class="tcgw-act"><button type="button" class="tcgw-btn line" data-draft>${wic("save")}Save Draft</button><button type="button" class="tcgw-btn" data-next>Continue to Pricing ${wic("arr")}</button></div></section>`;
  // step 2
  h += '<section class="tcgw-pane" data-step="1"><div class="tcgw-ph"><h2>Pricing &amp; Packages</h2><p>Add up to 3 options. Only the first is required.</p></div><label class="tcgw-f tcgw-cur"><span>Currency</span><select name="cur">';
  for (const [k, s] of Object.entries(CURS)) h += `<option value="${esc(k)}"${sel(cur, k)}>${k.toUpperCase()} (${esc(s)})</option>`;
  h += '</select></label><div class="tcgw-pks">';
  ["Basic", "Standard", "Premium"].forEach((nm, i) => {
    const p = pk[i] ?? { n: "", p: 0, d: 0, x: "" };
    h += `<div class="pk${i === 1 ? " mid" : ""}"><p class="pkh">${esc(nm)}${i ? " <em>optional</em>" : ' <em class="req">required</em>'}</p><label class="tcgw-f"><span>Package name</span><input name="pn[]" maxlength="40" placeholder="${esc(nm)}" value="${esc(p.n)}"></label><label class="tcgw-f"><span>Price${i ? "" : " <i>*</i>"}</span><span class="money"><b data-cursym>$</b><input name="pp[]" inputmode="decimal" placeholder="${["50", "150", "300"][i]}" value="${esc(priceIn(p.p))}"${i ? "" : " required"}></span></label><label class="tcgw-f"><span>Delivery (days)</span><input name="pd[]" type="number" min="0" max="365" placeholder="e.g. 3" value="${esc(p.d || "")}"></label><label class="tcgw-f"><span>What’s included</span><textarea name="px[]" rows="3" maxlength="160" placeholder="e.g. 2 hours of coverage, 50 edited photos">${esc(p.x)}</textarea></label></div>`;
  });
  h += `</div><div class="tcgw-fees">${wic("info")}<div><b>How gig fees work</b><ul>${g && paid ? "" : `<li><b>${esc(feeS)} one-time listing fee</b> for this gig, paid by card when you publish. It isn’t refundable.</li>`}<li><b>${esc(pct)}% service fee on each booking</b>, taken from the booking before payout, so buyers pay exactly your price. <span data-feeex>A $100 booking pays you $${esc(100 - pct)}.</span> Stripe’s card fee also applies.</li><li><b>Up to ${o.max} gigs per member</b>; more with a business profile and Business Pro.</li></ul></div></div>`;
  h += `<div class="tcgw-act"><button type="button" class="tcgw-btn line" data-prev>${wic("back")}Back</button><button type="button" class="tcgw-btn" data-next>Continue to Gallery ${wic("arr")}</button></div></section>`;
  // step 3
  h += '<section class="tcgw-pane" data-step="2"><div class="tcgw-ph"><h2>Gallery</h2><p>Gigs with clear, real photos get far more bookings.</p></div>';
  h += `<div class="tcgw-cover"><label class="drop" data-cover>${cover ? `<img src="${esc(cover)}" alt="">` : ""}<span class="dz">${wic("img")}<b>Cover photo${g ? "" : " <i>*</i>"}</b><small>JPG, PNG or WebP, up to 6 MB. This is the main image on your gig.</small><em>${cover ? "Change cover photo" : "Choose a photo"}</em></span><input type="file" name="img" accept="image/jpeg,image/png,image/webp"></label></div>`;
  h += '<div class="tcgw-f"><span>More photos <em class="opt">up to 6</em></span><div class="tcgw-gal">';
  for (const src of gal) h += `<label class="th old"><img src="${esc(src)}" alt=""><span><input type="checkbox" name="tcgw_galdel[]" value="${esc(src)}"> Remove</span></label>`;
  h += `<label class="th add" data-galadd>${wic("img")}<span>Add photos</span><input type="file" name="gal[]" accept="image/jpeg,image/png,image/webp" multiple></label></div></div>`;
  h += `<label class="tcgw-f"><span>Video link <em class="opt">optional</em></span><span class="sel">${wic("video")}<input type="url" name="tcgw_video" value="${esc(m.video ?? "")}" placeholder="YouTube, Vimeo or Instagram link to your work"></span></label>`;
  h += `<div class="tcgw-act"><button type="button" class="tcgw-btn line" data-prev>${wic("back")}Back</button><button type="button" class="tcgw-btn" data-next>Continue to Availability ${wic("arr")}</button></div></section>`;
  // step 4
  h += '<section class="tcgw-pane" data-step="3"><div class="tcgw-ph"><h2>Availability</h2><p>Let clients know when and where you work.</p></div><div class="tcgw-f"><span>Days you take bookings <i>*</i></span><div class="tcgw-days">';
  for (const [k, l] of Object.entries(DAYS)) h += `<label><input type="checkbox" name="tcgw_days[]" value="${k}"${chk(days.includes(k))}><span>${l}</span></label>`;
  h += `</div></div><div class="tcgw-r3"><label class="tcgw-f"><span>From</span><input type="time" name="tcgw_from" value="${esc(m.from || "09:00")}"></label><label class="tcgw-f"><span>To</span><input type="time" name="tcgw_to" value="${esc(m.to || "18:00")}"></label>`;
  h += '<label class="tcgw-f"><span>Response time</span><select name="tcgw_resp">';
  for (const [k, l] of Object.entries(RESP)) h += `<option value="${k}"${sel(m.resp || "few", k)}>${esc(l)}</option>`;
  h += '</select></label></div><label class="tcgw-f" data-radius><span>How far will you travel?</span><select name="tcgw_radius">';
  for (const [k, l] of Object.entries(RADIUS)) h += `<option value="${esc(k)}"${sel(m.radius ?? "", k)}>${esc(l)}</option>`;
  h += "</select></label>";
  // 250: video-call options before the schedule note
  const mode = g ? (["auto", "own", "none"].includes(m.meet_mode ?? "") ? m.meet_mode! : "auto") : "auto";
  h += '<div class="tcgw-f" data-tcgb-meet><span>Video calls for online bookings</span><p class="tcgb-hint">When someone books an online or remote session, we add a video link to their confirmation, calendar invite and reminders.</p>';
  for (const [k, l] of Object.entries({ auto: ["Create a free video room for each booking", "Works instantly with Jitsi Meet. No account or download needed."], own: ["Use my own meeting link", "Your Zoom, Google Meet, Teams or Calendly link."], none: ["I’ll send the link myself", "No link is added automatically."] })) h += `<label class="tcgb-opt"><input type="radio" name="tcgb_meet_mode" value="${k}"${chk(mode === k)}><span><b>${esc(l[0])}</b><small>${esc(l[1])}</small></span></label>`;
  h += `<input type="url" name="tcgb_meet_link" value="${esc(g ? m.meet_link ?? "" : "")}" placeholder="https://zoom.us/j/… or https://meet.google.com/…" class="tcgb-link"${mode === "own" ? "" : " hidden"}></div>`;
  h += "<style>#tcgw .tcgb-hint{margin:0 0 8px;font-size:13.5px;color:#6b716c}#tcgw .tcgb-opt{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border:1px solid #e3ddcf;border-radius:10px;margin:0 0 8px;cursor:pointer;background:#fff}#tcgw .tcgb-opt input{margin-top:3px;accent-color:#1f4a33}#tcgw .tcgb-opt b{display:block;font-size:14.5px}#tcgw .tcgb-opt small{display:block;font-size:13px;color:#6b716c}#tcgw .tcgb-opt:has(input:checked){border-color:#1f4a33;background:#f6faf6}#tcgw .tcgb-link{margin-top:4px}</style>";
  h += '<script>document.addEventListener("change",function(e){if(e.target.name==="tcgb_meet_mode"){var l=document.querySelector("#tcgw .tcgb-link");if(l)l.hidden=e.target.value!=="own"}});</script>';
  h += `<label class="tcgw-f"><span>Anything else about your schedule? <em class="opt">optional</em></span><textarea name="tcgw_note" rows="2" maxlength="300" placeholder="e.g. Weekends book up fast for weddings, so please message at least 2 weeks ahead.">${esc(m.note ?? "")}</textarea></label>`;
  h += `<div class="tcgw-act"><button type="button" class="tcgw-btn line" data-prev>${wic("back")}Back</button><button type="button" class="tcgw-btn" data-next>Preview your gig ${wic("arr")}</button></div></section>`;
  // step 5
  h += '<section class="tcgw-pane" data-step="4"><div class="tcgw-ph"><h2>Preview &amp; Publish</h2><p>Check everything looks right.</p></div><div class="tcgw-sum"></div>';
  if (!g) h += `<label class="tcgw-agree"><input type="checkbox" name="agree" value="1"> <span>I agree to the gig fees above (${esc(feeS)} one-time listing fee and ${esc(pct)}% per booking) and confirm I can legally offer this service.</span></label>`;
  h += `<p class="tcgw-err" role="alert" hidden></p><div class="tcgw-act"><button type="button" class="tcgw-btn line" data-prev>${wic("back")}Back</button><button type="submit" class="tcgw-btn gold">${g ? (paid ? "Save changes" : "Save & pay listing fee") : `Pay ${esc(feeS)} & publish`} ${wic("arr")}</button></div>${g ? "" : '<p class="tcgw-small">You’ll go to Stripe’s secure checkout to pay the listing fee. Your gig goes live as soon as payment is confirmed.</p>'}</section>`;
  h += "</form></div>";
  // rail
  h += `<aside class="tcgw-rail"><section class="tcgw-card tcgw-prev"><div class="hd"><h3>Gig Preview <small>(live)</small></h3><button type="button" class="tcgw-pv" data-go="4">${wic("eye")}Preview</button></div><div class="pimg"${cover ? ` style="background-image:url(${esc(cover)})"` : ""}><span class="ph">${wic("img")}Your cover photo</span><i class="hrt">${wic("heart")}</i></div><div class="pb"><h4 data-pv="title">Your gig title</h4><p class="pm"><span>${wic("pin")}<b data-pv="loc">Your city</b></span><span>${wic("laptop")}<b data-pv="where">Online / Remote</b></span></p><div class="pr"><p data-pv="short">Your short description will appear here.</p><div class="pp"><small>Starting at</small><b data-pv="price">—</b><span class="vg">View Gig</span></div></div><p class="nw"><span>New</span>${esc(u.name)}</p></div></section>`;
  h += `<section class="tcgw-card tcgw-tips"><h3>${wic("bulb")}Tips for a Successful Gig</h3><ul><li data-tip="title">${wic("chk")}Use a clear and specific title</li><li data-tip="photo">${wic("chk")}Add high-quality photos or videos</li><li data-tip="desc">${wic("chk")}Describe what you offer and what makes you unique</li><li data-tip="price">${wic("chk")}Set a competitive and fair price</li><li data-tip="avail">${wic("chk")}Be clear about your availability and location</li><li data-tip="resp">${wic("chk")}Respond to inquiries quickly</li></ul></section>`;
  h += `<section class="tcgw-card tcgw-help">${wic("q")}<div><b>Need Help?</b><p>See <a href="${LIST}" target="_blank" rel="noopener">live gigs</a> for ideas or <a href="mailto:info@tokunbocentral.com?subject=Help%20creating%20a%20gig">contact support</a> if you have questions about creating a gig.</p></div></section>`;
  h += `<p class="tcgw-back"><a href="${MANAGE}">${wic("back")}Back to My Gigs</a></p></aside></div></div></div>`;
  // 251: care note when a care category is chosen
  h += `<template id="tcgs-tpl">${await safetyNote(u, true, MANAGE)}</template><script>(function(){var t=document.getElementById("tcgs-tpl"),s=document.querySelector("#tcgw select[name=cat]");if(!t||!s)return;var host=s.closest(".tcgw-f")||s.parentNode,box=t.content.firstElementChild.cloneNode(true);box.hidden=true;box.classList.add("in-w");host.insertAdjacentElement("afterend",box);var C=${JSON.stringify(CARE)};function u(){box.hidden=C.indexOf(s.value)<0}s.addEventListener("change",u);u()})();</script>`;
  return h;
}
function trimChars(s: string, n: number) { const t = String(s ?? "").replace(/<[^>]*>/g, ""); return t.length > n ? t.slice(0, n) : t; }

/* ---------- My Gigs ---------- */
export async function dashboard(v: Viewer, p: Params) {
  if (!v) return `<div class="tcg" id="tcg"><div class="tcg-empty">${ic("briefcase")}<h3>Sign in to offer gigs</h3><p>Create a free account to list your services and take bookings.</p><a class="tcg-btn bur" href="${esc(`/sign-in/?redirect_to=${encodeURIComponent(q(MANAGE, { new: 1 }))}`)}">Sign in or join</a></div></div>`;
  const out = await dashInner(v, p);
  // 252: free gigs
  const o = await opts(), left = await freeLeft(v.id, o);
  let h = out;
  if (one(p, "m") === "free") h = `<p class="tcgx-ok" role="status">Your gig is live, free of charge. ${left ? `You have ${left} free gig${left === 1 ? "" : "s"} left.` : `That was your last free gig. Future gigs are ${esc(feeTxt(o))} each.`} Set up payouts so members can book you.</p>${h}`;
  if (left && h.includes('id="tcgw"') && !one(p, "edit")) {
    const fee = feeTxt(o);
    h = h.split(`Pay ${esc(fee)} & publish`).join("Publish free");
    const banner = `<div class="tcgx-free"><b>This gig is free to list.</b> Your first ${o.free_n} gigs are free. You have ${left} free gig${left === 1 ? "" : "s"} left, then it’s ${esc(fee)} per gig. The ${esc(o.pct)}% booking fee still applies.</div>`;
    h = h.replace('<div class="tcgw-fees">', banner + '<div class="tcgw-fees">');
    h += '<script>(function(){var f=document.getElementById("tcgw-form");if(!f)return;var s=document.querySelector("#tcgw .tcgw-small");if(s)s.textContent="Your gig goes live as soon as you publish. No payment needed.";f.addEventListener("submit",function(){setTimeout(function(){var b=f.querySelector("[type=submit]");if(b&&b.disabled)b.textContent="Publishing…"},0)})})();</script>';
  }
  return h;
}
async function dashInner(v: NonNullable<Viewer>, p: Params) {
  const uid = v.id, o = await opts();
  const gigs = await userGigs(uid), n = gigs.length, lim = await limitOf(uid, o), pro = await isPro(uid), max = o.max;
  const state = await acctState(uid, Boolean(one(p, "stripe")));
  const t = key(one(p, "t") || "gigs"), edit = parseInt(one(p, "edit"), 10) || 0, isNew = Boolean(one(p, "new"));
  const m = key(one(p, "m"));
  let h = `<div class="tcg tcg-dash" id="tcg"><section class="tcg-dh"><div><span class="tag">My Gigs</span><h1>Your gigs</h1><p>List your services, take bookings and get paid.</p></div><div class="st"><span><b>${n}</b><small>of ${pro ? lim : max} gigs${pro ? " (Pro)" : ""}</small></span><span><b>${state === "ready" ? "Ready" : state === "none" ? "Not set up" : "In progress"}</b><small>Payouts</small></span></div></section>`;
  let msgP = "";
  if (m && MSGS[m]) { msgP = `<p class="tcg-note ${MSGS[m]![0]}">${esc(MSGS[m]![1] + (["refundfail", "stripe"].includes(m) ? one(p, "why").replace(/<[^>]*>/g, "").trim() : ""))}</p>`; h += msgP; }
  h += `<nav class="tcg-tabs"><a href="${MANAGE}"${t === "gigs" && !edit && !isNew ? ' class="on"' : ""}>My gigs</a><a href="${esc(q(MANAGE, { t: "orders" }))}"${t === "orders" ? ' class="on"' : ""}>Bookings received</a><a href="${esc(q(MANAGE, { t: "mine" }))}"${t === "mine" ? ' class="on"' : ""}>My bookings</a><a href="${LIST}">Browse gigs</a></nav>`;
  const theGate = async () => gate(max, await hasBiz(uid), pro, o);
  if (isNew || edit) {
    if (isNew && !edit && n >= lim) return h + (await theGate()) + "</div>";
    const g = edit ? await gigById(edit) : null;
    if (edit && (!g || g.seller !== uid || g.publication === "archived")) return h + '<p class="tcg-note warn">Gig not found.</p></div>';
    // 240 keeps the first note on the page: the message, or the fee note on the edit form
    let note = msgP;
    if (!note && g) note = `<p class="tcg-note">${g.paid ? `You agreed to the gig fees on ${esc(g.meta.agree ? wpDate.mdy(g.meta.agree) : wpDate.mdy(new Date(g.created_at).getTime() / 1000))}: ${esc(o.pct)}% of each booking goes to Tokunbo Central.` : `This gig is a draft. Saving takes you to pay the ${esc(feeTxt(o))} listing fee.`}</p>`;
    return wizard(v, g, note, o);
  }
  if (t === "orders" || t === "mine") {
    const os = await bookingsAs(uid, t === "orders" ? "seller" : "buyer", ["paid", "completed", "cancelled"]);
    if (!os.length) return `${h}<div class="tcg-empty">${ic("card")}<h3>${t === "orders" ? "No bookings yet" : "You have not booked any gigs yet"}</h3><p>${t === "orders" ? "When someone books one of your gigs it will show here." : "Browse gigs from the community."}</p>${t === "mine" ? `<a class="tcg-btn bur" href="${LIST}">Browse gigs</a>` : ""}</div></div>`;
    const lab: Record<string, string> = { paid: "Booked", completed: "Completed", cancelled: "Cancelled, refunded" };
    const ids = [...new Set(os.map((b) => (t === "orders" ? b.buyer : b.seller)))];
    const people = new Map(((await sql`select id, name, email from "user" where id = any(${ids}::text[])`) as { id: string; name: string; email: string }[]).map((r) => [r.id, r]));
    h += '<div class="tcg-orders">';
    for (const b of os) {
      const other = people.get(t === "orders" ? b.buyer : b.seller);
      const paidTs = b.paid_at ? new Date(b.paid_at).getTime() / 1000 : 0;
      h += `<article class="tcg-o"><div class="hd"><b><a href="${esc(b.slug ? gigUrl(b.slug) : LIST)}">${esc(b.title)}</a></b><span class="s ${esc(b.status)}">${esc(lab[b.status] ?? b.status)}</span></div><dl><dt>Option</dt><dd>${esc(b.pk)}</dd><dt>${t === "orders" ? "Buyer" : "Seller"}</dt><dd>${esc(other?.name ?? "")}${t === "orders" && other && b.status !== "cancelled" ? ` &middot; <a href="mailto:${esc(other.email)}">${esc(other.email)}</a>` : ""}</dd><dt>Booked</dt><dd>${esc(paidTs ? wpDate.mdy(paidTs) : "")}${b.when ? ` &middot; preferred date ${esc(wpDate.mdy(b.ts))}` : ""}</dd>`;
      h += t === "orders" ? `<dt>Price</dt><dd>${esc(money(b.amt, b.cur))} &middot; fee ${esc(money(b.fee, b.cur))} &middot; <b>you receive ${esc(money(b.amt - b.fee, b.cur))}</b></dd>` : `<dt>Paid</dt><dd>${esc(money(b.amt, b.cur))}</dd>`;
      if (b.note) h += `<dt>Message</dt><dd>${esc(b.note)}</dd>`;
      h += "</dl>";
      if (t === "orders" && b.status === "paid") {
        const f = (act: string, label: string, cls: string, conf: string) => `<form method="post" action="${API}"${conf ? ` onsubmit="return confirm('${conf}')"` : ""}><input type="hidden" name="action" value="tcg_order"><input type="hidden" name="oid" value="${b.id}"><input type="hidden" name="act" value="${act}"><button type="submit" class="tcg-btn ${cls}">${label}</button></form>`;
        h += `<div class="ac">${f("complete", "Mark completed", "green", "")}${f("cancel", "Cancel and refund", "line", "Cancel this booking and refund the buyer in full?")}</div>`;
      }
      h += "</article>";
    }
    return h + "</div></div>";
  }
  if (state !== "ready") {
    h += `<div class="tcg-pay">${ic("card")}<div><b>${state === "none" ? "Set up payouts to take bookings" : "Finish your payout setup"}</b><small>${state === "none" ? "Connect a Stripe account so buyers can pay you and money reaches your bank. It takes a few minutes." : state === "review" ? "Stripe is reviewing your details. You can check or update them here." : "Stripe needs a few more details before buyers can book you."}</small></div><form method="post" action="${API}"><input type="hidden" name="action" value="tcg_connect">`;
    if (state === "none") { h += '<select name="country" aria-label="Country of your bank account">'; for (const [k, l] of Object.entries(PAYOUT_COUNTRIES)) h += `<option value="${k}">${l}</option>`; h += "</select>"; }
    h += `<button type="submit" class="tcg-btn green">${state === "none" ? "Set up payouts" : "Continue setup"}</button></form></div>`;
  }
  const newU = `${q(MANAGE, { new: 1 })}#tcg-form`;
  h += `<div class="tcg-bar"><h2>My gigs</h2>${n >= lim ? "" : `<a class="tcg-btn bur" href="${esc(newU)}">${ic("plus")}Offer a new gig</a>`}</div>`;
  if (!gigs.length) h += `<div class="tcg-empty">${ic("briefcase")}<h3>No gigs yet</h3><p>Offer your first gig. Listing costs ${esc(feeTxt(o))} once, and Tokunbo Central keeps ${esc(o.pct)}% of each booking.</p><a class="tcg-btn bur" href="${esc(newU)}">Offer a gig</a></div>`;
  else {
    h += '<div class="tcg-mine">';
    for (const g of gigs) {
      const st: [string, string] = g.publication === "published" ? ["live", "Live"] : g.meta.hold ? ["hold", `Hidden: over the ${max}-gig limit`] : g.publication === "changes_requested" ? ["rev", "Changes requested"] : g.paid ? ["rev", "In review"] : ["draft", "Draft: listing fee not paid"];
      h += `<article class="tcg-m"><span class="th"${g.cover ? ` style="background-image:url(${esc(g.cover)})"` : ""}>${g.cover ? "" : ic("briefcase")}</span><div class="tx"><b>${esc(g.title)}</b><small>From ${esc(money(g.from, g.currency))}</small><span class="s ${st[0]}">${esc(st[1])}</span></div><div class="ac">`;
      if (!g.paid) h += `<form method="post" action="${API}"><input type="hidden" name="action" value="tcg_pay"><input type="hidden" name="gid" value="${g.id}"><button type="submit" class="tcg-btn bur">Pay ${esc(feeTxt(o))}</button></form>`;
      if (g.publication === "published") h += `<a class="tcg-btn line" href="${esc(gigUrl(g.slug))}">View</a>`;
      h += `<a class="tcg-btn line" href="${esc(q(MANAGE, { edit: g.id }))}#tcg-form">Edit</a><form method="post" action="${API}" onsubmit="return confirm('Remove this gig? It will be taken off the site.')"><input type="hidden" name="action" value="tcg_remove"><input type="hidden" name="gid" value="${g.id}"><button type="submit" class="tcg-btn ghost">Remove</button></form></div></article>`;
    }
    h += "</div>";
  }
  if (n >= lim || (!pro && n >= max)) h += await theGate();
  return h + "</div>";
}

/* ---------- tile and gigs block (235) ---------- */
export const TILE_CSS = '<style id="tcg-tile-css">.tcg-tile{display:flex;align-items:center;gap:18px;flex-wrap:wrap;background:linear-gradient(135deg,#fbf8f0,#f3efe2);border:1px solid #e7dfca;border-radius:16px;padding:20px 22px;margin:18px 0;font-family:Arial,Helvetica,sans-serif;color:#29362d;text-align:left}'
  + ".tcg-tile *{box-sizing:border-box}.tcg-tile .ic{flex:none;width:52px;height:52px;border-radius:14px;background:#7a1a31;color:#fff;display:grid;place-items:center}.tcg-tile .ic svg{width:26px;height:26px}"
  + '.tcg-tile .tx{flex:1 1 280px;display:flex;flex-direction:column;gap:5px;min-width:0}.tcg-tile .tx b{font:700 19px/1.25 "Playfair Display",Georgia,serif!important;color:#14201a!important}.tcg-tile .tx p{margin:0!important;font-size:14px!important;line-height:1.5!important;color:#4c574f!important}'
  + ".tcg-tile .pt{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:3px}.tcg-tile .tag{display:inline-flex;align-items:center;gap:6px;background:#e2b04a;color:#14201a!important;font:700 13px Arial,sans-serif!important;padding:5px 11px 5px 9px;border-radius:999px}.tcg-tile .tag svg{width:15px;height:15px}.tcg-tile .pt small{font-size:12.5px!important;color:#5f6a63!important}"
  + ".tcg-tile a.go{flex:none;display:inline-flex!important;align-items:center;gap:8px;background:#7a1a31!important;color:#fff!important;font:700 14.5px/1 Arial,sans-serif!important;padding:13px 18px!important;border-radius:10px!important;text-decoration:none!important;white-space:nowrap}.tcg-tile a.go:hover{background:#5f1426!important}.tcg-tile a.go svg{width:16px;height:16px}"
  + ".tcg-mygigs{margin:18px 0;font-family:Arial,Helvetica,sans-serif}.tcg-mygigs .h{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px}.tcg-mygigs .h h2{font:700 20px Georgia,serif!important;margin:0!important;color:#1f2a22!important}.tcg-mygigs .h a{color:#7a1a31!important;font-weight:700;font-size:14px;text-decoration:none!important}"
  + ".tcg-mygigs .g{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.tcg-mygigs .c{display:flex;flex-direction:column;background:#fff;border:1px solid #ece6d6;border-radius:14px;overflow:hidden;color:#29362d!important;text-decoration:none!important}.tcg-mygigs .c .ph{aspect-ratio:16/10;background:#e6ecdf center/cover}.tcg-mygigs .c span.b{padding:12px 14px;display:flex;flex-direction:column;gap:4px}.tcg-mygigs .c b{font:700 15px/1.3 Georgia,serif;color:#14201a}.tcg-mygigs .c em{font-style:normal;font-weight:700;color:#14201a}.tcg-mygigs .c em small{font-weight:400;color:#5f6a63}"
  + "@media(max-width:700px){.tcg-tile{padding:16px}.tcg-tile a.go{width:100%;justify-content:center}.tcg-mygigs .g{grid-template-columns:1fr 1fr}}@media(max-width:440px){.tcg-mygigs .g{grid-template-columns:1fr}}</style>";
export async function tile(title = "Offer a gig", text = "", css = true) {
  const o = await opts();
  const tx = text || "Hair, catering, photography, tutoring, design and more. List what you do and get booked and paid through Tokunbo Central.";
  return `${css ? TILE_CSS : ""}<div class="tcg-tile"><span class="ic">${ic("briefcase")}</span><div class="tx"><b>${esc(title)}</b><p>${esc(tx)}</p><span class="pt"><span class="tag">${ic("tag")}${esc(feeTxt(o))} per gig</span><small>One-time listing fee. ${esc(o.pct)}% per booking, taken from the seller&rsquo;s payout.</small></span></div><a class="go" href="${esc(q(MANAGE, { new: 1 }))}#tcg-form">Create a gig ${ic("arrow")}</a></div>`;
}
/** tcg_gigs_block, with 250's "+ Add a gig" link for the member themself. */
export async function gigsBlock(uid: string, self: boolean) {
  const gigs = (await userGigs(uid, true)).sort((a, b) => b.id - a.id).slice(0, 6);
  if (!gigs.length) return self ? tile("Offer a gig", "Turn your skills into bookings. Your gigs will show here on your profile for members to book.") : "";
  const name = (await users([uid])).get(uid)!.name;
  const o = await opts();
  const canAdd = self && (await userGigs(uid)).length < (await limitOf(uid, o));
  let h = `${TILE_CSS}<section class="tcg-mygigs"><div class="h"><h2>${self ? "Your gigs" : `Gigs by ${esc(name || "this member")}`}</h2><a href="${self ? MANAGE : LIST}">${self ? "Manage gigs" : "All gigs"}</a>${canAdd ? `<a class="tcgb-add" href="${esc(q(MANAGE, { new: 1 }))}">+ Add a gig</a>` : ""}</div><div class="g">`;
  for (const g of gigs) h += `<a class="c" href="${esc(gigUrl(g.slug))}"><span class="ph"${g.cover ? ` style="background-image:url(${esc(g.cover)})"` : ""}></span><span class="b"><b>${esc(g.title)}</b><em><small>From</small> ${esc(money(g.from, g.currency))}</em></span></a>`;
  return h + "</div></section>" + (canAdd ? await tile("Offer another gig", "", false) : "");
}

/* ---------- account calendar (250) ---------- */
const GCM: Record<string, string> = { confirmed: "Booking confirmed. We’ve let your client know and sent them the calendar invite.", moved: "New date or time saved and confirmed. Your client has been notified with an updated invite.", feed: "Your calendar link was reset. Re-subscribe in your calendar app with the new link.", expired: "That form expired. Please try again.", denied: "Only the seller can confirm this booking." };
export async function calendarPanel(uid: string, gcm: string) {
  const all = await ordersFor(uid);
  const hasGigs = (await userGigs(uid)).length > 0;
  if (!all.length && !hasGigs) return "";
  const now = Date.now() / 1000;
  const up = all.filter((b) => b.status === "paid" && (!b.ts || b.ts > now - 3 * 3600));
  const need = up.filter((b) => b.seller === uid && !b.conf).length;
  const ev: Record<string, { t: string; s: string; tm: string }[]> = {};
  for (const b of all) if (b.when) (ev[b.when] ??= []).push({ t: b.title, s: b.seller === uid ? "sell" : "buy", tm: b.time ? wpDate.time(b.ts) : "" });
  const names = await users([...new Set(up.slice(0, 8).map((b) => (b.seller === uid ? b.buyer : b.seller)))]);
  let o = `<section class="tcgb" id="gig-calendar" aria-labelledby="tcgb-t"><div class="tcgb-hd"><div><h2 id="tcgb-t">${bic("cal")}Gig bookings &amp; calendar</h2><p>Confirm bookings, get reminders and add them to your own calendar.</p></div>${need ? `<span class="tcgb-need">${need} to confirm</span>` : ""}</div>`;
  if (gcm && GCM[gcm]) o += `<p class="tcgb-msg${["expired", "denied"].includes(gcm) ? " er" : ""}" role="status">${esc(GCM[gcm])}</p>`;
  o += `<div class="tcgb-g"><div class="tcgb-cal" data-ev="${esc(JSON.stringify(ev))}" data-today="${esc(today())}"><div class="ch"><button type="button" data-m="-1" aria-label="Previous month">${bic("l")}</button><b aria-live="polite"></b><button type="button" data-m="1" aria-label="Next month">${bic("r")}</button></div><div class="dw"><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span></div><div class="dg"></div><p class="lg"><span class="sell"></span>You’re providing <span class="buy"></span>You booked</p><p class="dd" hidden></p></div>`;
  o += '<div class="tcgb-list"><h3>Upcoming</h3>';
  if (!up.length) o += '<p class="tcgb-empty">No upcoming bookings yet. When someone books one of your gigs, or you book one, it shows here with reminders and calendar links.</p>';
  for (const b of up.slice(0, 8)) {
    const sell = b.seller === uid, other = sell ? b.buyer : b.seller;
    o += `<article class="tcgb-b${sell && !b.conf ? " need" : ""}"><div class="dt">${b.ts ? `<b>${esc(wpDate.day(b.ts))}</b><small>${esc(wpDate.mon(b.ts))}</small>` : "<b>?</b><small>TBC</small>"}</div><div class="bd"><h4>${esc(b.title)}</h4>`;
    o += `<p class="mt"><span>${bic("clock")}${esc(whenText(b))}</span><span>${bic("user")}${sell ? "Client: " : "Seller: "}${esc(names.get(other)?.name || "Member")}</span>${b.conf ? `<span class="ok">${bic("check")}Confirmed</span>` : `<span class="wait">${sell ? "Needs your confirmation" : "Waiting for seller to confirm"}</span>`}</p>`;
    o += `<div class="ac">${b.meet ? `<a class="tcgb-btn g" href="${esc(b.meet)}" target="_blank" rel="noopener">${bic("video")}Join video call</a>` : ""}${b.ts ? `<a class="tcgb-btn ln" href="${esc(await gcal(b, uid))}" target="_blank" rel="noopener">${bic("plus")}Google Calendar</a><a class="tcgb-btn ln" href="/api/gigs/ics/?b=${b.id}">${bic("dl")}Outlook / Apple (.ics)</a>` : ""}</div>`;
    if (sell) {
      o += `<details class="cf"${!b.conf ? " open" : ""}><summary>${bic("edit")}${b.conf ? "Change date, time or link" : "Confirm date &amp; time"}</summary><form method="post" action="${API}"><input type="hidden" name="action" value="tcgb_act"><input type="hidden" name="oid" value="${b.id}">`;
      o += `<label><span>Date</span><input type="date" name="when" value="${esc(b.when)}" min="${esc(today())}" required></label><label><span>Time</span><input type="time" name="time" step="900" value="${esc(b.time)}"></label>`;
      if (b.online) o += `<label class="w"><span>Video call link</span><input type="url" name="meet" value="${esc(b.meet)}" placeholder="https://"></label>`;
      o += `<button type="submit" class="tcgb-btn b">${bic("check")}${b.conf ? "Save &amp; notify client" : "Confirm booking"}</button><small>Times are in ${esc(TZ)} time. Your client gets an updated invite and reminders 24 hours and 1 hour before.</small></form></details>`;
    }
    o += `${b.note ? `<p class="nt">“${esc(trimWords(b.note, 30))}”</p>` : ""}</div></article>`;
  }
  o += "</div></div>";
  const feed = await feedUrl(uid), wc = feed.replace(/^https?:\/\//, "webcal://");
  o += `<div class="tcgb-sync"><div class="tx"><b>${bic("sync")}Sync bookings to your calendar</b><p>Subscribe once and every new booking appears in Google Calendar, Outlook or Apple Calendar automatically. Keep this link private.</p></div><div class="fd"><input type="text" readonly value="${esc(feed)}" aria-label="Your private calendar link" onclick="this.select()"><button type="button" class="tcgb-btn g" data-copy="${esc(feed)}">${bic("link")}Copy link</button></div>`;
  o += `<div class="ap"><a href="${esc(`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(wc)}`)}" target="_blank" rel="noopener">Add to Google Calendar</a><a href="${esc(wc)}">Apple Calendar</a><a href="${esc(`https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(feed)}&name=${encodeURIComponent("Tokunbo Central gigs")}`)}" target="_blank" rel="noopener">Outlook</a><form method="post" action="${API}"><input type="hidden" name="action" value="tcgb_feed_reset"><button type="submit">Reset link</button></form></div></div>`;
  return o + "</section>";
}

/* ---------- seller page /gigs/by/{slug}/ (253, with 254's reviews) ---------- */
export async function sellerHtml(uid: string, v: Viewer) {
  const s = await sellerPage(uid);
  const self = v?.id === uid, inn = Boolean(v);
  const [u] = (await sql`select u.name, u."createdAt" created from "user" u where u.id = ${uid}`) as { name: string; created: string }[];
  if (!u) return "";
  const usr = (await users([uid])).get(uid)!;
  const prof = await profileOf(uid).catch(() => null);
  const gigs = (await userGigs(uid, true)).sort((a, b) => b.id - a.id).slice(0, 30);
  const cats: Record<string, string> = {}; let loc = "", resp = ""; const gal: string[] = [];
  for (const g of gigs) {
    if (CATS[g.category]) cats[g.category] = CATS[g.category]!;
    if (!loc) loc = g.meta.city ? g.meta.city + (g.meta.state ? `, ${g.meta.state}` : "") : g.loc;
    if (!resp) resp = g.meta.resp ?? "";
    if (g.cover) gal.push(g.cover);
    for (const x of g.meta.gallery ?? []) gal.push(x);
  }
  const [dn] = (await sql`select count(*)::int n from gig_bookings b join gig_providers gp on gp.id = b.provider_id where gp.user_id = ${uid} and b.status = 'completed'`) as { n: number }[];
  const done = dn?.n ?? 0;
  const bio = s.about || prof?.bio || "", head = prof?.headline ?? "";
  const name = s.name || usr.name, cover = s.cover || HERO, area = s.area || loc;
  const respT = RESP[resp] ?? "", galU = [...new Set(gal)];
  const msgTo = `/messages/?to=${encodeURIComponent(uid)}`, msg = inn ? msgTo : `/sign-in/?redirect_to=${encodeURIComponent(msgTo)}`;
  const sub = Object.keys(cats).length ? Object.values(cats).slice(0, 3).join(" • ") : head;
  const isBgc = await bgc(uid);
  const rating = await sellerRating(uid);
  const { siteOrigin } = await import("@/lib/mail");
  const myUrl = await sellerUrl(uid);
  let o = '<div class="tcgu" id="tcgu">';
  o += `<section class="tcgu-cover" style="background-image:url(${esc(cover)})">${s.tag ? `<p class="sc">${esc(s.tag)}</p>` : ""}${self ? `<button type="button" class="tcgu-edit" data-tcgu-open>${uic("edit")}Edit my gig page</button>` : ""}</section>`;
  o += `<div class="tcgu-g"><aside class="tcgu-side"><div class="tcgu-card who"><div class="av"><img src="${esc(usr.avatar)}" alt="" width="160" height="160">${isBgc ? `<span class="vb" title="Background checked">${uic("shield")}</span>` : ""}</div>`;
  o += `<h1>${esc(name)}</h1>${sub ? `<p class="sub">${esc(sub)}</p>` : ""}${sellerSum(rating)}`;
  o += `<p class="lr">${area ? `<span>${uic("pin")}${esc(area)}</span>` : ""}${gigs.length ? '<span class="av2">Available for bookings</span>' : ""}</p>`;
  if (bio) o += `<p class="bio">${esc(trimWords(bio, 60))}</p>`;
  o += `<p class="cnt"><b>${gigs.length}</b> service${gigs.length === 1 ? "" : "s"}${done ? ` <i>|</i> <b>${done}</b> completed booking${done === 1 ? "" : "s"}` : ""}</p>`;
  o += `<ul class="facts">${isBgc ? `<li>${uic("shield")}<span><b>Background</b>checked</span></li>` : ""}<li>${uic("cal")}<span><b>Member since</b>${esc(new Date(u.created).toLocaleDateString("en-US", { timeZone: TZ, year: "numeric" }))}</span></li>${respT ? `<li>${uic("clock")}<span><b>Replies</b>${esc(respT.toLowerCase())}</span></li>` : ""}</ul>`;
  o += `<a class="tcgu-btn b" href="#tcgu-services">Book a Service ${uic("arrow")}</a>${self ? "" : `<a class="tcgu-btn ln" href="${esc(msg)}">${uic("chat")}Message Me</a>`}`;
  o += `<div class="shr"><h3>Share My Page</h3>${share(siteOrigin() + myUrl, `${name} on Tokunbo Central`, `Book ${name} on Tokunbo Central:`)}</div></div>`;
  if (s.phone || s.email || area) o += `<div class="tcgu-card ci"><h2>Contact Information</h2><ul>${s.phone ? `<li>${uic("phone")}<a href="tel:${esc(s.phone.replace(/[^0-9+]/g, ""))}">${esc(s.phone)}</a></li>` : ""}${s.email ? `<li>${uic("mail")}<a href="mailto:${esc(s.email)}">${esc(s.email)}</a></li>` : ""}${area ? `<li>${uic("pin")}<span>${esc(area)}</span></li>` : ""}</ul>${self ? "" : `<a class="tcgu-btn g" href="${esc(msg)}">Contact Me ${uic("arrow")}</a>`}</div>`;
  o += '</aside><main class="tcgu-main">';
  const tabs: [string, string][] = [["sv", "My Gigs"], ["ab", "About"], ["rv", "Reviews"]];
  if (galU.length) tabs.push(["ga", "Gallery"]);
  if (s.faq.length) tabs.push(["fq", "FAQ"]);
  o += '<nav class="tcgu-tabs" role="tablist">'; tabs.forEach(([k, l], i) => { o += `<button type="button" role="tab" data-t="${k}" aria-selected="${i === 0 ? "true" : "false"}"${i === 0 ? ' class="on"' : ""}>${esc(l)}</button>`; }); o += "</nav>";
  const ck = Object.keys(cats);
  o += `<section class="tcgu-pane on" data-p="sv" id="tcgu-services"><div class="hd"><h2>My Services</h2>${ck.length > 1 ? `<select data-tcgu-filter aria-label="Filter services"><option value="">All Services</option>${ck.map((k) => `<option value="${esc(k)}">${esc(cats[k])}</option>`).join("")}</select>` : ""}</div><div class="tcgu-cards">`;
  for (const g of gigs) {
    const gu = gigUrl(g.slug), sh = g.meta.short || trimWords(g.description, 16);
    const bk = inn ? `${gu}#book` : `/sign-in/?redirect_to=${encodeURIComponent(gu)}`;
    o += `<article class="tcgu-sv" data-cat="${esc(g.category)}"><a class="ph" href="${esc(gu)}" tabindex="-1" aria-hidden="true"${g.cover ? ` style="background-image:url(${esc(g.cover)})"` : ""}>${g.cover ? "" : uic("bag")}</a><div class="bd"><h3><a href="${esc(gu)}">${esc(g.title)}</a></h3>${summary(g.ravg, g.rn)}<p>${esc(sh)}</p><p class="pr"><small>From</small> <b>${esc(money(g.from, g.currency))}</b></p><a class="tcgu-btn g sm" href="${esc(bk)}">Book Now ${uic("arrow")}</a></div></article>`;
  }
  if (self) o += `<a class="tcgu-add" href="${esc(q(MANAGE, { new: 1 }))}"><span>+</span><b>Add a gig</b>${(await freeLeft(uid, await opts())) ? "<small>Your next gig is free</small>" : ""}</a>`;
  o += `</div>${!gigs.length && !self ? '<p class="tcgu-none">No services listed yet.</p>' : ""}</section>`;
  // 254: latest reviews under the services, then the Reviews tab
  const latest = await reviewsOfSeller(uid, 3);
  if (latest.length) { o += '<section class="tcgu-revs"><div class="hd"><h2>Client Reviews</h2><button type="button" data-tcgu-go="rv">View all reviews →</button></div>'; for (const x of latest) o += await reviewItem(x, v, true); o += "</section>"; }
  o += `<section class="tcgu-pane" data-p="rv" hidden><h2>Client Reviews</h2>${sellerSum(rating)}`;
  const allR = await reviewsOfSeller(uid, 30);
  if (!allR.length) o += '<p class="tcgu-none">No reviews yet. Reviews come from clients after a completed booking.</p>';
  for (const x of allR) o += await reviewItem(x, v, true);
  o += "</section>";
  const pu = (await profileUrl(uid)) || "#";
  o += `<section class="tcgu-pane" data-p="ab" hidden><h2>About ${esc(name)}</h2>${bio ? `<div class="txt">${autop(esc(bio))}</div>` : `<p class="tcgu-none">${self ? "Add a few lines about you and your work with “Edit my gig page”." : "No details yet."}</p>`}${ck.length ? `<p class="tags">${Object.values(cats).map((l) => `<span>${esc(l)}</span>`).join("")}</p>` : ""}<p class="prof"><a href="${esc(pu)}">View community profile ${uic("arrow")}</a></p></section>`;
  if (galU.length) { o += '<section class="tcgu-pane" data-p="ga" hidden><h2>Gallery</h2><div class="tcgu-gal">'; for (const a of galU.slice(0, 24)) o += `<a href="${esc(a)}" target="_blank" rel="noopener"><img src="${esc(a)}" alt="" loading="lazy"></a>`; o += "</div></section>"; }
  if (s.faq.length) { o += '<section class="tcgu-pane" data-p="fq" hidden><h2>Frequently asked questions</h2>'; for (const x of s.faq) o += `<details><summary>${esc(x.q)}</summary><p>${esc(x.a)}</p></details>`; o += "</section>"; }
  if (s.why.length || self) o += `<section class="tcgu-why"><h2>Why Book with Me?</h2>${s.why.length ? `<ul>${s.why.map((w) => `<li>${uic("check")}${esc(w)}</li>`).join("")}</ul>` : '<p class="tcgu-none">Add up to 6 reasons clients should book you with “Edit my gig page”. Only you see this.</p>'}</section>`;
  o += "</main></div>";
  if (self) o += sellerForm(s, usr.name);
  return o + "</div>";
}
function sellerForm(s: Awaited<ReturnType<typeof sellerPage>>, display: string) {
  const faq = [...s.faq]; while (faq.length < 5) faq.push({ q: "", a: "" });
  let o = `<div class="tcgu-modal" id="tcgu-modal" hidden role="dialog" aria-modal="true" aria-labelledby="tcgu-mt"><div class="bk" data-tcgu-close></div><form class="box" method="post" enctype="multipart/form-data" action="${API}"><input type="hidden" name="action" value="tcgu_save">`;
  o += '<div class="mh"><h2 id="tcgu-mt">Edit my gig page</h2><button type="button" class="x" data-tcgu-close aria-label="Close">×</button></div><div class="mb">';
  o += `<label>Page name<input name="name" maxlength="70" value="${esc(s.name)}" placeholder="${esc(display)} (e.g. Ada Events &amp; Decor)"></label>`;
  o += `<label>Cover tagline <em>optional</em><input name="tag" maxlength="60" value="${esc(s.tag)}" placeholder="e.g. Bringing your special moments to life"></label>`;
  o += '<label>Cover photo <em>optional, wide photos work best</em><input type="file" name="cover" accept="image/jpeg,image/png,image/webp"></label>';
  o += `<label>About you and your work<textarea name="about" rows="4" maxlength="1500" placeholder="What you do, your experience and who you serve">${esc(s.about)}</textarea></label>`;
  o += `<label>Service area <em>optional</em><input name="area" maxlength="80" value="${esc(s.area)}" placeholder="e.g. Celina, TX · Dallas–Fort Worth area"></label>`;
  o += `<div class="two"><label>Public phone <em>optional</em><input name="phone" maxlength="30" value="${esc(s.phone)}" placeholder="Shown on your page"></label><label>Public email <em>optional</em><input type="email" name="email" maxlength="100" value="${esc(s.email)}" placeholder="Shown on your page"></label></div>`;
  o += `<label>Why book with you? <em>one reason per line, up to 6</em><textarea name="why" rows="4" maxlength="600" placeholder="Personalised service&#10;Reliable and on time">${esc(s.why.join("\n"))}</textarea></label>`;
  o += "<fieldset><legend>FAQ <em>optional</em></legend>";
  faq.forEach((x, i) => { o += `<div class="fq"><input name="fq[]" maxlength="140" value="${esc(x.q)}" placeholder="Question ${i + 1}" aria-label="Question ${i + 1}"><textarea name="fa[]" rows="2" maxlength="500" placeholder="Answer" aria-label="Answer ${i + 1}">${esc(x.a)}</textarea></div>`; });
  o += '</fieldset></div><div class="mf"><button type="button" class="tcgu-btn ln" data-tcgu-close>Cancel</button><button type="submit" class="tcgu-btn b">Save my page</button></div></form></div>';
  return o;
}
export { card, badge, toGig, GIG_SELECT, type Booking };

/* ---------- community profile: gigs in the overview (235) and a Gigs tab (252) ---------- */
async function gigsPane(uid: string, self: boolean, v: Viewer) {
  const gigs = (await userGigs(uid, true)).sort((a, b) => b.id - a.id).slice(0, 24);
  const name = (await users([uid])).get(uid)!.name;
  let from = 0, cur = "usd"; const cs: Record<string, string> = {};
  for (const g of gigs) { if (g.from && (!from || g.from < from)) { from = g.from; cur = g.currency; } if (CATS[g.category]) cs[g.category] = CATS[g.category]!; }
  const url = await sellerUrl(uid);
  const { siteOrigin } = await import("@/lib/mail");
  let o = `<div class="tcpf-pane tcgx-pane" data-tcpf-pane="gg" hidden><section class="tcgx-store"><div class="hd"><div><h2>${self ? "Your gigs" : `Gigs by ${esc(name)}`}</h2><p>${gigs.length} gig${gigs.length === 1 ? "" : "s"}${from ? ` · from ${esc(money(from, cur))}` : ""}${Object.keys(cs).length ? ` · ${esc(Object.values(cs).slice(0, 3).join(", "))}` : ""}</p>${(await bgc(uid)) ? badge() : ""}</div>`;
  o += `<div class="ac"><a class="tcgx-btn ln" href="${esc(url)}">${self ? "Open my gig page" : "View gig page"}</a></div>`;
  if (self) o += `<div class="ac"><a class="tcgx-btn b" href="${esc(q(MANAGE, { new: 1 }))}">+ Add a gig</a><a class="tcgx-btn ln" href="${MANAGE}">Manage gigs</a></div>`;
  o += "</div>";
  if (gigs.length) o += share(siteOrigin() + url, self ? "My gigs on Tokunbo Central" : `Gigs by ${name} on Tokunbo Central`, `Book ${name} on Tokunbo Central:`);
  o += '<div class="tcgx-cards">';
  for (const g of gigs) o += await card(g, v);
  if (self) { const left = await freeLeft(uid, await opts()); o += `<a class="tcgx-add" href="${esc(q(MANAGE, { new: 1 }))}"><span>+</span><b>Add a gig</b><small>${left ? `Your next gig is free (${left} free left)` : "Babysitting, cleaning, hair, gele, catering and more"}</small></a>`; }
  return o + `</div>${!gigs.length && !self ? `<p class="tcgx-none">${esc(name)} has no gigs yet.</p>` : ""}</section></div>`;
}
/** Applies the gig filters WordPress ran on the wpForo profile. */
export async function profileWithGigs(html: string, uid: string, v: Viewer) {
  const self = v?.id === uid;
  let out = html;
  const b = await gigsBlock(uid, self);
  const m = '<div class="tcpf-pane on" data-tcpf-pane="ov">';
  let p = out.indexOf(m);
  if (b && p >= 0) {
    p += m.length;
    const mm = /^\s*<section class="tcpf-sec tcml-[^"]*">[\s\S]*?<\/section>/.exec(out.slice(p));
    if (mm) p += mm[0].length;
    out = out.slice(0, p) + b + out.slice(p);
  }
  const n = (await userGigs(uid, true)).length;
  if (!n && !self) return out;
  out = out.replace(/(<button type="button" role="tab" data-tcpf-tab="ov"[^>]*>Overview<\/button>)/, '$1<button type="button" role="tab" data-tcpf-tab="gg" aria-selected="false">Gigs</button>');
  const at = out.indexOf(m);
  if (at >= 0) out = out.slice(0, at) + (await gigsPane(uid, self, v)) + out.slice(at);
  return out;
}
