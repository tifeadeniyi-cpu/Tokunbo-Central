import "server-only";
import {
  esc, icon, num, md, mdy, mdt, mdyt, ago, localInput, trimWords, strip, words, avatar, cats, myStories, series, periodReads, respRows,
  storyUrl, authorUrl, PLATFORMS, TZ, type Me, type Profile, type Story, type St, type Idea, type Resp, embedFor,
} from "@/lib/write/core";

/* Write for Tokunbo pages, ported from WordPress snippets 220 (tcwu dashboard UI) and 233 (tcwv 2026 layout). */

export const wurl = (a: Record<string, string | number> = {}) => {
  const q = new URLSearchParams(Object.entries(a).map(([k, v]) => [k, String(v)])).toString();
  return `/write/${q ? "?" + q : ""}`;
};
const SETTINGS = "/my-account/";

const WU: Record<string, string> = {
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  doc: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  img: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  play: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5v5l4.5-2.5z" fill="currentColor"/>',
  quote: '<path d="M7 7h4v4H8a3 3 0 0 0 3 3v3a6 6 0 0 1-6-6V9a2 2 0 0 1 2-2zM15 7h4v4h-3a3 3 0 0 0 3 3v3a6 6 0 0 1-6-6V9a2 2 0 0 1 2-2z"/>',
  ul: '<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/>',
  ol: '<path d="M10 6h11M10 12h11M10 18h11M4 4v4M3 18h3l-3 3h3M3 11a1.5 1.5 0 1 1 2.5 1L3 14h3"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
};
const i = (k: string) => (WU[k] ? icon(WU[k]!) : "");

const WV: Record<string, string> = {
  pen: WU.pen!, home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', doc: WU.doc!,
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', chat: WU.chat!, chart: '<path d="M3 20h18"/><path d="M6 16l4-5 3 3 5-7"/>',
  draft: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M9 15l2 2 4-4"/>', bm: '<path d="M6 3h12v18l-6-4-6 4z"/>', user: WU.user!,
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  help: '<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><path d="M21 15a2 2 0 0 1-2 2h-1v-5h3zM3 15a2 2 0 0 0 2 2h1v-5H3z"/>', eye: WU.eye!,
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>', arrow: WU.arrow!,
  ext: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>', plus: WU.plus!,
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  dots: '<circle cx="12" cy="5" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="19" r="1.4" fill="currentColor"/>',
  check: WU.check!, trash: WU.trash!,
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
};
const v = (k: string, s = 18) => (WV[k] ? `<svg class="tcwv-i" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${WV[k]}</svg>` : "");

export function pill(st: St | "new", note = false) {
  const m: Record<string, [string, string]> = { draft: ["Draft", "dr"], pending: ["In review", "pe"], future: ["Scheduled", "fu"], publish: ["Live", "li"] };
  if (st === "draft" && note) return '<span class="pill rt">Returned</span>';
  return m[st] ? `<span class="pill ${m[st]![1]}">${m[st]![0]}</span>` : "";
}
const checked = (b: boolean) => (b ? ' checked="checked"' : "");
const selected = (b: boolean) => (b ? ' selected="selected"' : "");

/* ---------- landing (signed out / not an author yet) ---------- */
export async function landing(me: Me | null, p: Profile | null) {
  let o = '<div class="tcwu tcwu-land">';
  o += '<section class="lh"><div class="tx"><p class="eye">Become an author</p><h1>Write for <em>Tokunbo Central</em></h1><p class="sub">Share your story, your expertise and your culture with Africans abroad. Publish on our blog, build your author profile and see how readers respond.</p>';
  o += '<ul class="bn">';
  for (const b of [["pen", "Write and schedule", "A clean editor, drafts, and scheduling for the exact day and time you want."], ["chart", "Track your insights", "Daily reads, top stories and responses for everything you publish."], ["chat", "Talk with readers", "Reply to responses on your stories and build your audience."], ["user", "Your author profile", "Your links on every platform, plus your video, podcast or portfolio."]]) o += `<li><span>${i(b[0]!)}</span><b>${esc(b[1])}</b><small>${esc(b[2])}</small></li>`;
  o += "</ul>";
  if (!me) o += `<div class="bt"><a class="btn w" href="/sign-up/">Join to start writing ${i("arrow")}</a><a class="btn gh" href="/sign-in/?redirect_to=%2Fwrite%2F">I have an account</a></div>`;
  else o += `<div class="bt"><a class="btn w" href="#tcwu-join">Become an author ${i("arrow")}</a></div>`;
  o += `</div><div class="art" aria-hidden="true"><div class="cd"><i class="a"></i><i class="b"></i><i class="c"></i><i class="d"></i><span class="st">${i("chart")}<b>Reads this week</b></span><span class="bars"><i style="height:30%"></i><i style="height:52%"></i><i style="height:41%"></i><i style="height:70%"></i><i style="height:58%"></i><i style="height:86%"></i><i style="height:74%"></i></span></div></div></section>`;
  o += '<section class="hw"><h2>How it works</h2><ol><li><b>1</b><span><strong>Join as an author</strong>Tell readers who you are and what you write about.</span></li><li><b>2</b><span><strong>Write your story</strong>Draft, add images or a video, and pick when it should go live.</span></li><li><b>3</b><span><strong>Our editor reviews it</strong>We check every first story for quality and fit, usually within 2 working days.</span></li><li><b>4</b><span><strong>Publish and grow</strong>Track reads, reply to readers and keep writing.</span></li></ol></section>';
  o += '<section class="gl"><h2>Writing guidelines</h2><ul>';
  for (const g of ["Write for Africans abroad: life, culture, careers, food, family, faith, money, travel and the stories that connect us.", "Your work must be original and yours to publish. Credit quotes and sources, and only use images you have the right to use.", "Be kind and constructive. No hate, harassment, misinformation or explicit content.", "No sales pitches or paid promotion inside stories. Brands can promote through our Promote page.", "Our editor may make light edits for clarity, or return a story with notes before it goes live.", "Authors keep ownership of their work and give Tokunbo Central the right to publish and share it."]) o += `<li>${i("check")}${esc(g)}</li>`;
  o += "</ul></section>";
  if (me && p) {
    o += '<section class="jf" id="tcwu-join"><h2>Become an author</h2><p class="lead">This creates your author profile. You can add your social links, video and podcast right after.</p><form class="tcwu-form" data-act="tcwr_join">';
    o += `<label>Name readers will see<input name="name" required maxlength="60" value="${esc(me.name)}"></label>`;
    o += `<label>Headline <small>(optional)</small><input name="headline" maxlength="120" placeholder="e.g. Nurse in Manchester writing about health and family" value="${esc(p.headline)}"></label>`;
    o += `<label>Short bio<textarea name="bio" rows="4" maxlength="1200" required placeholder="Who you are, where you are and what you love writing about.">${esc(p.bio)}</textarea></label>`;
    o += '<fieldset><legend>Topics you will write about</legend><div class="chips">';
    for (const c of await cats()) o += `<label class="cp"><input type="checkbox" name="topics[]" value="${c.id}"${checked(p.topics.includes(c.id))}><span>${esc(c.name)}</span></label>`;
    o += `</div></fieldset><label class="ag"><input type="checkbox" name="agree" value="1" required> I have read and agree to the writing guidelines.</label><button class="btn w" type="submit">Create my author profile ${i("arrow")}</button><p class="msg" role="status"></p></form></section>`;
  }
  return o + "</div>";
}

export const pausedHtml = '<div class="tcwu"><div class="card em"><p>Your author account is paused. Please contact <a href="mailto:info@tokunbocentral.com">info@tokunbocentral.com</a>.</p></div></div>';

type Q = Record<string, string | undefined>;
type Ctx = { me: Me; p: Profile; trusted: boolean; q: Q; all: Story[] };

/* ---------- tabs (snippet 220) ---------- */
async function tabHome(c: Ctx) {
  const range = [7, 30, 90].includes(Number(c.q.range)) ? Number(c.q.range) : 30;
  const cnt = { draft: 0, pending: 0, future: 0, publish: 0 };
  const live: Story[] = [];
  for (const s of c.all) { cnt[s.status]++; if (s.status === "publish") live.push(s); }
  const ser = await series(live.map((s) => s.id), range);
  const vals = ser.map((x) => x[1]);
  const rv = vals.reduce((a, b) => a + b, 0);
  const tot = live.reduce((a, s) => a + s.views, 0), resp = live.reduce((a, s) => a + s.responses, 0);
  let o = '<div class="rg"><h2>Insights</h2><div class="seg" role="group" aria-label="Date range">';
  for (const r of [7, 30, 90]) o += `<a href="${esc(wurl({ tab: "home", range: r }))}"${r === range ? ' class="on"' : ""}>${r} days</a>`;
  o += "</div></div><div class=\"tiles\">";
  for (const t of [["eye", num(rv), `Reads, last ${range} days`], ["chart", num(tot), "Total reads"], ["chat", num(resp), "Comments"], ["doc", String(cnt.publish), "Live stories"], ["cal", String(cnt.future), "Scheduled"], ["clock", String(cnt.pending), "In review"]]) o += `<div class="tl"><span>${i(t[0]!)}</span><b>${esc(t[1])}</b><small>${esc(t[2])}</small></div>`;
  o += "</div>";
  const mx = Math.max(1, ...vals), w = 100 / ser.length;
  o += `<section class="card ch"><div class="chh"><h3>Daily reads</h3><small>${esc(md(ser[0]![0] + "T12:00:00Z") + " – " + md(Date.now()))}</small></div><div class="bars" role="img" aria-label="${esc(`${rv} reads in the last ${range} days`)}">`;
  for (const [d, n] of ser) o += `<span class="b" style="width:${Math.round(w * 1000) / 1000}%"><i style="height:${Math.max(n ? 4 : 1, Math.round((n / mx) * 100))}%"${n ? "" : ' class="z"'}></i><em>${esc(md(d + "T12:00:00Z") + ": " + n)}</em></span>`;
  o += `</div><div class="axs"><span>${esc(md(ser[0]![0] + "T12:00:00Z"))}</span><span>Peak ${Math.max(...vals)}</span><span>Today</span></div>`;
  if (!live.length) o += '<p class="em">Your reads will appear here once your first story is live.</p>';
  o += '<p class="fn">Reads count real visitors once per day per story (bots are excluded). Daily tracking began Oct 29, 2026.</p></section>';
  const per = await periodReads(live.map((s) => s.id), range);
  const rows = live.map((s) => ({ s, p: per.get(s.id) ?? 0 })).sort((a, b) => b.p - a.p || b.s.views - a.s.views);
  o += '<section class="card"><h3>Top stories</h3>';
  if (!rows.length) o += `<p class="em">No live stories yet. <a href="${esc(wurl({ tab: "write" }))}">Write your first story</a>.</p>`;
  else {
    o += `<table class="tb"><thead><tr><th>Story</th><th>Reads (${range}d)</th><th>Total reads</th><th>Comments</th></tr></thead><tbody>`;
    for (const r of rows.slice(0, 10)) o += `<tr><td><a href="${esc(r.s.path)}">${esc(strip(r.s.title))}</a><small>${esc(r.s.published ? mdy(r.s.published) : "")}</small></td><td>${r.p.toLocaleString("en-US")}</td><td>${r.s.views.toLocaleString("en-US")}</td><td>${r.s.responses}</td></tr>`;
    o += "</tbody></table>";
  }
  o += "</section>";
  const up = c.all.filter((s) => s.status === "future" || s.status === "pending").slice(0, 5);
  if (up.length) {
    o += '<section class="card"><h3>Coming up</h3><ul class="up">';
    for (const s of up) o += `<li>${pill(s.status)}<a href="${esc(wurl({ tab: "write", id: s.id }))}">${esc(strip(s.title))}</a><small>${esc(s.status === "future" && s.scheduled ? "Goes live " + mdt(s.scheduled) : s.want ? "Requested for " + mdt(s.want * 1000) : "Will publish once approved")}</small></li>`;
    o += "</ul></section>";
  }
  return o;
}

function tabStories(c: Ctx) {
  const map: Record<string, St[]> = { all: ["draft", "pending", "future", "publish"], draft: ["draft"], pending: ["pending"], future: ["future"], publish: ["publish"] };
  const f = c.q.f && map[c.q.f] ? c.q.f : "all";
  const posts = c.all.filter((s) => map[f]!.includes(s.status));
  let o = "";
  if (c.q.saved) {
    const sp = c.all.find((s) => s.id === Number(c.q.saved));
    if (sp) o += `<div class="note ok">${i("check")}<span>${esc(sp.status === "pending" ? `“${strip(sp.title)}” was sent to our editor. We will notify you when it is approved.` : sp.status === "future" ? `“${strip(sp.title)}” is scheduled for ${sp.scheduled ? mdyt(sp.scheduled) : ""}.` : `“${strip(sp.title)}” is live.`)}</span></div>`;
  }
  o += '<div class="rg"><h2>My stories</h2><div class="seg">';
  for (const [k, l] of Object.entries({ all: "All", draft: "Drafts", pending: "In review", future: "Scheduled", publish: "Live" })) o += `<a href="${esc(wurl({ tab: "stories", f: k }))}"${k === f ? ' class="on"' : ""}>${esc(l)}</a>`;
  o += "</div></div>";
  if (!posts.length) return o + `<div class="card em">${i("doc")}<p>No stories here yet.</p><a class="btn w sm" href="${esc(wurl({ tab: "write" }))}">Start writing</a></div>`;
  o += '<ul class="sl">';
  for (const s of posts) {
    const when = s.status === "publish" ? "Published " + (s.published ? mdy(s.published) : "") : s.status === "future" ? "Goes live " + (s.scheduled ? mdyt(s.scheduled) : "") : s.status === "pending" ? (s.want ? "Requested for " + mdt(s.want * 1000) : "Waiting for review") : "Edited " + ago(s.modified) + " ago";
    o += `<li class="si"><span class="th"${s.thumb ? ` style="background-image:url(${esc(s.thumb)})"` : ""}>${s.thumb ? "" : i("img")}</span><div class="mi"><div class="t1">${pill(s.status, Boolean(s.note))}<small>${esc(when)}</small></div><h3>${esc(strip(s.title) || "(untitled)")}</h3>`;
    if (s.note) o += `<p class="nt"><b>Editor’s note:</b> ${esc(s.note)}</p>`;
    if (s.status === "publish") o += `<p class="ms">${i("eye")}${s.views.toLocaleString("en-US")} reads <span>·</span> ${i("chat")}${s.responses} comments</p>`;
    o += '</div><div class="ax">';
    o += s.status === "publish" ? `<a class="btn gh sm" href="${esc(s.path)}">View</a>` : `<a class="btn gh sm" href="${esc(wurl({ tab: "preview", id: s.id }))}">Preview</a>`;
    if (s.status !== "publish" || c.trusted) o += `<a class="btn gh sm" href="${esc(wurl({ tab: "write", id: s.id }))}">Edit</a>`;
    if (s.status !== "publish") o += `<button type="button" class="ic dl" data-id="${s.id}" aria-label="Delete story" title="Delete">${i("trash")}</button>`;
    o += "</div></li>";
  }
  return o + "</ul>";
}

/** The stored story HTML as the editor shows it: lone links (embeds) become their own paragraphs. */
function editorHtml(content: string) {
  return content.split(/\n{2,}/).map((b) => (/^\s*https?:\/\/\S+\s*$/.test(b) ? `<p>${esc(b.trim())}</p>` : b)).join("\n");
}

async function tabWrite(c: Ctx) {
  const id = Number(c.q.id) || 0;
  const s = id ? c.all.find((x) => x.id === id) ?? null : null;
  if (id && !s) return '<div class="card em"><p>That story could not be found.</p></div>';
  if (s && s.status === "publish" && !c.trusted) return `<div class="card em">${i("doc")}<p>“${esc(strip(s.title))}” is live. To change a live story, email <a href="mailto:info@tokunbocentral.com?subject=${encodeURIComponent("Edit request: " + strip(s.title))}">info@tokunbocentral.com</a> and our editor will update it.</p><a class="btn gh sm" href="${esc(s.path)}">View story</a></div>`;
  const st = s ? s.status : "new";
  const note = s?.note ?? "";
  let want = s?.want ? s.want * 1000 : 0;
  if (s && st === "future" && s.scheduled) want = new Date(s.scheduled).getTime();
  const tr = c.trusted;
  let o = `<form class="tcwu-ed" data-id="${s ? s.id : 0}" autocomplete="off">`;
  if (note && st === "draft") o += `<div class="note wa">${i("chat")}<span><b>Notes from the editor:</b> ${esc(note)}</span></div>`;
  o += '<div class="wl"><div class="wm">';
  o += `<input class="ti" name="title" maxlength="160" placeholder="Story title" value="${esc(s ? strip(s.title) : "")}" aria-label="Title">`;
  o += `<textarea class="dk" name="dek" rows="2" maxlength="300" placeholder="A one or two line summary that makes people want to read" aria-label="Summary">${esc(s ? strip(s.excerpt) : "")}</textarea>`;
  o += '<div class="tbar" role="toolbar" aria-label="Formatting">';
  for (const b of [["h2", "<b>H2</b>", "Heading"], ["h3", "<b>H3</b>", "Subheading"], ["bold", "<b>B</b>", "Bold"], ["italic", "<i>I</i>", "Italic"], ["quote", i("quote"), "Quote"], ["ul", i("ul"), "Bulleted list"], ["ol", i("ol"), "Numbered list"], ["link", i("link"), "Link"], ["image", i("img"), "Add image"], ["embed", i("play"), "Embed video or podcast"]]) o += `<button type="button" data-cmd="${esc(b[0])}" title="${esc(b[2])}" aria-label="${esc(b[2])}">${b[1]}</button>`;
  o += '<input type="file" class="fi" accept="image/jpeg,image/png,image/webp,image/gif" hidden></div>';
  o += `<div class="ed" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Story" data-ph="Tell your story… Paste a YouTube, Spotify or SoundCloud link on its own line to embed it.">${s ? editorHtml(s.content) : ""}</div>`;
  o += '<p class="wc"><span class="n">0</span> words · <span class="r">1</span> min read</p></div>';
  o += `<aside class="ws"><section class="bx"><h3>Publishing</h3>${s ? `<p class="cs">Status: ${pill(st as St, Boolean(note)) || "New"}</p>` : ""}`;
  const sched = Boolean(want && want > Date.now());
  o += `<label class="rd"><input type="radio" name="timing" value="now"${checked(!sched)}><span><b>${tr ? "Publish right away" : "As soon as it is approved"}</b></span></label>`;
  o += `<label class="rd"><input type="radio" name="timing" value="schedule"${checked(sched)}><span><b>Schedule</b><small>Pick the day and time it should go live (${esc(TZ)} time)</small></span></label>`;
  o += `<input type="datetime-local" name="when" class="dt" value="${esc(sched ? localInput(new Date(want)) : "")}" min="${esc(localInput(new Date(Date.now() + 600000)))}"${sched ? "" : " hidden"}>`;
  const lbl = tr ? (st === "publish" ? "Update story" : "Publish") : st === "pending" ? "Update submission" : "Submit for review";
  o += `<div class="bb"><button type="button" class="btn w full go" data-act="submit" data-l1="${esc(lbl)}" data-l2="${esc(tr ? "Schedule" : "Submit for review")}">${esc(lbl)}</button><button type="button" class="btn gh full sv" data-act="draft">${esc(st === "publish" || (st === "future" && tr) ? "Save changes" : st === "pending" || st === "future" ? "Withdraw to drafts" : "Save draft")}</button>${s ? `<a class="pv" href="${esc(st === "publish" ? s.path : wurl({ tab: "preview", id: s.id }))}" target="_blank">${i("eye")}Preview</a>` : ""}</div>`;
  if (!tr) o += '<p class="hn">Our editor reviews stories before they go live, usually within 2 working days.</p>';
  o += '<p class="msg" role="status"></p></section>';
  const th = s?.thumb ?? null;
  o += `<section class="bx"><h3>Cover image</h3><div class="cv${th ? " has" : ""}"${th ? ` style="background-image:url(${esc(th)})"` : ""}><button type="button" class="cvb">${i("img")}<span>${th ? "Change image" : "Upload a cover image"}</span></button>${th ? '<button type="button" class="cvx" aria-label="Remove cover image">×</button>' : ""}</div><input type="hidden" name="thumb" value="${s?.thumbId ?? 0}"><input type="file" class="cvf" accept="image/jpeg,image/png,image/webp" hidden><p class="hn">Landscape works best, at least 1200 px wide. Use only images you have the right to use.</p></section>`;
  o += '<section class="bx"><h3>Topic &amp; tags</h3><label>Topic<select name="cat"><option value="">Choose a topic</option>';
  for (const cc of await cats()) o += `<option value="${cc.id}"${selected(s?.cat?.id === cc.id)}>${esc(cc.name)}</option>`;
  o += `</select></label><label>Tags <small>(comma separated, up to 8)</small><input name="tags" value="${esc((s?.tags ?? []).join(", "))}" placeholder="e.g. london, career, nurses"></label></section>`;
  o += "</aside></div></form>";
  return o;
}

/** Story HTML for reading: lone media links become players. */
export function readHtml(content: string) {
  return content.split(/\n{2,}/).map((b) => {
    const t = b.trim();
    if (/^https?:\/\/\S+$/.test(t)) { const e = embedFor(t); return e ? `<figure class="wp-block-embed"><div class="wp-block-embed__wrapper">${e}</div></figure>` : `<p><a href="${esc(t)}" rel="nofollow noopener">${esc(t)}</a></p>`; }
    return b;
  }).join("\n");
}

function tabPreview(c: Ctx) {
  const s = c.all.find((x) => x.id === Number(c.q.id));
  if (!s) return '<div class="card em"><p>Story not found.</p></div>';
  let o = `<div class="pvbar">${pill(s.status, Boolean(s.note))}<span>Preview — only you can see this</span><a class="btn gh sm" href="${esc(wurl({ tab: "write", id: s.id }))}">${i("pen")}Edit</a></div>`;
  o += `<article class="pva">${s.cat ? `<p class="eye">${esc(s.cat.name)}</p>` : ""}<h1>${esc(strip(s.title))}</h1>${s.excerpt ? `<p class="dk">${esc(strip(s.excerpt))}</p>` : ""}<p class="by">by ${esc(c.p.name)} · ${Math.max(1, Math.round(words(s.content) / 220))} min read</p>${s.thumb ? `<img class="hi" src="${esc(s.thumb)}" alt="">` : ""}<div class="bd">${readHtml(s.content)}</div></article>`;
  return o;
}

async function tabResponses(c: Ctx) {
  const f = c.q.f === "open" ? "open" : "all";
  const rows = await respRows(c.me.id);
  const byid = new Map(rows.map((r) => [r.postid, r]));
  const root = (r: Resp) => { let g = 0; while (r.parentid && byid.has(r.parentid) && g++ < 20) r = byid.get(r.parentid)!; return r.postid; };
  const replied = new Set<number>(); for (const r of rows) if (r.userid === c.me.id) replied.add(root(r));
  const list: Resp[] = []; let open = 0;
  for (const r of rows) {
    if (r.userid === c.me.id) continue;
    const isopen = !r.parentid && !replied.has(r.postid);
    if (isopen && !r.status) open++;
    if (f === "open" && (!isopen || r.status)) continue;
    list.push(r);
  }
  let o = `<div class="rg"><h2>Comments on your stories</h2><div class="seg"><a href="${esc(wurl({ tab: "responses" }))}"${f === "all" ? ' class="on"' : ""}>All</a><a href="${esc(wurl({ tab: "responses", f: "open" }))}"${f === "open" ? ' class="on"' : ""}>Waiting for your reply${open ? ` <b>${open}</b>` : ""}</a></div></div>`;
  o += '<p class="lead">Readers comment in the Comments &amp; Discussion section under each story. Reply here or on the story, and your replies carry an Author badge.</p>';
  if (!list.length) return o + `<div class="card em">${i("chat")}<p>${f === "open" ? "You are all caught up." : "When readers comment on your stories, you will see and answer them here."}</p></div>`;
  o += '<ul class="rl">';
  for (const r of list) {
    const held = Boolean(r.status);
    o += `<li class="ri${held ? " held" : ""}" data-id="${r.postid}" data-post="${r.post_id}">${avatar(r.name, r.image, 44)}<div class="rb"><p class="rh"><b>${esc(r.name)}</b> on <a href="${esc(r.post_path + "#tcdz-comments")}">${esc(strip(r.post_title))}</a><time>${esc(ago(r.created))} ago</time>${held ? '<span class="pill dr">Hidden</span>' : ""}${r.parentid ? '<span class="pill pe">Reply</span>' : ""}</p><div class="rt">${strip(r.body).split(/\n{2,}/).map((x) => `<p>${esc(x)}</p>`).join("")}</div>`;
    o += `<div class="ra">${held ? "" : `<button type="button" class="btn gh sm rpb">${i("chat")}Reply</button>`}${r.is_first ? "" : `<button type="button" class="lnk hd" data-show="${held ? "1" : "0"}">${held ? "Show to readers" : "Hide"}</button>`}</div>`;
    o += `<form class="rf" hidden><textarea rows="3" maxlength="3000" placeholder="Write a reply to ${esc(r.name)}"></textarea><div><button class="btn w sm" type="submit">Post reply</button><button class="lnk cx" type="button">Cancel</button></div></form></div></li>`;
  }
  return o + "</ul>";
}

async function tabProfile(c: Ctx) {
  const p = c.p;
  let o = `<form class="tcwu-form tcwu-pf" data-act="tcwr_profile"><input type="hidden" name="topics_on" value="1"><p class="note ok">${i("user")}<span>Your name, headline, bio, links and featured work are part of your member profile, so they show on your member profile and your <a href="${esc(authorUrl(p.slug))}">author page</a>.</span></p><div class="pfl"><section class="card"><h3>About you</h3>`;
  o += `<div class="avr">${avatar(p.name, p.image, 64)}<small>Your photo comes from your member profile. <a href="${SETTINGS}">Change photo</a></small></div>`;
  o += `<label>Name readers will see<input name="name" maxlength="60" value="${esc(p.name)}"></label>`;
  o += `<label>Headline<input name="headline" maxlength="120" value="${esc(p.headline)}" placeholder="What you do, in one line"></label>`;
  o += `<label>Bio<textarea name="bio" rows="5" maxlength="1200" placeholder="Who you are, where you are and what you write about">${esc(p.bio)}</textarea></label>`;
  o += '<fieldset><legend>Topics</legend><div class="chips">';
  for (const cc of await cats()) o += `<label class="cp"><input type="checkbox" name="topics[]" value="${cc.id}"${checked(p.topics.includes(cc.id))}><span>${esc(cc.name)}</span></label>`;
  o += "</div></fieldset></section>";
  o += '<section class="card"><h3>Featured video, podcast or work</h3><p class="lead">Show readers more of what you do. Paste up to 3 links: YouTube, Vimeo, TikTok, Spotify, SoundCloud, Apple Podcasts, a portfolio or an article. Supported links play right on your profile.</p>';
  for (let k = 0; k < 3; k++) { const m = p.media[k] ?? { url: "", title: "" }; o += `<div class="mr"><span class="nm">${k + 1}</span><input name="media_url[]" type="url" inputmode="url" placeholder="https://" value="${esc(m.url)}" aria-label="Link ${k + 1}"><input name="media_title[]" maxlength="90" placeholder="Title (optional)" value="${esc(m.title)}" aria-label="Title ${k + 1}"></div>`; }
  o += "</section></div>";
  o += '<section class="card soc"><h3>Social profiles &amp; links</h3><p class="lead">Add any you use. A full link or just your @handle works for most platforms.</p><div class="sg">';
  const httpsKeys = ["website", "other", "apple_podcasts", "spotify", "soundcloud", "audiomack", "boomplay", "substack", "medium", "linkedin", "facebook", "youtube", "behance", "bluesky"];
  for (const [k, label, d] of PLATFORMS) o += `<label class="sf"><span class="sic">${icon(d)}</span><span class="sl2">${esc(label)}</span><input data-tcw="skip" name="social[${esc(k)}]" value="${esc(p.social[k] ?? "")}" placeholder="${esc(k === "whatsapp" ? "Channel link or number" : httpsKeys.includes(k) ? "https://" : "@handle or link")}"></label>`;
  o += "</div></section>";
  o += `<div class="sbar"><button class="btn w" type="submit">Save profile</button><a class="btn gh" href="${esc(authorUrl(p.slug))}" target="_blank">${i("eye")}View public profile</a><p class="msg" role="status"></p></div></form>`;
  return o;
}

/* ---------- 2026 dashboard layout (snippet 233) ---------- */
function vRow(s: Story, trusted: boolean) {
  const st = s.status, live = st === "publish";
  const date = live ? (s.published ? mdy(s.published) : "") : st === "future" ? "Goes live " + (s.scheduled ? mdt(s.scheduled) : "") : "Edited " + ago(s.modified) + " ago";
  const ex = s.excerpt ? strip(s.excerpt) : trimWords(strip(s.content), 22);
  const edit = wurl({ tab: "write", id: s.id }), view = live ? s.path : wurl({ tab: "preview", id: s.id });
  let o = `<li class="ar" data-st="${esc(st)}" data-t="${esc(strip(s.title).toLowerCase())}"><a class="th" href="${esc(view)}"${s.thumb ? ` style="background-image:url(${esc(s.thumb)})"` : ""} tabindex="-1" aria-hidden="true">${s.thumb ? "" : v("doc", 26)}</a>`;
  o += `<div class="bd"><h3><a href="${esc(view)}">${esc(strip(s.title) || "(untitled)")}</a></h3><p class="mt">${pill(st, Boolean(s.note))}<span>${esc(date)}</span>${s.cat ? `<span class="cat">${esc(s.cat.name)}</span>` : ""}</p><p class="ex">${esc(ex)}</p></div>`;
  o += `<div class="nm">${live ? `<span><b>${esc(num(s.views))}</b><small>Views</small></span><span><b class="r">${v("heart", 14)}0</b><small>Saves</small></span><span><b>${v("chat", 14)}${s.responses}</b><small>Comments</small></span>` : `<span class="wide"><small>${st === "pending" ? "Waiting for the editor" : st === "future" ? "Scheduled" : "Not published yet"}</small></span>`}`;
  o += `<div class="mn2"><button type="button" class="kb" aria-label="More actions" aria-haspopup="true">${v("dots")}</button><div class="menu" hidden>${!live || trusted ? `<a href="${esc(edit)}">${v("edit", 15)}Edit</a>` : ""}<a href="${esc(view)}">${v("eye", 15)}${live ? "View" : "Preview"}</a>${!live ? `<button type="button" class="dl" data-id="${s.id}">${v("trash", 15)}Delete</button>` : ""}</div></div>`;
  o += `<a class="btn gh sm va" href="${esc(live ? view : edit)}">${live ? "View Article" : "Continue"} ${v("arrow", 15)}</a></div></li>`;
  return o;
}

async function vHome(c: Ctx, cnt: Record<St, number>, ideas: Idea[]) {
  let o = '<div class="cols"><section class="arts"><div class="tbar"><div class="tabs" role="tablist">';
  for (const [k, l] of Object.entries({ publish: "Published Articles", draft: "Drafts", future: "Scheduled", pending: "In Review" }) as [St, string][]) {
    const n = cnt[k]; if (k !== "publish" && !n) continue;
    o += `<button type="button" role="tab" data-f="${k}" aria-selected="${k === "publish" ? "true" : "false"}">${esc(l)}${k !== "publish" ? ` (${n})` : ""}</button>`;
  }
  o += `<a class="tlink" href="${esc(wurl({ tab: "ideas" }))}">Saved Ideas (${ideas.length})</a></div><label class="srch">${v("search")}<input type="search" placeholder="Search your articles…" aria-label="Search your articles" data-tcw="skip"></label></div>`;
  o += '<ul class="list">';
  for (const s of c.all) o += vRow(s, c.trusted);
  o += `<li class="empty" hidden>${v("doc", 30)}<p>Nothing here yet.</p><a class="btn w sm" href="${esc(wurl({ tab: "write" }))}">Write a story</a></li></ul></section>`;
  const range = [7, 30, 90].includes(Number(c.q.range)) ? Number(c.q.range) : 30;
  const live = c.all.filter((s) => s.status === "publish");
  const ser = await series(live.map((s) => s.id), range);
  const vals = ser.map((x) => x[1]);
  const mx = Math.max(1, ...vals), top = Math.max(...vals), pk = vals.indexOf(top), rv = vals.reduce((a, b) => a + b, 0);
  const cm = live.reduce((a, s) => a + s.responses, 0);
  o += '<aside class="rc"><section class="card perf"><div class="ph"><h3>Article Performance</h3><select aria-label="Date range" onchange="location.href=this.value">';
  for (const r of [7, 30, 90]) o += `<option value="${esc(wurl({ range: r }))}"${selected(r === range)}>Last ${r} days</option>`;
  o += '</select></div><div class="ch">';
  ser.forEach(([d, n], k) => { o += `<span class="b${k === pk && n ? " pk" : ""}" title="${esc(md(d + "T12:00:00Z") + ": " + n + " views")}"><i style="height:${n ? Math.max(4, Math.round((n / mx) * 100)) : 2}%"></i>${k === pk && n ? `<em>${n.toLocaleString("en-US")} views<br>${esc(md(d + "T12:00:00Z"))}</em>` : ""}</span>`; });
  const lab = [ser[0]![0], ser[Math.floor(ser.length / 2)]![0], ser[ser.length - 1]![0]];
  o += `</div><div class="ax"><span>${esc(md(lab[0] + "T12:00:00Z"))}</span><span>${esc(md(lab[1] + "T12:00:00Z"))}</span><span>${esc(md(lab[2] + "T12:00:00Z"))}</span></div>`;
  o += `<ul class="tot"><li>${v("eye")}<b>${esc(num(rv))}</b><small>Views</small></li><li class="r">${v("heart")}<b>0</b><small>Saves</small></li><li>${v("chat")}<b>${esc(num(cm))}</b><small>Comments</small></li><li>${v("doc")}<b>${live.length}</b><small>Live</small></li></ul>`;
  if (!rv) o += '<p class="nt">Daily views are counted from Oct 29, 2026. Your chart fills in as readers visit.</p>';
  o += "</section>";
  const rec = (await respRows(c.me.id, 40)).filter((r) => r.userid !== c.me.id && !r.status).slice(0, 3);
  o += `<section class="card rcm"><div class="ph"><h3>Recent Comments</h3><a href="${esc(wurl({ tab: "responses" }))}">View All ${v("arrow", 14)}</a></div>`;
  if (!rec.length) o += '<p class="nt">When readers comment on your stories, the latest show here.</p>';
  else {
    o += "<ul>";
    for (const r of rec) o += `<li>${avatar(r.name, r.image, 40)}<div><p class="nh"><b>${esc(r.name)}</b><small>${esc(ago(r.created))} ago</small></p><p class="bt">${esc(trimWords(strip(r.body), 18))}</p><a class="rp" href="${esc(wurl({ tab: "responses" }))}">${v("chat", 14)}Reply</a></div>${r.thumb ? `<a class="tm" href="${esc(r.post_path + "#tcdz-comments")}" style="background-image:url(${esc(r.thumb)})" aria-label="${esc(strip(r.post_title))}"></a>` : ""}</li>`;
    o += "</ul>";
  }
  return o + "</section></aside></div>";
}

function vIdeas(ideas: Idea[]) {
  let o = '<div class="rg"><h2>Saved Ideas</h2></div><p class="lead">Jot down story ideas as they come to you, then turn any of them into a draft.</p>';
  o += `<form class="card tcwv-idea"><label>Working title<input name="title" maxlength="160" placeholder="e.g. What I wish I knew before moving to Toronto" data-tcw="skip"></label><label>Notes <small>(optional)</small><textarea name="note" rows="3" maxlength="1500" placeholder="Points to cover, people to quote, links…"></textarea></label><button class="btn w sm" type="submit">${v("plus", 15)}Save idea</button><p class="msg" role="status"></p></form>`;
  if (!ideas.length) return o + `<div class="card em">${v("bulb", 30)}<p>No saved ideas yet.</p></div>`;
  o += '<ul class="tcwv-ideas">';
  for (const d of ideas) o += `<li class="card"><div><h3>${esc(d.title)}</h3>${d.note ? `<p>${esc(d.note).replace(/\n/g, "<br />\n")}</p>` : ""}<small>Saved ${esc(ago(d.at * 1000))} ago</small></div><div class="ia"><a class="btn w sm" href="${esc(wurl({ tab: "write", idea: d.id }))}">Start writing</a><button type="button" class="lnk" data-del="${esc(d.id)}">Remove</button></div></li>`;
  return o + "</ul>";
}

const HERO = "/wp-content/uploads/2026/10/tokunbo-story-hero.jpg";

export async function dashboard(me: Me, p: Profile, trusted: boolean, ideas: Idea[], q: Q) {
  const tabs = ["home", "stories", "write", "responses", "profile", "preview", "stats", "ideas"];
  const tab = q.tab && tabs.includes(q.tab) ? q.tab : "home";
  const f = q.f ?? "";
  const all = await myStories(me.id);
  const c: Ctx = { me, p, trusted, q, all };
  const cnt: Record<St, number> = { draft: 0, pending: 0, future: 0, publish: 0 };
  let views = 0, com = 0;
  for (const s of all) { cnt[s.status]++; if (s.status === "publish") { views += s.views; com += s.responses; } }
  const nav: [string, string, string, string][] = [
    ["home", "home", "Overview", wurl()], ["stories", "doc", "My Articles", wurl({ tab: "stories" })], ["write", "edit", "Write New Post", wurl({ tab: "write" })],
    ["responses", "chat", "Comments", wurl({ tab: "responses" })], ["stats", "chart", "Stats & Insights", wurl({ tab: "stats" })], ["drafts", "draft", "Drafts", wurl({ tab: "stories", f: "draft" })],
    ["ideas", "bm", "Saved Ideas", wurl({ tab: "ideas" })], ["profile", "user", "Profile & Bio", wurl({ tab: "profile" })],
  ];
  const cur = tab === "stories" && f === "draft" ? "drafts" : tab === "preview" ? "stories" : tab;
  let o = `<div class="tcwv"><aside class="sb"><div class="sbh">${v("pen", 22)}<b>Author Dashboard</b></div><nav aria-label="Author dashboard">`;
  for (const n of nav) o += `<a href="${esc(n[3])}"${cur === n[0] ? ' class="on" aria-current="page"' : ""}>${v(n[1], 20)}<span>${esc(n[2])}</span>${n[0] === "drafts" && cnt.draft ? `<em>${cnt.draft}</em>` : ""}${n[0] === "ideas" && ideas.length ? `<em>${ideas.length}</em>` : ""}</a>`;
  o += `<a href="${SETTINGS}">${v("gear", 20)}<span>Settings</span></a></nav>`;
  o += `<div class="help">${v("help", 22)}<b>Need Help?</b><p>Questions about writing, publishing or your author profile?</p><a class="btn g" href="mailto:info@tokunbocentral.com?subject=Author%20support">Contact Support ${v("arrow", 16)}</a></div></aside>`;
  o += '<div class="mn">';
  if (tab === "home") o += `<section class="hero" style="--img:url(${HERO})"><div class="tx"><h1>Share Your Voice.<br><em>Inform. Inspire. Empower.</em></h1><p>Write about the African diaspora experience, share your expertise, and make an impact.</p></div><p class="sc" aria-hidden="true">Different Stories<br>Same Roots<br>Brighter Futures</p></section>`;
  if (q.welcome) o += `<div class="tcwu"><div class="note ok">${v("check")}<span><b>Welcome to the author team!</b> ${trusted ? "" : "Our editor reviews first stories before they go live. "}Add your links in <a href="${esc(wurl({ tab: "profile" }))}">Profile &amp; Bio</a>.</span></div></div>`;
  const pub = authorUrl(p.slug);
  o += `<section class="pc"><div class="who">${avatar(p.name, p.image, 96)}<div><h2>${esc(p.name)}${trusted ? `<span class="vf" title="Trusted author">${v("check", 13)}</span>` : ""}</h2><p>${esc(p.headline || (trusted ? "Tokunbo Central author" : "Contributor"))}</p><a href="${esc(pub)}">View Public Profile ${v("arrow", 14)}</a></div></div>`;
  o += `<ul class="st"><li><span class="i g">${v("doc")}</span><b>${cnt.publish}</b><small>Articles Published</small></li><li><span class="i g">${v("eye")}</span><b>${esc(num(views))}</b><small>Total Views</small></li><li><span class="i r">${v("heart")}</span><b>${esc(num(com))}</b><small>Engagements</small></li><li><span class="i o">${v("chat")}</span><b>${esc(num(com))}</b><small>Comments</small></li></ul>`;
  o += `<div class="ac"><a class="btn w" href="${esc(wurl({ tab: "write" }))}">${v("plus", 16)}Write New Post</a><a class="btn gh" href="${esc(pub)}">View My Profile ${v("ext", 15)}</a><a class="btn gh" href="${SETTINGS}">${v("gear", 16)}Manage Settings</a></div></section>`;
  if (tab === "home") o += await vHome(c, cnt, ideas);
  else if (tab === "ideas") o += `<div class="tcwu tcwu-dash"><div class="pane">${vIdeas(ideas)}</div></div>`;
  else {
    const body = tab === "stats" ? await tabHome(c) : tab === "stories" ? tabStories(c) : tab === "write" ? await tabWrite(c) : tab === "preview" ? tabPreview(c) : tab === "responses" ? await tabResponses(c) : await tabProfile(c);
    o += `<div class="tcwu tcwu-dash"><div class="pane">${body}</div></div>`;
  }
  return o + "</div></div>";
}
