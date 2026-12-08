import type { Metadata } from "next";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { siteCss } from "@/lib/home";
import { upgradeChoices, upgradeListing, upgradePrices, UPGRADE_CATEGORIES, type Tier, type UpgListing } from "@/lib/upgrade";
import { UpgradeBehaviour } from "@/components/UpgradeBehaviour";

// Services upgrade page, ported from WordPress snippet 83 ("TC: Upgrade page"). Markup is the snippet's own so its
// stylesheet (site_css 'upgrade', db/290) applies unchanged. The form posts to /api/services/upgrade/, which records
// the request and emails the team until card payment arrives with the Stripe step.

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Upgrade Your Business Listing | Tokunbo Central",
  description: "Upgrade your directory listing to increase visibility, attract new customers and connect with the African diaspora community worldwide.",
  alternates: { canonical: "https://tokunbocentral.com/community/services/upgrade/" },
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const svg = (d: string) => `<svg class="tcug-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I: Record<string, string> = {
  ppl: '<circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M2 20c0-3 3-5 6-5s6 2 6 5M10 20c0-3 3-5 6-5s6 2 6 5"/>',
  bars: '<path d="M5 20V12M10 20V8M15 20V4M20 20v-6"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  trust: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  store: '<path d="M3 9l1.5-5h15L21 9M3 9h18v11H3zM9 20v-6h6v6"/>',
  crown: '<path d="m3 8 4 4 5-7 5 7 4-4-2 11H5z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  pin: '<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  home: '<path d="M3 11l9-7 9 7M5 10v10h14V10"/>',
};
const ic = (k: string) => svg(I[k] ?? "");
const tick = (c: string) => `<i class="tcug-t ${c}">${svg('<path d="m7 12 3.5 3.5L17 9"/>')}</i>`;
const HERO = "/wp-content/uploads/2026/10/tokunbo-ad-hero-owner.jpg";
const HELP = "/wp-content/uploads/2026/10/tokunbo-lyb-owner.jpg";
const BASE = "/community/services/upgrade/";

type Prices = Awaited<ReturnType<typeof upgradePrices>>;
type Plan = [string, string, string, string, string[]];

function plans(pr: Prices): Record<Tier, Plan> {
  return {
    free: ["Basic Listing", `$${pr.listing}`, "", "List your business and get started. One-time payment.", ["Business name and category", "City and location", "One (1) business photo", "Appear in directory search results", "Receive customer reviews"]],
    enhanced: ["Enhanced Listing", `$${pr.enhanced}`, "One-time payment", "Build a complete profile and turn visitors into customers.", ["All Basic features", "Full business description and services", "Contact details (phone, email, website, socials)", "Photo gallery", "Business hours and service areas", "Customer inquiry form, sent to your email", "Post jobs linked to your business", "Top placement in Services search", "Enhanced Listing badge"]],
    premium: ["Premium Listing", `$${pr.premium}`, "One-time payment", "Maximum visibility, with extras our team sets up for you.", ["All Enhanced features", "Featured placement in the directory (30 days)", "Larger photo gallery (up to 20 photos)", "Business introduction video", "Post announcements and offers (up to 10)", "Performance report on your listing views and inquiries", "Custom call-to-action button", "Priority inquiry notifications", "Social media spotlight (1 feature)", "Premium Listing badge"]],
  };
}

const PRO_BENEFITS = ["Everything in Enhanced (full profile, photos, contact details, inquiry form)", "Featured placement at the top of the directory, labeled Sponsored", "Candidate search included", "Your jobs shown on your business page", "Cancel any time; you keep Pro until the end of the month you paid for"];

async function build(o: { l: UpgListing | null; signedIn: boolean; err: string; pick: string; pro: boolean }) {
  const { l, signedIn, err, pick } = o;
  const pr = await upgradePrices();
  const P = plans(pr);
  const tier: Tier = l ? l.tier : "free";
  const here = BASE + (l ? `?listing=${l.wp_id}` : "");
  const li = (img: string) => `<span class="tcug-li" style="${img ? `background-image:url(${esc(img)})` : ""}"></span>`;

  let h = '<div class="tcug">';
  h += `<nav class="tcug-bc" aria-label="Breadcrumb"><a href="/community/">${ic("home")}</a><span>›</span><a href="/community/">Community</a><span>›</span><a href="/community/services/">Services</a>${l ? `<span>›</span><a href="${esc(l.path)}">${esc(l.name)}</a>` : ""}<span>›</span><b>Upgrade</b></nav>`;
  h += `<section class="tcug-hero" style="--hi:url(${HERO})"><div class="tcug-hin"><p class="tcug-eye">Business Directory</p><h1 class="tcug-h1">Grow Your Business<br><span>on Tokunbo Central</span></h1><p class="tcug-lead">Upgrade your directory listing to increase visibility, attract new customers and connect with the African diaspora community worldwide.</p><div class="tcug-why">`;
  for (const [k, t] of [["ppl", "Reach more customers"], ["bars", "Showcase your offerings"], ["chat", "Get customer inquiries"], ["trust", "Build trust and credibility"]]) h += `<span><i>${ic(k!)}</i>${esc(t!)}</span>`;
  h += "</div></div></section>";

  if (l) {
    const cat = (l.category.split(",")[0] ?? "").trim().replace(/\s*\(.*\)$/, "");
    const loc = [l.city, l.state].filter(Boolean).join(", ");
    h += `<section class="tcug-lc">${li(l.img)}<div><p class="tcug-k">Your Business Listing</p><h2>${esc(l.name)}</h2><p class="tcug-lm"><span>Listing ID: #${l.wp_id}</span>${cat ? `<span>Category: ${esc(cat)}</span>` : ""}${loc ? `<span>${ic("pin")}${esc(loc)}</span>` : ""}<span class="tcug-cur ${tier}">Current plan: ${esc(P[tier][0])}</span></p></div><a class="tcug-btn ghost" href="${esc(l.path)}">${ic("edit")}View Listing</a></section>`;
  }

  h += '<section class="tcug-plans-w"><div class="tcug-ph"><div><h2>Choose the Plan That Fits Your Goals</h2><p>Start free or upgrade to unlock more features and grow your business.</p></div><p class="tcug-pill"><b>One-Time Payment</b><span>No Monthly Fees</span></p></div><div class="tcug-plans">';
  const ics: Record<Tier, string> = { free: "store", enhanced: "bars", premium: "crown" };
  for (const k of ["free", "enhanced", "premium"] as Tier[]) {
    const p = P[k];
    const items = p[4].map((f) => `<li>${tick(k)}${esc(f)}</li>`).join("");
    let cta: string;
    if (k === "free") cta = `<a class="tcug-btn green" href="${esc(l ? `${l.path}#tc-vf` : "/list-your-business/")}">${l ? `Claim Your Business · $${pr.claim}` : `List Your Business · $${pr.listing}`}${ic("arrow")}</a>`;
    else if (tier === k || (k === "enhanced" && tier === "premium")) cta = '<span class="tcug-btn done">Your current plan</span>';
    else cta = `<a class="tcug-btn ${k === "enhanced" ? "red" : "gold"}" href="#tcug-checkout" data-tcug-pick="${k}">Upgrade to ${k === "enhanced" ? "Enhanced" : "Premium"}${ic("arrow")}</a>`;
    h += `<div class="tcug-plan ${k}">${k === "enhanced" ? '<span class="tcug-pop">Most Popular</span>' : ""}<div class="tcug-pt"><span class="tcug-pi">${ic(ics[k])}</span><div><h3>${esc(p[0])}</h3><p class="tcug-pr"><b>${esc(p[1])}</b>${p[2] ? `<small>${esc(p[2])}</small>` : ""}</p><p class="tcug-pd">${esc(p[3])}</p></div></div><ul>${items}</ul>${cta}</div>`;
  }
  h += "</div></section>";

  const rows: [string, number | string, number | string, number | string][] = [
    ["Claim and manage your listing", 1, 1, 1], ["Business name, category and location", 1, 1, 1], ["Customer reviews and ratings", 1, 1, 1],
    ["Business description and services", 0, 1, 1], ["Contact details (phone, email, website)", 0, 1, 1], ["Photo gallery", "1 photo", "Gallery", "Up to 20"],
    ["Business hours and service areas", 0, 1, 1], ["Receive inquiries by email", 0, 1, 1], ["Post jobs linked to your business", 0, 1, 1],
    ["Top placement in Services search", 0, 1, 1], ["Featured placement in the directory", 0, 0, "30 days"], ["Business introduction video", 0, 0, 1],
    ["Announcements and offers", 0, 0, "Up to 10"], ["Listing performance report", 0, 0, 1], ["Custom call-to-action button", 0, 0, 1],
    ["Social media spotlight", 0, 0, "1 feature"], ["Listing badge", 0, "Enhanced", "Premium"],
  ];
  const cell = (v: number | string, c: string) => (v === 1 ? tick(c) : v === 0 ? '<i class="tcug-no">–</i>' : `<span>${esc(String(v))}</span>`);
  h += `<div class="tcug-two"><section class="tcug-cmp"><h2>Side by Side Comparison</h2><p>See what&rsquo;s included in each plan.</p><div class="tcug-tw"><table><thead><tr><th>Feature</th><th class="f">Basic (Free)</th><th class="e">Enhanced ($${pr.enhanced})</th><th class="p">Premium ($${pr.premium})</th></tr></thead><tbody>`;
  for (const r of rows) h += `<tr><td>${esc(r[0])}</td><td class="f">${cell(r[1], "free")}</td><td class="e">${cell(r[2], "enhanced")}</td><td class="p">${cell(r[3], "premium")}</td></tr>`;
  h += "</tbody></table></div></section>";

  const pd = Object.fromEntries((["enhanced", "premium"] as const).map((k) => [k, { n: P[k][0], p: pr[k], f: P[k][4].slice(0, 5) }]));
  const mini = l ? `<div class="tcug-mini">${li(l.img)}<div><b>${esc(l.name)}</b><small>Listing ID: #${l.wp_id}</small><small>Current plan: <em>${esc(P[tier][0])}</em></small></div></div>` : "";
  const cards = '<p class="tcug-cards"><span>Visa</span><span>Mastercard</span><span>Amex</span><span>Apple Pay</span><span>Google Pay</span></p>';
  h += `<section class="tcug-co tcug-cos"><h2>Ready to Upgrade?</h2>${mini}`;
  if (tier === "premium") h += '<p class="tcug-note">This listing is already Premium. Thank you for supporting Tokunbo Central! Questions? Email <a href="mailto:info@tokunbocentral.com">info@tokunbocentral.com</a>.</p>';
  else {
    h += '<p class="tcug-note">Choose a plan to enter your details and pay securely in one step.</p>';
    if (tier !== "enhanced") h += `<a class="tcug-btn red wide" href="#tcug-checkout" data-tcug-pick="enhanced">Upgrade to Enhanced · $${pr.enhanced}${ic("arrow")}</a>`;
    h += `<a class="tcug-btn gold wide" href="#tcug-checkout" data-tcug-pick="premium">Upgrade to Premium · $${pr.premium}${ic("arrow")}</a>`;
  }
  h += `<p class="tcug-sec">${ic("lock")}Secure payment powered by Stripe</p>${cards}`;
  h += `<p class="tcug-pro">Prefer to pay monthly? <a href="${esc(here + (here.includes("?") ? "&" : "?") + "pro=1")}#tcug-pro">Business Pro is ${pr.pro}/month</a>.</p>`;
  h += "</section></div>";

  // checkout popup
  let m = `<div class="tcug-modal" id="tcug-checkout" role="dialog" aria-modal="true" aria-labelledby="tcug-mt" data-plans="${esc(JSON.stringify(pd))}" data-pick="${esc(pick)}" data-open="${err ? "1" : ""}" hidden><div class="tcug-mp"><button type="button" class="tcug-mx" aria-label="Close">&times;</button><h2 id="tcug-mt">Complete Your Upgrade</h2>`;
  if (err) m += `<p class="tcug-msg err" role="status">${err === "pay" ? "Online payment is unavailable right now. Our team has your request and will email you a payment link." : "Please choose your business, pick a plan and confirm you are the owner or manager."}</p>`;
  m += `<div class="tcug-sum" id="tcug-sum"></div>${mini}`;
  if (tier === "premium") m += '<p class="tcug-note">This listing is already Premium.</p>';
  else if (!signedIn) {
    const back = encodeURIComponent(`${here}#tcug-checkout`);
    m += `<p class="tcug-note">Sign in or join free to claim and upgrade your business. You&rsquo;ll come right back here to finish.</p><a class="tcug-btn red wide" data-tcug-auth href="/sign-in/?redirect_to=${back}">Sign in to continue${ic("arrow")}</a><a class="tcug-btn ghost wide" data-tcug-auth href="/sign-up/?redirect_to=${back}">Join free</a>`;
  } else {
    m += '<form class="tcug-form" method="post" action="/api/services/upgrade/">';
    if (l) m += `<input type="hidden" name="pid" value="${l.wp_id}">`;
    else {
      m += '<label class="tcug-f">Your business<select name="pid" id="tcug-pid" required><option value="">Choose your listing…</option><option value="new">+ My business isn&rsquo;t listed yet – add it now</option>';
      for (const c of await upgradeChoices()) m += `<option value="${c.wp_id}">${esc(c.label)}</option>`;
      const cats = UPGRADE_CATEGORIES.map((c) => `<option>${esc(c)}</option>`).join("");
      m += '</select></label><p class="tcug-small">Not listed yet? <a href="#" data-tcug-new>Add your business here</a> and upgrade in one step.</p>';
      m += `<fieldset class="tcug-new" id="tcug-new" hidden disabled><legend>Your business details</legend><p class="tcug-small">We&rsquo;ll create your listing and our team will review it before it goes live.</p><label class="tcug-f">Business name<input name="nb_name" required maxlength="120"></label><label class="tcug-f">Category<select name="nb_cat" required><option value="">Choose a category…</option>${cats}</select></label><div class="tcug-g2"><label class="tcug-f">City<input name="nb_city" required maxlength="80"></label><label class="tcug-f">State / province<input name="nb_state" maxlength="80"></label></div><div class="tcug-g2"><label class="tcug-f">Country<input name="nb_country" required maxlength="60" value="United States"></label><label class="tcug-f">Business phone<input name="nb_phone" maxlength="40"></label></div><div class="tcug-g2"><label class="tcug-f">Business email<input type="email" name="nb_email" maxlength="120"></label><label class="tcug-f">Website<input type="url" name="nb_web" maxlength="200" placeholder="https://"></label></div><label class="tcug-f">Short description<textarea name="nb_desc" required maxlength="600" rows="3" placeholder="What you offer and who you serve"></textarea></label></fieldset>`;
    }
    m += '<p class="tcug-sel">Select a Plan</p><div class="tcug-rs">';
    if (tier !== "enhanced") m += `<label class="tcug-r"><input type="radio" name="plan" value="enhanced" required><span><b>Enhanced Listing – $${pr.enhanced}</b><small>One-time payment. No subscription.</small></span></label>`;
    m += `<label class="tcug-r"><input type="radio" name="plan" value="premium" required${tier === "enhanced" ? " checked" : ""}><span><b>Premium Listing – $${pr.premium}</b><small>One-time payment. No subscription.</small></span></label></div>`;
    m += '<div class="tcug-g2"><label class="tcug-f">Your role<input name="role" required maxlength="80" placeholder="Owner, manager…"></label><label class="tcug-f">Business email or phone we can verify<input name="verify" required maxlength="120"></label></div><label class="tcug-chk"><input type="checkbox" name="confirm" value="1" required> I own or manage this business and I am allowed to manage its listing.</label>';
    m += `<button type="submit" class="tcug-btn red wide" id="tcug-pay">Continue to Secure Payment${ic("arrow")}</button></form>`;
  }
  m += `<p class="tcug-sec">${ic("lock")}You&rsquo;ll pay on Stripe&rsquo;s secure checkout page, then return here.</p>${cards}</div></div>`;
  h += m;

  if (o.pro) {
    h += `<section class="tcug-prob" id="tcug-pro"><h2>Business Pro (monthly)</h2><div class="tc-pro"><h3>Business Pro · ${pr.pro}/month</h3><ul>${PRO_BENEFITS.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>`;
    h += signedIn
      ? '<p>Online payment is unavailable right now. Email <a href="mailto:info@tokunbocentral.com">info@tokunbocentral.com</a> and our team will set up Business Pro for you.</p></div></section>'
      : `<p><a href="/sign-in/?redirect_to=${encodeURIComponent(BASE)}">Sign in</a> to start Business Pro.</p></div></section>`;
  }

  h += '<section class="tcug-how"><h2>How It Works</h2><div>';
  const st: [string, string, string][] = [["doc", "Choose a Plan", `List for $${pr.listing}, claim an existing listing for $${pr.claim}, or upgrade to Enhanced or Premium.`], ["card", "Complete Payment", "Secure one-time checkout with your preferred method."], ["gear", "Manage Your Listing", "We help set up your profile so you can start connecting."]];
  st.forEach(([k, t, d], n) => { h += `${n ? `<i class="tcug-ar">${ic("arrow")}</i>` : ""}<div class="tcug-st"><b class="tcug-n">${n + 1}</b><span class="tcug-si">${ic(k)}</span><span><b>${esc(t)}</b>${esc(d)}</span></div>`; });
  h += "</div></section>";

  const fq: [string, string][] = [
    ["Is the Basic Listing really free?", "Yes. A Basic listing with your business name, location, one photo and customer reviews is free, forever."],
    ["Can I upgrade later?", "Yes. You can upgrade from Basic to Enhanced or Premium at any time, and from Enhanced to Premium."],
    ["Will my business be verified?", `Yes. Once your listing is live, claim it (a one-time $${pr.claim} claim fee, or included when you upgrade to Enhanced or Premium) and we review proof of ownership (and licences for regulated professions) before showing a Verified badge.`],
    ["Is this a subscription?", "No. Enhanced and Premium are one-time payments. Business Pro is the only monthly option."],
    ["How are the Premium extras set up?", "After payment our team contacts you within 2 business days to add your video, extra photos, announcements, call-to-action button and social media spotlight. Featured placement runs for 30 days from payment."],
  ];
  h += '<div class="tcug-bot"><section class="tcug-faq"><h2>Frequently Asked Questions</h2>';
  for (const [q, a] of fq) h += `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`;
  h += '<details><summary>What is your refund policy?</summary><p>Payments are non-refundable except where we made an error. See our <a href="/terms/">Terms</a>.</p></details>';
  h += `</section><section class="tcug-help" style="--hi:url(${HELP})"><div><h2>Need Help?</h2><p>Have questions about claiming or upgrading your listing? We&rsquo;re here to help.</p><a class="tcug-btn ghost" href="/contact/">${ic("mail")}Contact Us${ic("arrow")}</a></div></section></div></div>`;
  return h;
}

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function Upgrade({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const s = await auth.api.getSession({ headers: await headers() });
  const l = await upgradeListing(Number(one(sp.listing)));
  const err = one(sp.upg).replace(/[^a-z_-]/g, "");
  const pick = ["enhanced", "premium"].includes(one(sp.pick)) ? one(sp.pick) : "";
  const [css, html] = await Promise.all([siteCss("upgrade").catch(() => ""), build({ l, signedIn: Boolean(s), err, pick, pro: one(sp.pro) !== "" })]);
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div dangerouslySetInnerHTML={{ __html: html }} />
      <UpgradeBehaviour />
    </>
  );
}
