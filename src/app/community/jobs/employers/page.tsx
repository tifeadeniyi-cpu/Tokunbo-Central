import type { Metadata } from "next";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { siteCss } from "@/lib/home";

// Employers landing page, ported from WordPress snippet 111 ("TC: Employers page redesign"). Markup is the
// snippet's own so its stylesheet (site_css 'employers', db/280) applies unchanged. Prices come from job_products.

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Hire African Talent: Post a Job | Tokunbo Jobs for Employers",
  description: "Post jobs, connect with skilled professionals from the African diaspora, and grow your team with confidence.",
  alternates: { canonical: "https://tokunbocentral.com/community/jobs/employers/" },
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const i = (d: string) => `<svg class="tcem-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ar = () => i('<path d="M5 12h14M13 6l6 6-6 6"/>');
const P: Record<string, string> = {
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.2c3 .2 5.5 2.6 5.5 5.8"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  hand: '<path d="M2 12l4-4 4 2 4-3 3 3-5 5"/><path d="M22 12l-4-4M7 15l2 2M10 13l3 3M13 12l2 2"/>',
  doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
  laptop: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  brief: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 13h18"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"/>',
  build: '<path d="M4 21V5l8-2v18M12 9h8v12M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2"/>',
  head: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="2.5" y="14" width="4" height="6" rx="1.5"/><rect x="17.5" y="14" width="4" height="6" rx="1.5"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
};
const ic = (k: string) => i(P[k] ?? "");
const li = (items: string[]) => `<ul>${items.map((t) => `<li>${ic("check")}${t}</li>`).join("")}</ul>`;
const IMG = { hero: "/wp-content/uploads/2026/10/tokunbo-services.jpg", pool: "/wp-content/uploads/2026/10/tokunbo-ad-book.jpg", final: "/wp-content/uploads/2026/10/tokunbo-dash-hero.jpg" };

async function build(logged: boolean, unavailable: boolean) {
  const rows = (await sql`select key, price_minor from job_products where active`.catch(() => [])) as { key: string; price_minor: string }[];
  const price = (k: string, d: number) => { const r = rows.find((x) => x.key === k); return r ? Number(r.price_minor) / 100 : d; };
  const usd = (n: number) => n.toFixed(2);
  const p1 = price("job", 39.99), p3 = price("jobpack", 99.99), p10 = price("jobpack10", 199.99), mo = price("hire_monthly", 49.99);
  const per = (amt: number, n: number) => `$${(amt / n).toFixed(2)} per job`;
  const post = "/community/jobs/post/", dash = "/community/jobs/dashboard/", cands = "/community/jobs/candidates/";
  const acct = logged ? [dash, "Employer Dashboard"] : [`/sign-up/?redirect_to=${encodeURIComponent(post)}`, "Create an Employer Account"];

  let o = '<div class="tcem" id="tcemx">';
  o += '<section class="tcem-hero"><div class="tcem-ht"><nav class="tcem-crumb" aria-label="Breadcrumb"><a href="/">Home</a><span>›</span><a href="/community/jobs/">Jobs &amp; Careers</a><span>›</span><b>For Employers</b></nav>';
  o += '<p class="tcem-eye">For Employers</p><h1>Find Exceptional African Talent</h1><p class="tcem-lead">Post jobs, connect with skilled professionals, and grow your team with confidence.</p>';
  o += `<div class="tcem-cta"><a class="tcem-btn" href="${post}">Post a Job ${ar()}</a><a class="tcem-btn line" href="${esc(acct[0]!)}">${esc(acct[1]!)} ${ar()}</a></div></div>`;
  o += `<div class="tcem-hi"><img src="${IMG.hero}" alt="Smiling professional in a modern office with his team" fetchpriority="high"><p class="tcem-script">Great People.<br>Stronger Businesses.<br>A More Connected<br>Global Africa.</p></div>`;
  o += `<ul class="tcem-feat"><li><span>${ic("people")}</span>Access a global<br>African talent pool</li><li><span class="g">${ic("shield")}</span>Automatic checks,<br>live in minutes</li><li><span class="w">${ic("target")}</span>Simple and<br>affordable pricing</li><li><span>${ic("hand")}</span>Dedicated support<br>from our team</li></ul></section>`;
  o += `<section class="tcem-band"><div>${ic("people")}<p><b>Diaspora Community</b>Africans abroad in the U.S., Canada, U.K. and beyond</p></div><div>${ic("doc")}<p><b>Diverse Industries</b>From caregiving and retail to tech</p></div><div>${ic("globe")}<p><b>Global Reach</b>Tap into African talent worldwide</p></div><div>${ic("shield")}<p><b>Trusted Platform</b>Safe, secure and community-focused</p></div></section>`;

  const steps: [string, string, string][] = [["laptop", "Create an Account", "Sign up as an employer in minutes."], ["doc", "Post a Job", "Share the role, requirements and how to apply."], ["people", "Get Qualified Candidates", "Reach skilled, diverse professionals from our community."], ["gear", "Hire with Confidence", "Manage applications and grow your team."]];
  o += '<section class="tcem-sec"><div class="tcem-sh"><div><h2>How It Works</h2><p class="tcem-sub">Post a job and start receiving qualified candidates in a few simple steps.</p></div></div><ol class="tcem-steps">';
  steps.forEach(([k, h, p], n) => { o += `<li><b>${n + 1}</b>${ic(k)}<h3>${esc(h)}</h3><p>${esc(p)}</p></li>`; });
  o += "</ol></section>";

  o += '<section class="tcem-sec" id="plans"><div class="tcem-sh"><div><h2>Choose a Plan That Fits Your Hiring Needs</h2><p class="tcem-sub">Simple, transparent pricing with no hidden fees.</p></div></div>';
  if (unavailable) o += '<p class="tcem-alert">Online payment is unavailable right now. Please try again shortly, or email <a href="mailto:info@tokunbocentral.com">info@tokunbocentral.com</a>.</p>';
  o += '<div class="tcem-plans">';
  o += `<div class="tcem-plan"><h3>Single Job Posting</h3><p class="tcem-price"><b>$${usd(p1)}</b><span>/ 30 days</span></p><p class="tcem-for">Best for a single hire.</p>${li(["1 job posting", "Active for 30 days", "Preview before you pay", "Goes live automatically after payment", "Candidate search while your job is live"])}<a class="tcem-btn" href="${post}?plan=single">Get Started ${ar()}</a></div>`;
  o += `<div class="tcem-plan"><h3>3 Job Postings</h3><p class="tcem-price"><b>$${usd(p3)}</b><span>one time</span></p><p class="tcem-for">For a few roles this year.</p>${li(["3 job postings", "Use them within 12 months", "Each active for 30 days", "Goes live automatically", per(p3, 3)])}<a class="tcem-btn" href="${post}?plan=pack">Get Started ${ar()}</a></div>`;
  o += `<div class="tcem-plan pop"><span class="tcem-badge">Best Value</span><h3>10 Job Postings</h3><p class="tcem-price"><b>$${usd(p10)}</b><span>one time</span></p><p class="tcem-for">For growing teams.</p>${li(["10 job postings", "Use them within 12 months", "Each active for 30 days", "Goes live automatically", per(p10, 10)])}<a class="tcem-btn wine" href="${post}?plan=pack10">Get Started ${ar()}</a></div>`;
  // Business is a Stripe subscription; until card payments arrive the button says payment is unavailable, as WordPress did without a payment link.
  o += `<div class="tcem-plan biz"><h3>Business</h3><p class="tcem-price"><b>$${usd(mo)}</b><span>/ month</span></p><p class="tcem-for">Monthly subscription for ongoing hiring.</p>${li(["Up to 20 job postings every month", "Each listing stays live for 12 months", "Refresh each listing to the top once a month", "Candidate search while subscribed", "Company name and logo on every job", "Cancel anytime"])}<a class="tcem-btn gold" href="/community/jobs/employers/?pay=unavailable#plans">Subscribe ${ar()}</a></div>`;
  o += `</div><p class="tcem-note">Prices in USD. Pay securely by card through Stripe. You pay after you preview your job, and it goes live automatically once payment clears.${logged ? "" : " You will be asked to sign in or create a free account first."}</p></section>`;

  const tools: [string, string, string, string, string][] = [["brief", "Employer Dashboard", "Manage jobs and applications easily.", dash, ""], ["user", "Candidate Search", "Find talent by skills, location and experience.", cands, "w"], ["build", "Company Profile", "Showcase your brand in the Tokunbo Directory.", "/list-your-business/", "y"], ["doc", "Hiring Resources", "Tips, guides and best practices.", "/category/career/", "b"], ["head", "Support", "Get help from our dedicated team.", "/contact/", "g"]];
  o += '<section class="tcem-sec"><div class="tcem-sh"><div><h2>Employer Tools &amp; Resources</h2><p class="tcem-sub">Everything you need to find, attract and hire the right talent.</p></div></div><div class="tcem-tools">';
  for (const [k, t, s, h, c] of tools) o += `<a href="${h}"><span class="${c}">${ic(k)}</span><b>${esc(t)}</b><small>${esc(s)}</small></a>`;
  o += "</div></section>";
  o += `<section class="tcem-pool"><div class="tcem-pi" style="background-image:url(${IMG.pool})"><p class="tcem-script2">Skilled.<br>Motivated.<br>Culturally Connected.<br>Ready to Make an Impact.</p></div><div class="tcem-pt"><h2>Access a Diverse and Global Talent Pool</h2><p>From customer service and administration to healthcare, technology, education, logistics and more, find professionals who bring the skills, experience and cultural understanding your business needs.</p><a class="tcem-btn" href="${cands}">Search Candidate Profiles ${ar()}</a></div></section>`;

  const faq: [string, string][] = [
    ["Which plan should I choose?", "A Single Job Posting is live for 30 days. 3 Job Postings and 10 Job Postings give you postings to use within 12 months, each live for 30 days. Business is our monthly subscription: up to 20 jobs every month, each live for 12 months and refreshable to the top once a month, for as long as you subscribe."],
    ["How quickly does my job go live?", "Right away. Every job goes through automatic safety checks and goes live as soon as payment clears, usually within minutes. Anything that looks like a scam is held for our team to check, usually within one business day."],
    ["Can I cancel the Business plan?", "Yes. Cancel anytime from your employer dashboard. Your plan stays active until the end of the month you have paid for, and jobs you have already posted stay live for their full 12 months."],
    ["Can I search candidates before I post?", "Yes. Candidate search is included while you have a live job or an active Business plan, and short search passes are also available."],
  ];
  o += '<section class="tcem-sec"><div class="tcem-sh"><div><h2>Questions Employers Ask</h2><p class="tcem-sub">Still unsure? <a href="/contact/">Talk to our team</a>.</p></div></div><div class="tcem-faq">';
  faq.forEach(([q, a], n) => { o += `<details${n === 0 ? " open" : ""}><summary>${esc(q)}${ic("chev")}</summary><p>${esc(a)}</p></details>`; });
  o += "</div></section>";
  o += `<section class="tcem-final"><div><h2>Ready to Grow Your Team?</h2><p>Post a job today and connect with exceptional African talent across the globe.</p></div><a class="tcem-btn gold" href="${post}">Post a Job ${ar()}</a><div class="tcem-fi" style="background-image:url(${IMG.final})"></div></section>`;
  return o + "</div>";
}

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function Employers({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const s = await auth.api.getSession({ headers: await headers() });
  const [css, html] = await Promise.all([siteCss("employers").catch(() => ""), build(Boolean(s), sp.pay === "unavailable")]);
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Caveat:wght@600&display=swap" />
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}
