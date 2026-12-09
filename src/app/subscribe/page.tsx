import type { Metadata } from "next";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { coverPath } from "@/lib/content";
import { sql } from "@/lib/db";
import { homeTiles, shortNum } from "@/lib/home";
import { SUB_CSS, SUB_ICONS, subSvg } from "@/lib/subscribe-assets";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Subscribe or Join", alternates: { canonical: "/subscribe/" } };

const ic = (k: string) => subSvg(SUB_ICONS[k] ?? "");
const arrow = subSvg('<path d="M5 12h14M13 6l6 6-6 6"/>');
const yes = `<i class="y" aria-label="Yes">${subSvg('<path d="m7 12 3.5 3.5L17 9"/>')}</i>`;
const no = `<i class="n" aria-label="No">${subSvg('<path d="M8 12h8"/>')}</i>`;
const li = (a: string[]) => a.map((x) => `<li>${ic("ok")}${x}</li>`).join("");
const BEEHIIV = "373b3ed1-2dd5-490a-85dc-ddffde407273";

// Subscribe or join (WordPress page 3362, [tc_subscribe] in snippet 81). The newsletter box is the Beehiiv embed.
export default async function Subscribe() {
  const s = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  const signedIn = !!s?.user;
  const [late] = (await sql`select m.source_url from posts p join media m on m.wp_id = p.featured_media_wp
    where p.status = 'publish' order by p.published_at desc nulls last limit 1`) as { source_url: string }[];
  const tiles = await homeTiles().catch(() => []);
  const mem = tiles.find((t) => t.key === "members");

  let a = `<section class="tcsb-hero" style="--hi:url(/wp-content/uploads/2026/10/tokunbo-home-hero.jpg)"><div class="tcsb-hin"><p class="tcsb-eye">Subscribe or join</p><h1 class="tcsb-h1">Stay Connected<br><span>Your Way</span></h1><p>Get the latest news, opportunities and community updates from Tokunbo Central. Subscribe to our newsletter or join the community for a fuller experience.</p></div><p class="tcsb-script" aria-hidden="true">African Roots.<br>Global Living.<br>The Best of Both Worlds.</p></section>`;
  a += `<div class="tcsb-two"><section class="tcsb-c nl" id="newsletter"><div class="tcsb-ch"><span class="tcsb-ci">${ic("mail")}</span><div><p class="tcsb-k">Newsletter</p><h2>Subscribe to The Tokunbo Letter</h2><p>Every Wednesday: the week&rsquo;s gist, one money tip, and where the owambe is.</p></div></div>`;
  a += `<div class="tcsb-cb"><ul class="tcsb-ul">${li(["Latest news and trending stories", "Community highlights and success stories", "Events near you and online", "Job opportunities and resources", "Announcements from Tokunbo Central"])}</ul>`;
  const cover = coverPath(late?.source_url ?? null);
  if (cover) a += `<div class="tcsb-mock" aria-hidden="true"><b class="tcsb-mb">Tokunbo<span>Central</span></b><span class="tcsb-mi" style="background-image:url(${cover})"></span><b>Top Stories This Week</b><i></i><i class="s"></i><em>Read more</em></div>`;
  a += `</div><div class="tcsb-form tcsb-bh"><div class="tc-bh-form"><script async src="https://subscribe-forms.beehiiv.com/v3/loader.js" data-beehiiv-form="${BEEHIIV}"></script><script async src="https://subscribe-forms.beehiiv.com/attribution.js"></script></div>`;

  let b = `<p class="tcsb-note">It&rsquo;s free and you can unsubscribe any time. We never sell your email. <a href="/privacy-policy/">Privacy</a></p></div></section>`;
  b += `<section class="tcsb-c ac"><div class="tcsb-ch"><span class="tcsb-ci">${ic("ppl")}</span><div><p class="tcsb-k">Account</p><h2>Join Tokunbo Central</h2><p>Become a member and unlock more features on Tokunbo Central.</p></div></div>`;
  b += `<div class="tcsb-cb"><ul class="tcsb-ul">${li(["Join discussions and ask questions", "Reply to and share community posts", "Save stories to read later", "Follow members you like", "Post in the community forum", "Claim and manage your business listing", "Post jobs and build your resume"])}</ul>`;
  b += `<div class="tcsb-acm" aria-hidden="true"><b>${signedIn ? "Welcome back!" : "Your account"}</b><span>${ic("doc")}My Posts</span><span>${ic("save")}Saved Items</span><span>${ic("store")}My Businesses</span><span>${ic("bag")}My Jobs</span><span>${ic("gear")}Settings</span></div></div>`;
  b += signedIn
    ? `<a class="tcsb-btn red" href="/my-account/">Go to My Account ${arrow}</a><p class="tcsb-note">You are already a member. Welcome back!</p>`
    : `<a class="tcsb-btn red" href="/sign-up/">Join Tokunbo Central ${arrow}</a><p class="tcsb-note">It&rsquo;s free and only takes a minute. Already a member? <a href="/sign-in/">Sign in</a></p>`;
  b += `</section></div>`;
  const rows: [string, string, boolean][] = [
    ["mail", "Updates by email", true], ["doc", "Read stories, events and opportunities", true], ["chat", "Join discussions and comment", false],
    ["chat", "Post questions in the community forum", false], ["ppl", "Follow members you like", false], ["store", "Claim and manage a business listing", false],
    ["save", "Save stories and personalise your experience", false], ["bag", "Post jobs and build a resume", false],
  ];
  b += `<section class="tcsb-cmp"><div class="tcsb-cr tcsb-chd"><div><h2>Side by Side Comparison</h2><p>Not sure which option you need? Here&rsquo;s a quick comparison.</p></div><div class="g">${ic("mail")}<b>Newsletter<br>(Subscribe)</b></div><div class="r">${ic("ppl")}<b>Account<br>(Join)</b></div></div>`;
  for (const r of rows) b += `<div class="tcsb-cr"><div>${ic(r[0])}${r[1]}</div><div class="g">${r[2] ? yes : no}</div><div class="r">${yes}</div></div>`;
  b += `<p class="tcsb-cn">Account members get email alerts for replies and mentions. The weekly newsletter is a separate, optional subscription.</p></section>`;
  const fq: [string, string][] = [
    ["Is the newsletter really free?", "Yes. The Tokunbo Letter is free and always will be. We never sell your email."],
    ["Do I need an account to subscribe to the newsletter?", "No. Just enter your email above. You can join the community any time later."],
    ["Can I join the community later?", "Yes. Create a free account whenever you are ready. It only takes a minute."],
    ["What kind of content will I receive?", "Every Wednesday: the week&rsquo;s gist, one money tip, and where the owambe is, plus the best stories, jobs and events from the site."],
    ["How do I unsubscribe?", "Every email has an unsubscribe link at the bottom. One click and you are off the list."],
  ];
  b += `<div class="tcsb-bot"><section class="tcsb-faq"><h2>Frequently Asked Questions</h2>${fq.map((x) => `<details><summary>${x[0]}</summary><p>${x[1]}</p></details>`).join("")}`;
  b += `</section><section class="tcsb-com"><span class="tcsb-cimg" style="background-image:url(/wp-content/uploads/2026/10/tokunbo-cm-hero.jpg)"></span><div><h2>Be Part of a Global African Community</h2><p>Join Africans around the world who are staying informed, connected and empowered through Tokunbo Central.</p>${mem ? `<p class="tcsb-big"><b>${shortNum(mem.n)}</b>${mem.label}</p>` : ""}<a class="tcsb-lnk" href="/community/">Visit the Community ${arrow}</a></div></section>`;
  b += `<section class="tcsb-help"><span class="tcsb-ci">${ic("help")}</span><h2>Need Help?</h2><p>Have questions about subscribing or joining? We&rsquo;re here to help.</p><a class="tcsb-btn ghost" href="/contact/">${ic("mail")}Contact Us ${arrow}</a></section></div>`;

  return (
    <div className="wrap tcsb-wrap">
      <style dangerouslySetInnerHTML={{ __html: SUB_CSS }} />
      <div className="tcsb" dangerouslySetInnerHTML={{ __html: a + b }} />
    </div>
  );
}
