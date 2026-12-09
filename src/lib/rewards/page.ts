import { sql } from "@/lib/db";
import { esc, avatarSrc } from "@/lib/write/core";
import { tokenSettings } from "@/lib/admin/tokens";
import { wallet, leaders, rules, invited, statusFrom } from "@/lib/rewards/engine";
import { SPOT_CATS } from "@/lib/admin/tokens";

// Rewards page /rewards/ (WordPress snippet 207, the 2026 mockup design) and the Spotlight-with-tokens block for
// /nominate/ (snippet 199). Numbers come from the live ledger and the rules staff manage in the portal.

const P: Record<string, string> = {
  chat: '<path d="M21 11.5a8.4 8.4 0 0 1-12.6 7.3L3 20.5l1.7-5.1A8.4 8.4 0 1 1 21 11.5z"/>', star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  gift: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8c-1.5-3-5-3.5-5-1s3 1 5 1zM12 8c1.5-3 5-3.5 5-1s-3 1-5 1z"/>',
  ppl: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.5 3.3-5.5 6.5-5.5s5.9 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.6c2 .7 3.2 2.6 3.5 5.4"/>',
  doc: '<path d="M6 3h9l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>', store: '<path d="M4 9l1.5-5h13L20 9M4 9h16v2a3 3 0 0 1-5.3 1.9A3 3 0 0 1 12 14a3 3 0 0 1-2.7-1.1A3 3 0 0 1 4 11zM5 13v7h14v-7M10 20v-4h4v4"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', save: '<path d="M6 3h12v18l-6-4.5L6 21z"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/>',
  list: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M9.5 20h5M12 14v6"/>', hrt: '<path d="M12 20s-7.5-4.6-9.2-9.4C1.6 7 3.8 4 7 4c2 0 3.6 1.2 5 3 1.4-1.8 3-3 5-3 3.2 0 5.4 3 4.2 6.6C19.5 15.4 12 20 12 20z"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>', award: '<circle cx="12" cy="9" r="6"/><path d="M8.5 13.5L7 22l5-3 5 3-1.5-8.5"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>', down: '<path d="M6 9l6 6 6-6"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4.4-7 8-7s7 2.5 8 7"/>', pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  cm: '<path d="M4 5h16v11H8l-4 4z"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
};
const i = (k: string) => `<svg class="tcrz-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k] ?? ""}</svg>`;
const TOKEN_IMG = "/wp-content/uploads/2026/10/tokunbo-central-token.webp";
const coin = (c = "tcrz-coin") => `<img class="${c} tc-token" src="${TOKEN_IMG}" alt="" width="200" height="200" loading="lazy" decoding="async" style="object-fit:contain">`;
const medal = (n: number, color: string) => `<span class="tcrz-md" style="--c:${esc(color)}">${i(["user", "trend", "star", "award", "trophy"][n % 5]!)}</span>`;
const n0 = (n: number) => Math.round(n).toLocaleString("en-US");
const ago = (d: string) => { const s = Math.max(1, (Date.now() - new Date(d).getTime()) / 1000); const u: [number, string][] = [[3600, "min"], [86400, "hour"], [604800, "day"], [2629800, "week"], [31557600, "month"], [Infinity, "year"]]; let p = 60; for (const [lim, w] of u) { if (s < lim) { const v = Math.max(1, Math.floor(s / p)); return `${v} ${w}${v > 1 ? "s" : ""} ago`; } p = lim; } return ""; };

export type RViewer = { id: string; name: string; image: string | null; slug: string; email: string } | null;

export async function rewardsPage(v: RViewer, to = ""): Promise<string> {
  const inn = !!v; const uid = v?.id ?? "";
  const [R, set] = await Promise.all([rules(), tokenSettings()]);
  const amt = (k: string) => (R[k] && R[k]!.enabled ? R[k]!.amount : 0);
  const w = v ? await wallet(v.id) : null;
  const tiers = w?.tiers ?? (await (await import("@/lib/admin/tokens")).currentTiers());
  const bal = w?.bal ?? 0, life = w?.life ?? 0, rank = w?.rank ?? 0, st = w?.status ?? null;
  const purl = v ? `/participant/${v.slug}/` : "/community/";
  const signin = `/sign-in/?redirect_to=${encodeURIComponent("/rewards/")}`, join = "/sign-up/";
  let h = `<div class="tcrz${inn ? "" : " out"}">`;

  h += `<aside class="tcrz-side">`;
  if (v && st) {
    h += `<section class="tcrz-me"><img src="${esc(avatarSrc(v.name, v.image))}" alt="" width="56" height="56"><div><b>${esc(v.name)}</b><small>${esc(st.name)}</small><a href="${purl}">View Profile ${i("arrow")}</a></div></section>`;
    const nav: [string, string, string, number?][] = [["home", "Dashboard", "/my-account/"], ["doc", "My Posts", `${purl}activity/`], ["save", "My Bookmarks", purl], ["gift", "My Rewards", "/rewards/", 1], ["share", "My Referrals", "#refer"], ["list", "My Listings", "/list-your-business/"], ["gear", "Account Settings", `${purl}account/`]];
    h += `<nav class="tcrz-nav">${nav.map((n) => `<a href="${esc(n[2])}"${n[3] ? ' class="on" aria-current="page"' : ""}>${i(n[0])}${esc(n[1])}</a>`).join("")}</nav>`;
  } else {
    h += `<section class="tcrz-me out"><span class="tcrz-mei">${i("user")}</span><div><b>Welcome</b><small>Sign in to see your tokens</small><a href="${esc(signin)}">Sign in ${i("arrow")}</a></div></section>`;
  }
  h += `<section class="tcrz-eng"><span class="tr">${i("trophy")}</span><h3>Engage.<br>Earn.<br>Unlock Perks.</h3><p>Be an active part of the Tokunbo Central community and earn tokens every time you help, share and connect.</p><div class="ph" style="background-image:url(/wp-content/uploads/2026/10/tokunbo-resume-hero-768x512.jpg)"></div><a class="tcrz-btn bur" href="${inn ? "/community/#start" : join}">${inn ? "Start Engaging" : "Join Free"} ${i("arrow")}</a></section></aside><div class="tcrz-main">`;

  h += `<section class="tcrz-hero" style="--bg:url(/wp-content/uploads/2026/10/tokunbo-hero.jpg)"><div class="tx"><h1>Tokunbo <span>Rewards</span></h1><p>Your community engagement deserves recognition.</p><ul><li>${i("chat")}Be Active</li><li>${i("star")}Earn Tokens</li><li>${i("gift")}Unlock Perks</li><li>${i("ppl")}Grow Together</li></ul></div><p class="sc" style="font-family:'Great Vibes',cursive!important;font-weight:400!important">Different Journeys,<br>One Community</p></section>`;

  const curI = st ? st.index : 0;
  let track = `<div class="tcrz-track">`;
  tiers.forEach((t, k) => {
    const nx = tiers[k + 1];
    const rng = nx ? `${n0(t.threshold)}–${n0(nx.threshold - 1)}` : `${n0(t.threshold)}+`;
    const cls = inn ? (k < curI ? " done" : k === curI ? " now" : "") : "";
    track += `<div class="tcrz-tn${cls}">${medal(k, t.color)}<b>${esc(t.name)}</b><small>${rng} tokens</small></div>`;
  });
  track += `</div>`;
  if (v && st) {
    const pct = st.nextAt ? Math.min(100, Math.max(0, Math.floor((100 * (life - st.min)) / Math.max(1, st.nextAt - st.min)))) : 100;
    const lineW = tiers.length > 1 ? (curI / (tiers.length - 1)) * 100 : 0;
    h += `<div class="tcrz-top"><section class="tcrz-tok">${coin("tcrz-coinxl")}<div><small>Your Tokens</small><b>${n0(bal)}</b><p>Keep engaging to earn more tokens and unlock perks.</p><span class="mt"><span>${n0(life)} earned in total</span><span>${rank ? `Leaderboard #${n0(rank)}` : "Not ranked yet"}</span></span></div></section>`;
    h += `<section class="tcrz-card tcrz-prog"><div class="hd"><h2>Your Status Progress</h2><span class="tcrz-pill" style="--c:${esc(st.color)}">${esc(st.name)}</span></div><div class="tcrz-trk" style="--w:${Math.round(lineW * 100) / 100}">${track}</div>`
      + `<div class="tcrz-pb"><i style="width:${pct}%"></i></div><div class="tcrz-pl"><span>${st.next ? `<b>${n0(st.nextAt - life)} tokens</b> to ${esc(st.next)} <em>(${n0(life)} / ${n0(st.nextAt)})</em>` : "You’ve reached the top status. Thank you!"}</span><b>${pct}%</b></div><p class="tcrz-fine">Status comes from tokens earned over time. Spending tokens never lowers it.</p></section>`;
    const [c] = (await sql`select (select count(*)::int from forum_posts where user_id = ${uid} and status = 'publish') posts,
      (select count(*)::int from listing_reviews where user_id = ${uid} and status in ('approved','publish')) revs`) as { posts: number; revs: number }[];
    const refs = await invited(uid);
    h += `<section class="tcrz-card tcrz-imp"><h2>Your Impact</h2><ul><li><span class="ic">${i("chat")}</span><b>${n0(c?.posts ?? 0)}</b><small>Posts &amp; Replies</small></li><li><span class="ic">${i("ppl")}</span><b>${n0(refs[0])}</b><small>People Referred</small></li><li><span class="ic">${i("award")}</span><b>${n0(c?.revs ?? 0)}</b><small>Business Reviews</small></li></ul></section></div>`;
  } else {
    h += `<div class="tcrz-top out"><section class="tcrz-tok">${coin("tcrz-coinxl")}<div><small>Tokunbo Tokens</small><b class="sm">Every contribution counts</b><p>Members earn tokens for starting conversations, helping others and making connections. Spend them to recognise people who make a difference.</p><span class="tcrz-ab"><a class="tcrz-btn gold" href="${join}">Join Free</a><a class="tcrz-btn ghost" href="${esc(signin)}">Sign in</a></span></div></section>`;
    h += `<section class="tcrz-card tcrz-prog"><div class="hd"><h2>Status Levels</h2></div><div class="tcrz-trk" style="--w:0">${track}</div><p class="tcrz-fine">Your status grows with the tokens you earn over time, and spending tokens never lowers it.</p></section></div>`;
  }

  const cards: [string, string, string, string, string, string][] = [
    ["chat", "Join Conversations", "Ask questions, share advice and reply to members across the community.", `+${amt("discussion")} per discussion · +${amt("reply")} per reply`, "/community/#start", "g"],
    ["doc", "Share Your Story", "Inspire others with your experiences of life abroad.", `+${amt("story")} per story`, "/share-your-story/", "y"],
    ["ppl", "Refer a Friend", "Invite others to join the Tokunbo Central community.", `+${amt("invite")} per friend who joins`, inn ? "#refer" : join, "r"],
    ["store", "Add a Listing", "List a business, church or mosque so others can find it.", `+${amt("listing")} when it goes live`, "/list-your-business/", "g2"],
  ];
  h += `<section class="tcrz-sec"><div class="tcrz-sh"><div><h2>Ways to Earn Tokens</h2><p>There are many ways to get rewarded for being an active member of Tokunbo Central.</p></div><button type="button" class="tcrz-btn line" data-tcrz-ways aria-expanded="false">View All Ways to Earn ${i("arrow")}</button></div><div class="tcrz-ways">`;
  for (const c of cards) h += `<a class="tcrz-way ${c[5]}" href="${esc(c[4])}"><span class="ic">${i(c[0])}</span><span class="tx"><b>${esc(c[1])}</b><small>${esc(c[2])}</small><em>${esc(c[3])}</em><span class="go">Earn Tokens ${i("arrow")}</span></span></a>`;
  const ways: [string, string, number, string][] = [
    ["chat", "Start a discussion or ask a question", amt("discussion"), "/community/#start"], ["doc", "Share your story", amt("story"), "/share-your-story/"],
    ["cm", "Reply to someone else’s discussion", amt("reply"), "/community/"], ["star", "Your answer is marked as solved", amt("solved"), "/community/"],
    ["ppl", "Make a new connection", amt("connection"), "/community/participants/"], ["hrt", "Get recognised by another member", amt("recognised"), ""],
    ["clock", "Visit Tokunbo Central (once a day)", amt("visit"), ""], ["user", "Complete your profile (one time, no daily limit)", amt("profile"), ""],
    ["store", "Add a business, church or mosque listing (when it goes live, no daily limit)", amt("listing"), "/list-your-business/"],
    ["share", "Invite someone who joins and confirms their account (no daily limit)", amt("invite"), "#refer"],
  ];
  if (amt("icount")) ways.push(["pin", "Be counted in iCount (one time, no daily limit)", amt("icount"), "/i-count/"]);
  h += `</div><div class="tcrz-all" id="ways" hidden><ul>${ways.filter((x) => x[2] > 0).map((x) => `<li>${i(x[0])}<span>${x[3] ? `<a href="${esc(x[3])}">${esc(x[1])}</a>` : esc(x[1])}</span><b>+${x[2]}</b></li>`).join("")}</ul><p class="tcrz-fine">You can earn up to ${set.daily_pool_cap} tokens a day from activity. Profile, listing, invite and iCount rewards don’t count towards that limit. Replies in your own discussions don’t earn tokens, and tokens are taken back if a post is removed.</p></div></section>`;

  const perks: [string, string, string, string, number, string][] = [
    ["recog", "hrt", "Recognise a Member", "Thank someone who helped you. They’re notified and featured on the Recognition Wall.", amt("recognise"), "r"],
    ["spot", "star", "Tokunbo Spotlight Nomination", "Nominate someone to be celebrated, using tokens instead of the $25 fee.", amt("spotlight"), "y"],
    ["share", "bolt", "Guaranteed Share", "Skip the random draw for content you send us. Refunded if we can’t share it.", amt("share"), "g"],
  ];
  h += `<section class="tcrz-sec" id="spend"><div class="tcrz-sh"><div><h2>Rewards &amp; Perks</h2><p>Spend your tokens on perks for you and the people who lift the community.${inn ? ` You have <b>${n0(bal)}</b> tokens.` : ""}</p></div></div><div class="tcrz-perks">`;
  for (const p of perks) {
    const short = inn && bal < p[4];
    const btn = !inn ? `<a class="tcrz-btn bur" href="${esc(signin)}">${i("lock")}Sign in to Redeem</a>`
      : p[0] === "spot" ? `<a class="tcrz-btn bur${short ? " off" : ""}" href="/nominate/#tctk-nom">Redeem</a>`
      : `<button type="button" class="tcrz-btn bur${short ? " off" : ""}" data-tcrz-open="${p[0]}" aria-controls="tcrz-p-${p[0]}" aria-expanded="false">Redeem</button>`;
    h += `<article class="tcrz-perk"><span class="ic ${p[5]}">${i(p[1])}</span><div><b>${esc(p[2])}</b><small>${esc(p[3])}</small><em>${coin("tcrz-coins")}${n0(p[4])} tokens</em>${short ? `<span class="need">You need ${n0(p[4] - bal)} more</span>` : ""}${btn}</div></article>`;
  }
  h += `</div>`;
  if (v) {
    const toV = to.replace(/^@/, "").replace(/[^a-z0-9-]/gi, "").slice(0, 60);
    h += `<div class="tcrz-panel" id="tcrz-p-recog" data-tcrz-panel="recog"${toV ? "" : " hidden"}><div class="ph"><h3>${i("hrt")}Recognise a member</h3><button type="button" class="x" data-tcrz-close aria-label="Close">${i("x")}</button></div><form class="tcrz-rf" data-tctk-recog><label class="tctk-uf"><span>Member’s username</span><input name="to" value="${esc(toV)}" placeholder="@username" autocomplete="off" required><ul class="tctk-sug" hidden></ul></label><label><span>Why they deserve it</span><textarea name="msg" rows="3" maxlength="400" placeholder="e.g. Thank you for helping me find a church in my new city!" required></textarea></label><button type="submit" class="tcrz-btn green"${bal < amt("recognise") ? " disabled" : ""}>Recognise for ${amt("recognise")} tokens</button></form></div>`;
    const subs = (await sql`select id::text, title, status, received_at, guaranteed_at, guarantee_refund_entry_id from content_submissions where user_id = ${uid} order by received_at desc limit 20`) as { id: string; title: string; status: string; received_at: string; guaranteed_at: string | null; guarantee_refund_entry_id: number | null }[];
    h += `<div class="tcrz-panel" id="tcrz-p-share" data-tcrz-panel="share" hidden><div class="ph"><h3>${i("bolt")}Use a Guaranteed Share credit</h3><button type="button" class="x" data-tcrz-close aria-label="Close">${i("x")}</button></div>`;
    if (subs.length) {
      h += `<ul class="tcrz-subs">${subs.map((s) => `<li><span>${esc(s.title.replace(/^\[(Story|Content)\]\s*/, "") || "Your submission")}<small>Sent ${esc(ago(s.received_at))}</small></span>${s.guarantee_refund_entry_id ? "<em>Refunded</em>" : s.guaranteed_at ? '<em class="ok">Guaranteed</em>' : s.status === "pending" ? `<button type="button" class="tcrz-btn green sm" data-tctk-share="${s.id}"${bal < amt("share") ? " disabled" : ""}>Use credit</button>` : "<em>Reviewed</em>"}</li>`).join("")}</ul>`;
    } else h += `<p class="tcrz-fine">Send us your photos, videos or story first, then come back here to apply a credit.</p><a class="tcrz-btn line" href="/share-your-story/">Send your content ${i("arrow")}</a>`;
    h += `</div>`;
  }
  h += `</section>`;

  h += `<div class="tcrz-row3">`;
  if (v) {
    const rows = (await sql`select amount, kind, note, created_at from token_ledger where user_id = ${uid} order by id desc limit 30`) as { amount: number; kind: string; note: string; created_at: string }[];
    h += `<section class="tcrz-card tcrz-act"><div class="hd"><h2>Recent Reward Activity</h2>${rows.length > 6 ? `<button type="button" class="lk" data-tcrz-more>View All ${i("arrow")}</button>` : ""}</div>`;
    if (rows.length) {
      h += `<table class="tcrz-t"><thead><tr><th>Date</th><th>Activity</th><th>Tokens</th><th>Status</th></tr></thead><tbody>`;
      rows.forEach((r, k) => {
        const a = r.amount, kd = r.kind;
        const stt = a < 0 ? (["clawback", "reversal"].includes(kd) ? ["Taken back", "neg"] : ["Spent", "sp"]) : kd === "refund" ? ["Refunded", "rf"] : ["grant", "adjustment"].includes(kd) ? ["Bonus", "bn"] : ["Earned", "ok"];
        h += `<tr${k >= 6 ? ' class="more" hidden' : ""}><td>${esc(new Date(r.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }))}</td><td>${esc(r.note || kd.charAt(0).toUpperCase() + kd.slice(1))}</td><td class="${a < 0 ? "neg" : "pos"}">${a > 0 ? "+" : ""}${a}</td><td><span class="tcrz-st ${stt[1]}">${stt[0]}</span></td></tr>`;
      });
      h += `</tbody></table>`;
    } else h += `<p class="tcrz-empty">No tokens yet. Start a discussion or reply to someone to earn your first tokens.</p>`;
    h += `</section>`;
    const url = `https://tokunbocentral.com/?ref=${encodeURIComponent(v.slug)}`;
    const refs = await invited(uid);
    const txt = "Join me on Tokunbo Central, the home for Africans abroad: stories, community, jobs, events and a directory of our businesses, churches and mosques.";
    const sh: [string, string, string, string][] = [
      ["WhatsApp", "wa", `https://wa.me/?text=${encodeURIComponent(`${txt} ${url}`)}`, "M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z"],
      ["Facebook", "fb", `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, "M14 8h2V5h-2.5C11 5 10 6.6 10 9v2H8v3h2v7h3v-7h2.4l.6-3h-3V9.3c0-.8.3-1.3 1-1.3z"],
      ["X", "xx", `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(txt)}`, "M5 4l14 16M19 4L5 20"],
      ["LinkedIn", "li", `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`, "M7 10v8M7 6.5v.01M11 18v-5a2.5 2.5 0 0 1 5 0v5M11 10v8"],
      ["Email", "em", `mailto:?subject=${encodeURIComponent("Join me on Tokunbo Central")}&body=${encodeURIComponent(`${txt}\n\n${url}`)}`, "M3.5 6.5h17v11h-17zM4 7l8 6 8-6"],
    ];
    h += `<section class="tcrz-card tcrz-ref" id="refer"><h2>Refer Friends &amp; Earn</h2><p>Invite friends to join Tokunbo Central. When someone joins with your link and confirms their account, you earn <b>${amt("invite")} tokens</b>.</p><div class="tcrz-link"><input readonly value="${esc(url)}" aria-label="Your invite link"><button type="button" class="tcrz-btn green" data-tcrz-copy="${esc(url)}">${i("copy")}Copy</button></div><div class="tcrz-shr"><span>Share on:</span>`;
    for (const x of sh) h += `<a class="${x[1]}" href="${esc(x[2])}"${x[2].startsWith("http") ? ' target="_blank" rel="noopener"' : ""} aria-label="Share on ${x[0]}" title="${x[0]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${x[3]}"/></svg></a>`;
    h += `</div><p class="tcrz-fine">${n0(refs[0])} ${refs[0] === 1 ? "person has" : "people have"} joined with your link${refs[0] ? `, ${n0(refs[1])} confirmed` : ""}. Up to ${R.invite?.limit_value ?? 20} invite rewards a month.</p></section>`;
  } else {
    h += `<section class="tcrz-card tcrz-act"><h2>Your Reward Activity</h2><p class="tcrz-empty">Sign in to see the tokens you’ve earned and spent.</p><span class="tcrz-ab"><a class="tcrz-btn green" href="${esc(signin)}">Sign in</a><a class="tcrz-btn line" href="${join}">Join free</a></span></section>`;
    h += `<section class="tcrz-card tcrz-ref" id="refer"><h2>Refer Friends &amp; Earn</h2><p>Every member gets a personal invite link. When someone joins with it and confirms their account, you earn <b>${amt("invite")} tokens</b>.</p><a class="tcrz-btn bur" href="${join}">Join to get your link ${i("arrow")}</a></section>`;
  }
  const faq: [string, string][] = [
    ["How do I earn tokens?", `You earn tokens automatically for taking part: ${amt("discussion")} for starting a discussion or question, ${amt("story")} for sharing a story, ${amt("reply")} for replying to someone else, ${amt("solved")} when your answer is marked solved, ${amt("connection")} for a new connection, ${amt("recognised")} when someone recognises you and ${amt("visit")} for visiting each day. Activity earns up to ${set.daily_pool_cap} tokens a day. Completing your profile (${amt("profile")}), a listing going live (${amt("listing")}), a friend joining with your link (${amt("invite")})${amt("icount") ? ` and being counted in iCount (${amt("icount")})` : ""} don’t count towards that limit.`],
    ["What can I spend my tokens on?", `Recognising a member (${amt("recognise")} tokens), nominating someone for the Tokunbo Spotlight instead of paying the $25 fee (${amt("spotlight")} tokens), and a Guaranteed Share credit for content you send us (${amt("share")} tokens, refunded if we can’t share it).`],
    ["Do tokens expire?", "No. Tokens don’t expire. Spending them never lowers your status or leaderboard rank, because those come from the tokens you’ve earned over time. Tokens are taken back only if the post that earned them is removed."],
    ["Is this open to all members?", "Yes. Every member with a free Tokunbo Central account earns tokens automatically. There’s nothing to sign up for or pay."],
  ];
  h += `<section class="tcrz-card tcrz-faq"><h2>Frequently Asked Questions</h2>${faq.map((f) => `<details><summary>${esc(f[0])}${i("down")}</summary><p>${esc(f[1])}</p></details>`).join("")}</section></div>`;

  if (v) {
    const lb = await leaders(8);
    h += `<div class="tcrz-row2"><section class="tcrz-card tcrz-lb"><div class="hd"><h2>${i("trend")}Leaderboard</h2><small>Tokens earned over time</small></div><ol>`;
    lb.forEach((l, k) => {
      const s2 = statusFrom(tiers, l.life);
      h += `<li class="${l.user_id === uid ? "me" : ""}"><span class="rk r${k + 1}">${k + 1}</span><a href="${l.slug ? `/participant/${esc(l.slug)}/` : "#"}"><img src="${esc(avatarSrc(l.name, l.image))}" alt="" width="38" height="38" loading="lazy"><span><strong>@${esc(l.slug || "member")}</strong><small style="color:${esc(s2.color)}">${esc(s2.name)}</small></span></a><em>${coin("tcrz-coins")}${n0(l.life)}</em></li>`;
    });
    if (!lb.length) h += `<li class="tcrz-empty">Be the first on the board.</li>`;
    h += `</ol></section>`;
    const wall = (await sql`select r.message, r.created_at, tp.slug to_slug, tu.name to_name, tu.image to_image, fp.slug from_slug from recognitions r
      join "user" tu on tu.id = r.to_user_id left join member_profiles tp on tp.user_id = r.to_user_id left join member_profiles fp on fp.user_id = r.from_user_id
      where r.visibility = 'public' and r.publication = 'published' and r.status = 'active' order by r.id desc limit 4`) as { message: string; created_at: string; to_slug: string | null; to_name: string; to_image: string | null; from_slug: string | null }[];
    h += `<section class="tcrz-card tcrz-wall" id="wall"><div class="hd"><h2>${i("hrt")}Recognition Wall</h2><button type="button" class="lk" data-tcrz-open="recog">Recognise someone ${i("arrow")}</button></div>`;
    h += wall.length ? `<ul>${wall.map((x) => `<li><img src="${esc(avatarSrc(x.to_name, x.to_image))}" alt="" width="36" height="36" loading="lazy"><div><p><b>@${esc(x.to_slug ?? "member")}</b> recognised by @${esc(x.from_slug ?? "member")} <small>${esc(ago(x.created_at))}</small></p><q>${esc(x.message)}</q></div></li>`).join("")}</ul>`
      : `<p class="tcrz-empty">No recognitions yet. Be the first to celebrate someone who helped you.</p>`;
    h += `</section></div>`;
  }
  return h + "</div></div>";
}

/** "Members can nominate with tokens" block shown above the Spotlight form on /nominate/. */
export async function nominateBlock(v: RViewer): Promise<string> {
  const R = await rules(); const cost = R.spotlight?.enabled ? R.spotlight.amount : 0;
  if (!cost) return "";
  let h = `<section class="tctk-nomc" id="tctk-nom"><div class="tctk-nh">${coin("tctk-coinl")}<div><h2>Members can nominate with tokens</h2>`;
  if (!v) return h + `<p>Members can use ${cost} tokens instead of the $25 fee. Tokens are earned by taking part in the community. <a href="/sign-in/?redirect_to=${encodeURIComponent("/nominate/#tctk-nom")}">Sign in</a> or <a href="/rewards/">see how rewards work</a>. Otherwise, use the form below to pay by card.</p></div></div></section>`;
  const { bal } = await wallet(v.id);
  if (bal < cost) return h + `<p>You have ${n0(bal)} tokens. Earn ${n0(cost - bal)} more to nominate with tokens instead of the $25 fee. <a href="/rewards/">How to earn tokens</a>. You can still pay by card using the form below.</p></div></div></section>`;
  h += `<p>You have <b>${n0(bal)} tokens</b>. Use ${cost} of them instead of paying the $25 fee.</p></div><button type="button" class="tctk-nbtn" data-tctk-open>Nominate with ${cost} tokens</button></div>`;
  const [fn, ...rest] = v.name.trim().split(/\s+/);
  h += `<form class="tctk-nf" data-tctk-nom hidden><fieldset><legend>Your details</legend><div class="g2"><label>First name *<input name="ynf" value="${esc(fn ?? "")}" required></label><label>Last name *<input name="ynl" value="${esc(rest.join(" "))}" required></label></div><p class="tctk-fine">We’ll reply to ${esc(v.email)}.</p></fieldset>`
    + `<fieldset><legend>Who are you nominating?</legend><div class="g2"><label>First name *<input name="nnf" required></label><label>Last name *<input name="nnl" required></label></div><label>City and country where they live *<input name="city" required></label><div class="g2"><label>Nominee’s email (optional)<input type="email" name="nem"></label><label>Social media handle (optional)<input name="soc"></label></div>`
    + `<label>Spotlight category *<select name="cat" required><option value="">Select a category</option>${Object.entries(SPOT_CATS).map(([k, x]) => `<option value="${k}">${esc(x)}</option>`).join("")}</select></label><label>Why do they deserve the Spotlight? *<textarea name="why" rows="6" minlength="50" required></textarea></label><label>Link to a video or more information (optional)<input type="url" name="url" placeholder="https://"></label><p class="tctk-fine">Have photos or a video? Reply to our confirmation email with them.</p></fieldset>`
    + `<label class="ck"><input type="checkbox" name="c1" value="1" required> The information I have provided is accurate.</label><label class="ck"><input type="checkbox" name="c2" value="1" required> I have the nominee’s permission to share their name, story, photos and video on the Tokunbo Central website and social media.</label>`
    + `<button type="submit" class="tctk-nbtn">Submit nomination, use ${cost} tokens</button><p class="tctk-msg" role="status"></p></form>`;
  return h + `</section>`;
}

/** Shown on /share-your-story/ for signed-in members. */
export async function shareBlock(v: RViewer): Promise<string> {
  if (!v) return "";
  const R = await rules(); if (!R.share?.enabled) return "";
  const { bal } = await wallet(v.id);
  return `<section class="tctk-nomc"><div class="tctk-nh">${coin("tctk-coinl")}<div><h2>Want your content guaranteed a share?</h2><p>After you send it, use a Guaranteed Share credit (${R.share.amount} tokens) from your <a href="/rewards/#spend">Rewards page</a> to skip the random selection. You have ${n0(bal)} tokens.</p></div></div></section>`;
}
