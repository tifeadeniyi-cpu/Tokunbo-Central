import { badge as icBadge, hasBadge } from "@/lib/account/icount";
import "server-only";
import { sql } from "@/lib/db";
import { esc, strip, trimWords, words, avatarSrc, profileOf, socialsHtml, mediaHtml, icon } from "@/lib/write/core";
import { listForums, listTopics } from "@/lib/forum";

// Member profile page, ported from WordPress snippet 82 (layout) with 227 (follow). Real data only;
// private items (saved stories, where you live, profile completion) show only to the owner.

const UP = "/wp-content/uploads/2026/10/";
const rel = (u: string | null | undefined) => (u ? u.replace(/^https?:\/\/(?:www\.)?tokunbocentral\.com/, "") : "");

function svg(d: string, c = "tcpf-svg") { return `<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`; }
const I: Record<string, string> = {
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-7 8-7s8 3 8 7"/>',
  ppl: '<circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M2 20c0-3 3-5 6-5s6 2 6 5M10 20c0-3 3-5 6-5s6 2 6 5"/>',
  doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  reply: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 6 6v5"/>',
  save: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  store: '<path d="M3 9l1.5-5h15L21 9M3 9h18v11H3zM9 20v-6h6v6"/>',
  bag: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
  pin: '<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  work: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  fire: '<path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-9z"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  msg: '<path d="M4 5h16v11H8l-4 4z"/>',
};
const ic = (k: string) => svg(I[k] ?? "");
function ago(d: string | Date) {
  const s = Math.max(1, (Date.now() - new Date(d).getTime()) / 1000);
  const u: [number, string][] = [[60, "sec"], [3600, "min"], [86400, "hour"], [604800, "day"], [2629800, "week"], [31557600, "month"], [Infinity, "year"]];
  const div = [1, 60, 3600, 86400, 604800, 2629800, 31557600];
  for (let i = 0; i < u.length; i++) if (s < u[i]![0]) { const n = Math.max(1, Math.floor(s / div[i]!)); const w = u[i]![1] === "sec" ? "second" : u[i]![1] === "min" ? "minute" : u[i]![1]; return `${n} ${w}${n === 1 ? "" : "s"} ago`; }
  return "";
}
const mdy = (d: string | Date) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const my = (d: string | Date) => new Date(d).toLocaleDateString("en-US", { month: "short", year: "numeric" });
const n0 = (n: number) => n.toLocaleString("en-US");

export type Person = {
  id: string; wp: number | null; name: string; image: string | null; slug: string; role: string; created: string; verified: boolean;
  headline: string; bio: string; occupation: string; cover: string; website: string; location: string; origin: string;
};

export async function personBySlug(slug: string): Promise<Person | null> {
  const r = (await sql`select u.id, u."wpUserId" wp, u.name, u.image, p.slug, coalesce(u.role, 'subscriber') role, u."createdAt" created, u."emailVerified" verified,
      p.headline, p.bio, p.occupation, p.cover, coalesce(p.social ->> 'website', '') website, coalesce(s.location, '') location,
      coalesce(case when o.country is not null then (case when o.basis = 'family' then 'Family from ' else 'From ' end) || coalesce(o.town || ', ', '') || o.country end, '') origin
    from member_profiles p join "user" u on u.id = p.user_id left join member_settings s on s.user_id = u.id left join member_origin o on o.user_id = u.id
    where lower(p.slug) = lower(${slug}) limit 1`) as Person[];
  const p = r[0];
  if (!p) return null;
  const restricted = await sql`select 1 from admin_member_restrictions x where x.user_id = ${p.id} and x.scope = 'account' and x.lifted_at is null
      and x.starts_at <= now() and (x.ends_at is null or x.ends_at > now()) limit 1`.then((x) => x as unknown[], () => [] as unknown[]);
  return restricted.length ? null : { ...p, wp: p.wp == null ? null : Number(p.wp) };
}

export async function followCounts(uid: string) {
  const [r] = (await sql`select (select count(*)::int from member_follows where followee = ${uid}) fol, (select count(*)::int from member_follows where follower = ${uid}) fing`) as { fol: number; fing: number }[];
  return r!;
}
export async function isFollowing(me: string | null, uid: string) {
  if (!me || me === uid) return false;
  return ((await sql`select 1 from member_follows where follower = ${me} and followee = ${uid}`) as unknown[]).length > 0;
}

export function followBtn(uid: string, on: boolean, cls = "") {
  return `<button type="button" class="tcfl-b ${esc(cls)}${on ? " on" : ""}" data-tcfl="${esc(uid)}" aria-pressed="${on ? "true" : "false"}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="8" r="4"/><path d="M3 21a7 7 0 0 1 14 0"/><path class="p" d="M19 8v6M16 11h6"/><path class="c" d="M16 11l2 2 4-4"/></svg><span>${on ? "Following" : "Follow"}</span></button>`;
}

type Topic = { id: string; slug: string; fslug: string; title: string; created_at: string; replies: number; views: number; ftitle: string };
type Card = { title: string; url: string; img: string; excerpt: string; date: string; kind: string; min: number };

async function data(p: Person, viewer: string | null) {
  const self = viewer === p.id;
  const byMe = sql`(po.author_user_id = ${p.id} or (po.author_user_id is null and po.author_wp_id = ${p.wp ?? -1}))`;
  const [topics, counts, active, stories, listings, jobs, saved, f] = await Promise.all([
    sql`select t.id::text, t.slug, f.slug fslug, t.title, t.created_at, t.views::int,
        (select count(*)::int from forum_posts x where x.topic_id = t.id and not x.is_first and x.status = 'publish' and not x.private) replies, f.title ftitle
      from forum_topics t join public_forums f on f.id = t.forum_id where t.user_id = ${p.id} and t.status = 'publish' and not t.private
      order by t.created_at desc limit 12` as unknown as Promise<Topic[]>,
    sql`select (select count(*)::int from forum_topics where user_id = ${p.id} and status = 'publish' and not private) ntop,
        (select count(*)::int from forum_posts where user_id = ${p.id} and not is_first and status = 'publish' and not private) nrep,
        (select count(*)::int from posts po where po.status = 'publish' and ${byMe}) nstory` as unknown as Promise<{ ntop: number; nrep: number; nstory: number }[]>,
    sql`select f.slug, f.title, count(*)::int n from forum_posts x join forum_topics t on t.id = x.topic_id join public_forums f on f.id = t.forum_id
      where x.user_id = ${p.id} and x.status = 'publish' and not x.private and not t.private group by f.slug, f.title order by n desc limit 6` as unknown as Promise<{ slug: string; title: string; n: number }[]>,
    sql`select po.title, po.path url, coalesce(m.source_url, '') img, po.excerpt_html excerpt, po.published_at date, po.content_html content
      from posts po left join media m on m.wp_id = po.featured_media_wp where po.status = 'publish' and ${byMe} order by po.published_at desc nulls last limit 9` as unknown as Promise<(Card & { content: string })[]>,
    p.wp ? sql`select l.name title, l.path url, coalesce(m.source_url, '') img, coalesce(l.blurb, '') excerpt, l.published_at date, l.verified_at is not null vf
      from public_listings l left join media m on m.wp_id = l.featured_media_wp where l.owner_wp_user = ${p.wp} order by l.published_at desc nulls last limit 12` as unknown as Promise<(Card & { vf: boolean })[]> : Promise.resolve([]),
    sql`select pj.title, '/job/' || pj.slug || '/' url, '' img, coalesce(pj.company_name, '') excerpt, pj.activated_at date
      from public_jobs pj join jobs j on j.id = pj.id where j.employer_user_id = ${p.id} order by pj.activated_at desc nulls last limit 12`.then((x) => x as Card[], () => [] as Card[]),
    self ? sql`select po.title, po.path url, coalesce(m.source_url, '') img, po.excerpt_html excerpt, po.published_at date, po.content_html content
      from saved_stories s join posts po on po.wp_id = s.post_wp_id and po.status = 'publish' left join media m on m.wp_id = po.featured_media_wp
      where s.user_id = ${p.id} order by s.created_at desc limit 12`.then((x) => x as (Card & { content: string })[], () => []) : Promise.resolve([]),
    followCounts(p.id),
  ]);
  const card = (k: string) => (x: Card & { content?: string }): Card => ({ ...x, img: rel(x.img), url: rel(x.url), excerpt: strip(x.excerpt ?? ""), kind: k, min: x.content ? Math.max(1, Math.round(words(x.content) / 220)) : 0 });
  return {
    self, topics, ...counts[0]!, active,
    stories: stories.map(card("Story")), listings: listings.map(card("Business")), jobs: jobs.map(card("Job")), saved: saved.map(card("Story")),
    vf: listings.some((l) => l.vf), fol: f.fol, fing: f.fing,
  };
}

function discCard(t: Topic, p: Person) {
  return `<a class="tcpf-dc" href="/community/${esc(t.fslug)}/${esc(t.slug)}/"><span class="tcpf-dch"><img src="${esc(avatarSrc(p.name, p.image))}" alt="" width="32" height="32"><span><b>${esc(p.name)}</b><small>${esc(ago(t.created_at))}${t.ftitle ? ` in ${esc(t.ftitle)}` : ""}</small></span></span><b class="tcpf-dct">${esc(trimWords(t.title, 14))}</b><span class="tcpf-dcf"><span>${ic("chat")}${t.replies} ${t.replies === 1 ? "reply" : "replies"}</span><span>${ic("eye")}${t.views} views</span></span></a>`;
}
function postCard(c: Card, tag = "") {
  const meta = c.min ? `${mdy(c.date)} · ${c.min} min read` : c.date ? mdy(c.date) : "";
  return `<a class="tcpf-pc" href="${esc(c.url)}"><span class="tcpf-pi" style="${c.img ? `background-image:url(${esc(c.img)})` : ""}"><em>${esc(tag || c.kind)}</em></span><span class="tcpf-pt"><b>${esc(c.title)}</b>${c.excerpt ? `<small class="ex">${esc(trimWords(c.excerpt, 16))}</small>` : ""}<small>${esc(meta)}</small></span></a>`;
}
const hd = (t: string, i: string, tab = "", n = 0) => `<div class="tcpf-hd"><h2>${ic(i)}${esc(t)}</h2>${tab && n > 3 ? `<a href="#" data-tcpf-go="${tab}">View all ${ic("arrow")}</a>` : ""}</div>`;
const empty = (t: string) => `<p class="tcpf-empty">${esc(t)}</p>`;

export async function profileHtml(p: Person, viewer: string | null, viewerFollows: boolean) {
  const [d, prof] = await Promise.all([data(p, viewer), profileOf(p.id)]);
  const self = d.self, name = p.name || "Member", purl = `/participant/${encodeURIComponent(p.slug)}/`;
  const acc = `${purl}account/`, act = `${purl}activity/`;
  const about = strip(p.bio);
  const occ = p.occupation.trim(), loc = p.location.trim(), web = p.website;
  const cover = p.cover ? rel(p.cover) : `${UP}tokunbo-city.jpg`;
  const staff = p.role === "administrator" || p.role === "editor";
  let b = (await hasBadge(p.id).catch(() => false) ? icBadge("profile") : "") + `<span class="g">${ic("user")}${staff ? "Tokunbo Team" : "Member"}</span>`;
  if (d.nstory) b += `<span class="y">${ic("star")}Story Contributor</span>`;
  if (d.listings.length) b += `<span class="y">${ic("store")}Business Owner</span>`;
  if (d.vf) b += `<span class="v">${ic("ok")}Verified Owner</span>`;
  if (d.ntop >= 10) b += `<span class="r">${ic("ppl")}Community Builder</span>`;

  let o = `<div class="tcpf"><section class="tcpf-cover" style="background-image:url(${esc(cover)})"><p>A Stronger<br>African Diaspora<br>Together</p></section><div class="tcpf-g">`;
  // left
  o += `<aside class="tcpf-l"><div class="tcpf-av"><img src="${esc(avatarSrc(name, p.image))}" alt="${esc(name)}" width="200" height="200">${self ? `<a href="${esc(acc)}" class="tcpf-cam" aria-label="Change photo">${svg('<path d="M3 8h4l2-3h6l2 3h4v12H3z"/><circle cx="12" cy="13" r="4"/>')}</a>` : ""}</div>`;
  o += `<div class="tcpf-box"><h3>${ic("user")}About</h3>${about ? `<p>${esc(trimWords(about, 60))}</p>` : self ? `<p class="tcpf-empty"><a href="${esc(acc)}">Add a short bio</a> so people know who you are.</p>` : `<p class="tcpf-empty">No bio yet.</p>`}<ul class="tcpf-facts">`;
  if (occ) o += `<li>${ic("work")}${esc(occ)}</li>`;
  if (loc) o += `<li>${ic("pin")}${esc(loc)}</li>`;
  if (p.origin) o += `<li>${ic("star")}${esc(p.origin)}</li>`;
  if (web) o += `<li>${ic("link")}<a href="${esc(web)}" rel="nofollow noopener" target="_blank">${esc(web.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""))}</a></li>`;
  o += `<li>${ic("cal")}Joined ${esc(my(p.created))}</li></ul></div>`;
  if (d.active.length) { o += `<div class="tcpf-box"><h3>${ic("chat")}Active In</h3><div class="tcpf-chips">`; for (const a of d.active) o += `<a href="/community/${esc(a.slug)}/">${esc(a.title)} <i>${a.n}</i></a>`; o += `</div></div>`; }
  o += `</aside>`;
  // main
  const st: [string, number, string, string][] = [["ppl", d.fol, "Followers", `${purl}followers/`], ["ppl", d.fing, "Following", `${purl}following/`], ["doc", d.nstory, "Stories", ""], ["chat", d.ntop, "Discussions", ""], ["reply", d.nrep, "Replies", act]];
  if (self) st.push(["save", d.saved.length, "Saved", ""]);
  st.push(["store", d.listings.length, "Directory Listings", ""], ["bag", d.jobs.length, "Jobs Posted", ""]);
  const followSlot = self ? `<a class="tcpf-btn" href="${esc(acc)}">${ic("edit")}Edit Profile</a>`
    : viewer ? `<span class="tcpf-follow">${followBtn(p.id, viewerFollows, "tcpf-btn")}</span><a class="tcpf-btn ghost" href="/messages/?to=${encodeURIComponent(p.id)}">${ic("msg")}Message</a>`
    : `<a class="tcpf-btn red" href="/sign-in/?redirect_to=${encodeURIComponent(purl)}">${ic("user")}Follow</a>`;
  o += `<main class="tcpf-m"><section class="tcpf-head"><div class="tcpf-hl"><h1>${esc(name)}${d.vf ? `<span class="tcpf-vf" title="Verified business owner">${svg('<path d="m8 12 3 3 5-6"/>')}</span>` : ""}</h1><p class="tcpf-meta"><span>@${esc(p.slug)}</span>${loc ? `<span>${ic("pin")}${esc(loc)}</span>` : ""}</p>${about ? `<p class="tcpf-bio">${esc(trimWords(about, 32))}</p>` : ""}${p.headline ? `<p class="tcml-hl">${esc(p.headline)}</p>` : ""}${socialsHtml(prof, 30, "tcwr-soc tcml-soc")}<div class="tcpf-badges">${b}</div></div>`;
  const authorBtn = d.nstory && prof.slug ? `<a class="tcpf-btn ghost" href="/author/${esc(prof.slug)}/">${icon('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>')}Stories</a>` : "";
  o += `<div class="tcpf-act">${authorBtn}${followSlot}<button type="button" class="tcpf-btn ghost" data-tcpf-share="${esc(purl)}">${ic("share")}Share Profile</button></div></section>`;
  o += `<section class="tcpf-stats">`;
  for (const s of st) { const inner = `${ic(s[0])}<span><b${s[2] === "Followers" ? " data-tcfl-fol" : ""}>${n0(s[1])}</b>${esc(s[2])}</span>`; o += s[3] ? `<a href="${esc(s[3])}">${inner}</a>` : `<div>${inner}</div>`; }
  o += `</section>`;
  const tabs: [string, string][] = [["ov", "Overview"], ["di", "Discussions"], ["st", "Stories"]];
  if (self) tabs.push(["sv", "Saved"]);
  tabs.push(["dr", "Directory"], ["jb", "Jobs"]);
  o += `<nav class="tcpf-tabs" role="tablist">`;
  tabs.forEach(([k, l], i) => { o += `<button type="button" role="tab" data-tcpf-tab="${k}"${i === 0 ? ' class="on" aria-selected="true"' : ' aria-selected="false"'}>${esc(l)}</button>`; });
  o += `<a href="${esc(act)}">Activity</a></nav>`;
  const disc = (n: number) => d.topics.slice(0, n).map((t) => discCard(t, p)).join("");
  const posts = (a: Card[], n: number, tag = "") => a.slice(0, n).map((c) => postCard(c, tag)).join("");
  const nm = self ? "You have" : `${name} has`;
  o += `<div class="tcpf-pane on" data-tcpf-pane="ov">`;
  const med = mediaHtml(prof);
  if (med) o += `<section class="tcpf-sec tcml-feat"><div class="tcml-fh"><h2>Featured</h2>${self ? `<button type="button" class="tcml-lnk" data-tcml-open>Edit</button>` : ""}</div><div class="tcml-mg">${med}</div></section>`;
  else if (self) o += `<section class="tcpf-sec tcml-cta"><span class="ic">${icon('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5v5l4.5-2.5z" fill="currentColor"/>')}</span><div><b>Show people what you do</b><p>Add your social links and a featured video, podcast or work sample. Only you see this prompt.</p></div><button type="button" class="tcpf-btn" data-tcml-open>Add links</button></section>`;
  o += `<section class="tcpf-sec">${hd(self ? "My Recent Discussions" : "Recent Discussions", "chat", "di", d.topics.length)}${d.topics.length ? `<div class="tcpf-g3">${disc(3)}</div>` : empty(`${nm} not started any discussions yet.`) + (self ? `<p class="tcpf-lnk-row"><a class="tcpf-btn" href="/community/new/?type=discussion">${ic("chat")}Start a Discussion</a> <a class="tcpf-lnk" href="/community/">Find conversations to join ${ic("arrow")}</a></p>` : "")}</section>`;
  if (d.stories.length) o += `<section class="tcpf-sec">${hd(self ? "My Stories" : "Stories", "doc", "st", d.nstory)}<div class="tcpf-g3">${posts(d.stories, 3, "Story")}</div></section>`;
  if (d.listings.length) o += `<section class="tcpf-sec">${hd("Directory Listings", "store", "dr", d.listings.length)}<div class="tcpf-g3">${posts(d.listings, 3, "Business")}</div></section>`;
  if (self) o += `<section class="tcpf-sec">${hd("Saved Content", "save", "sv", d.saved.length)}${d.saved.length ? `<div class="tcpf-g3">${posts(d.saved, 3)}</div><p class="tcpf-privnote">Only you can see your saved items.</p>` : empty("Nothing saved yet. Tap Save on any story to keep it here. Only you can see this.")}</section>`;
  o += `</div>`;
  o += `<div class="tcpf-pane" data-tcpf-pane="di" hidden>${d.topics.length ? `<div class="tcpf-g3">${disc(12)}</div>` : empty(`${nm} not started any discussions yet.`)}</div>`;
  o += `<div class="tcpf-pane" data-tcpf-pane="st" hidden>${d.stories.length ? `<div class="tcpf-g3">${posts(d.stories, 9, "Story")}</div>` : empty(`${nm} not published any stories yet.`)}${self ? `<a class="tcpf-lnk" href="/share-your-story/">Share your story ${ic("arrow")}</a>` : ""}</div>`;
  if (self) o += `<div class="tcpf-pane" data-tcpf-pane="sv" hidden>${d.saved.length ? `<div class="tcpf-g3">${posts(d.saved, 12)}</div>` : empty("Nothing saved yet.")}<p class="tcpf-privnote">Only you can see your saved items.</p></div>`;
  o += `<div class="tcpf-pane" data-tcpf-pane="dr" hidden>${d.listings.length ? `<div class="tcpf-g3">${posts(d.listings, 12, "Business")}</div>` : empty(`${nm} no directory listings yet.`) + (self ? `<a class="tcpf-lnk" href="/list-your-business/">List your business ${ic("arrow")}</a>` : "")}</div>`;
  o += `<div class="tcpf-pane" data-tcpf-pane="jb" hidden>${d.jobs.length ? `<div class="tcpf-g3">${posts(d.jobs, 12, "Job")}</div>` : empty(`${nm} not posted any jobs yet.`)}</div>`;
  o += `</main>`;
  // right
  o += `<aside class="tcpf-r">`;
  if (self) {
    const chk: [string, boolean][] = [["Profile photo", Boolean(p.image)], ["Short bio", about !== ""], ["Occupation", occ !== ""], ["Location", loc !== ""], ["Website or social link", web !== ""], ["First discussion", d.ntop > 0]];
    const done = chk.filter((c) => c[1]).length, pct = Math.round((done / chk.length) * 100);
    o += `<div class="tcpf-box tcpf-pc2"><h3>${ic("user")}Profile Completion</h3><div class="tcpf-ring"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.9" fill="none" stroke="#e6ebe5" stroke-width="3.2"/><circle cx="18" cy="18" r="15.9" fill="none" stroke="#1f4a33" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="${pct} 100" transform="rotate(-90 18 18)"/></svg><b>${pct}%</b><div>${pct === 100 ? "<p><b>All done!</b></p><p>Your profile is complete.</p>" : `<p><b>${pct >= 60 ? "You&rsquo;re almost there!" : "Let&rsquo;s finish your profile"}</b></p><p>A complete profile helps people get to know and trust you.</p>`}</div></div>`;
    if (pct < 100) { o += `<ul class="tcpf-todo">`; for (const [k, v] of chk) if (!v) o += `<li>${esc(k)}</li>`; o += `</ul><a class="tcpf-btn wide" href="${esc(acc)}">Complete Profile ${ic("arrow")}</a>`; }
    o += `</div>`;
  }
  o += `<div class="tcpf-box tcpf-share"><div><b>${ic("edit")}Share your story with the world</b><p>Inform, inspire and uplift the diaspora community.</p><a class="tcpf-btn ghost sm" href="/share-your-story/">Write a Story ${ic("arrow")}</a></div></div>`;
  const [tr, forums, ev] = await Promise.all([
    listTopics({ sort: "trending", limit: 3 }),
    listForums(),
    sql`select e.title, e.path, e.starts_at, v.city from public_events e left join venues v on v.wp_id = e.venue_wp_id
      where coalesce(e.ends_at, e.starts_at) >= now() order by e.starts_at limit 2`.then((x) => x as { title: string; path: string; starts_at: string; city: string | null }[], () => []),
  ]);
  if (tr.rows.length) {
    o += `<div class="tcpf-box"><div class="tcpf-bh"><h3>${ic("fire")}Trending Conversations</h3><a href="/community/">View all</a></div><ol class="tcpf-tr">`;
    tr.rows.forEach((t, i) => { o += `<li><b>${i + 1}</b><div><a href="/community/${esc(t.forum_slug)}/${esc(t.slug)}/">${esc(trimWords(t.title, 10))}</a><small>${t.replies} ${t.replies === 1 ? "reply" : "replies"}</small></div></li>`; });
    o += `</ol></div>`;
  }
  const fs = [...forums].sort((a, b) => b.topics - a.topics).slice(0, 4);
  if (fs.length) {
    o += `<div class="tcpf-box"><div class="tcpf-bh"><h3>${ic("ppl")}Communities to Explore</h3><a href="/community/">View all</a></div><ul class="tcpf-cm">`;
    for (const f of fs) o += `<li><span class="tcpf-cmi" style="background:${esc(f.color || "#1f4a33")}">${esc(f.title.slice(0, 1))}</span><div><b>${esc(f.title)}</b><small>${f.topics} discussions</small></div><a href="/community/${esc(f.slug)}/">Visit</a></li>`;
    o += `</ul></div>`;
  }
  if (ev.length) {
    o += `<div class="tcpf-box"><div class="tcpf-bh"><h3>${ic("cal")}Upcoming Events</h3><a href="/events/">View all</a></div><ul class="tcpf-ev">`;
    for (const e of ev) { const dt = new Date(e.starts_at); o += `<li><span class="tcpf-evd"><small>${dt.toLocaleDateString("en-US", { month: "short" })}</small><b>${dt.getDate()}</b></span><div><a href="${esc(rel(e.path))}">${esc(e.title)}</a>${e.city ? `<small>${ic("pin")}${esc(e.city)}</small>` : ""}</div></li>`; }
    o += `</ul></div>`;
  }
  o += `</aside></div></div>`;
  return o;
}
