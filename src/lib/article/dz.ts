import "server-only";
import { sql } from "@/lib/db";
import { esc, avatar } from "@/lib/write/core";
import { coverPath } from "@/lib/content";
import { displayName, timeAgo } from "@/lib/forum";

/* Article comments and discussion boxes, ported from WordPress snippet 100 (TC: Discussions everywhere).
   Comments on a story live in a community topic linked through article_topics, so they also show in the Community. */

export function ic(n: string) {
  const p: Record<string, string> = {
    cm: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z"/>',
    hrt: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    arr: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    chev: '<path d="m9 6 6 6-6 6"/>',
    rep: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5A5.5 5.5 0 0 1 20 14.5 5.5 5.5 0 0 1 14.5 20H11"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    pin: '<path d="M12 17v5M5 17h14l-2-4V5h1V3H6v2h1v8z"/>',
    bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 21a2 2 0 0 0 4 0"/>',
    chk: '<path d="m5 12 4 4 10-10"/>',
    dots: '<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>',
  };
  return `<svg class="tcdz-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p[n] ?? ""}</svg>`;
}

const FORUM_MAP: [string, string][] = [["career", "jobs-careers-business"], ["job", "jobs-careers-business"], ["business", "jobs-careers-business"], ["japa", "housing-relocation"], ["immigra", "housing-relocation"], ["housing", "housing-relocation"], ["food", "events-culture-entertainment"], ["recipe", "events-culture-entertainment"], ["owambe", "events-culture-entertainment"], ["entertain", "events-culture-entertainment"], ["music", "events-culture-entertainment"], ["event", "events-culture-entertainment"], ["fashion", "events-culture-entertainment"], ["folktale", "events-culture-entertainment"], ["wahala", "wahala-general-gist"], ["gist", "wahala-general-gist"], ["news", "wahala-general-gist"], ["learning", "education-opportunities"], ["educat", "education-opportunities"], ["school", "education-opportunities"], ["family", "family-parenting-relationships"], ["parent", "family-parenting-relationships"], ["spotlight", "life-in-the-diaspora"], ["culture", "life-in-the-diaspora"]];

/** The forum a new story discussion goes into, picked from the story's categories (and their parents). */
export async function forumForPost(pid: number) {
  const slugs = ((await sql`select t.slug, coalesce(pt2.slug, '') parent from post_terms pt join terms t on t.taxonomy = pt.taxonomy and t.wp_id = pt.term_wp_id
      left join terms pt2 on pt2.taxonomy = t.taxonomy and pt2.wp_id = t.parent_wp_id
    where pt.post_wp_id = ${pid} and pt.taxonomy = 'category'`) as { slug: string; parent: string }[]).flatMap((r) => [r.slug, r.parent]).filter(Boolean);
  const forums = (await sql`select id::text, slug from public_forums where not is_cat order by sort, id`) as { id: string; slug: string }[];
  for (const s of slugs) for (const [k, v] of FORUM_MAP) if (s.includes(k)) { const f = forums.find((x) => x.slug === v); if (f) return f.id; }
  return forums[0]?.id ?? null;
}

export async function artTopic(pid: number): Promise<string | null> {
  const [r] = (await sql`select a.topic_id::text id from article_topics a join forum_topics t on t.id = a.topic_id
    where a.post_wp_id = ${pid} and t.status = 'publish'`) as { id: string }[];
  return r?.id ?? null;
}

export async function topicUrl(tid: string) {
  const [r] = (await sql`select t.slug, f.slug forum_slug from forum_topics t join forums f on f.id = t.forum_id where t.id = ${tid}`) as { slug: string; forum_slug: string }[];
  return r ? `/community/${r.forum_slug}/${r.slug}/` : "/community/";
}

export type Cm = { id: number; root: number; parent: number; name: string; image: string | null; ago: string; ts: number; body: string; likes: number; url: string };

export async function commentsData(tid: string | null): Promise<Cm[]> {
  if (!tid) return [];
  const rows = (await sql`select p.id::int, coalesce(p.parent_id, 0)::int parent, u.name, u.image, p.body, p.created_at,
      (select count(*)::int from forum_post_votes v where v.post_id = p.id and v.vote = 1) likes
    from forum_posts p left join "user" u on u.id = p.user_id
    where p.topic_id = ${tid} and p.status = 'publish' and not p.private order by p.created_at asc limit 300`) as { id: number; parent: number; name: string | null; image: string | null; body: string; created_at: string; likes: number }[];
  const by = new Map(rows.map((r) => [r.id, r]));
  const base = await topicUrl(tid);
  return rows.map((r) => {
    let root = r.id, par = r.parent, guard = 0;
    while (par && by.has(par) && guard++ < 20) { root = par; par = by.get(par)!.parent; }
    return { id: r.id, root, parent: r.parent, name: r.name ? displayName(r.name) : "Guest", image: r.image, ago: timeAgo(r.created_at), ts: new Date(r.created_at).getTime(),
      body: r.body.replace(/<p>\s*From the story:[\s\S]*?<\/p>/gi, ""), likes: r.likes, url: `${base}#post-${r.id}` };
  });
}

function cmItem(c: Cm, reply = false) {
  return `<li class="tcdz-cm${reply ? " reply" : ""}" data-id="${c.id}">${avatar(c.name, c.image, reply ? 32 : 40, "tcdz-av")}<div class="tcdz-cmb"><div class="tcdz-cmh"><b>${esc(c.name)}</b><small>${esc(c.ago)}</small><a class="tcdz-dots" href="${esc(c.url)}" title="View in the Community" aria-label="View in the Community">${ic("dots")}</a></div><div class="tcdz-cmt">${c.body}</div><div class="tcdz-cma"><button type="button" class="tcdz-like" data-tcdz-like="${c.id}" aria-pressed="false" data-signin="1">${ic("hrt")}<span>${c.likes}</span></button><button type="button" class="tcdz-rbtn" data-tcdz-reply="${c.root}" data-name="${esc(c.name)}" data-signin="1">${ic("rep")}Reply</button></div></div></li>`;
}

/** Threaded list: replies sit under their top comment; "top" ranks by likes and replies. Signed-in state is applied in the browser. */
export function commentsList(data: Cm[], sort = "top"): [string, number] {
  const roots: Cm[] = [], kids = new Map<number, Cm[]>();
  for (const c of data) { if (c.root === c.id) roots.push(c); else kids.set(c.root, [...(kids.get(c.root) ?? []), c]); }
  const score = (c: Cm) => c.likes * 3 + (kids.get(c.id)?.length ?? 0) * 2;
  roots.sort((a, b) => sort === "old" ? a.ts - b.ts : sort === "new" ? b.ts - a.ts : (score(b) - score(a)) || (b.ts - a.ts));
  let o = "";
  roots.forEach((c, i) => {
    let h = cmItem(c);
    const k = kids.get(c.id);
    // Replies go inside the comment body so they sit under it (WordPress put them beside it in the flex row).
    if (k?.length) h = h.slice(0, -11) + `<ul class="tcdz-kids">${k.map((x) => cmItem(x, true)).join("")}</ul></div></li>`;
    if (i >= 3) h = h.replace(/^<li class="tcdz-cm"/, '<li class="tcdz-cm tcdz-xtra" hidden');
    o += h;
  });
  return [o, roots.length];
}

export async function commentsHtml(pid: number, path: string) {
  const tid = await artTopic(pid);
  const data = await commentsData(tid);
  const [list, roots] = commentsList(data, "top");
  const signin = `/sign-in/?redirect_to=${encodeURIComponent(path + "#tcdz-comments")}`;
  let o = `<section class="tcdz tcdz-cms" id="tcdz-comments" data-pid="${pid}"><div class="tcdz-cmsh"><h2>${ic("cm")}Comments &amp; Discussion</h2><span class="tcdz-badge" data-tcdz-n>${data.length}</span></div><p class="tcdz-sub">Share your thoughts, ask questions or add your experience.</p>`;
  o += `<form class="tcdz-new" data-tcdz-new><span class="tcdz-av tcdz-avph">${ic("cm")}</span><div class="tcdz-newb"><textarea name="body" rows="3" maxlength="3000" placeholder="Join the conversation…" aria-label="Write a comment" readonly data-signin="1"></textarea><p class="tcdz-replying" hidden></p></div><a class="tcdz-btn red" href="${esc(signin)}">Sign in to comment</a></form>`;
  o += `<p class="tcdz-note" data-tcdz-guest><a href="${esc(signin)}">Sign in or join free</a> to comment, reply and like. Comments also appear in the Community.</p>`;
  o += `<div class="tcdz-cmbar"><div class="tcdz-tabs sm" role="tablist"><button type="button" data-csort="top" aria-selected="true">Top Comments</button><button type="button" data-csort="new" aria-selected="false">Latest</button></div><label class="tcdz-sort">Sort by: <select data-csel><option value="top">Most Relevant</option><option value="new">Newest</option><option value="old">Oldest</option></select></label></div>`;
  o += `<ul class="tcdz-cml">${list || '<li class="tcdz-empty" data-empty>No comments yet. Start the conversation.</li>'}</ul>`;
  o += `<button type="button" class="tcdz-all" data-tcdz-allc${roots > 3 ? "" : " hidden"}>View all ${data.length} comments${ic("arr")}</button>`;
  if (tid) o += `<p class="tcdz-note"><a href="${esc(await topicUrl(tid))}">Continue this discussion in the Community</a></p>`;
  return { html: o + "</section>", count: data.length };
}

type Row = { id: string; title: string; url: string; name: string; image: string | null; ago: string; replies: number; likes: number; views: number; cat: string; color: string; pinned: boolean; solved: boolean; excerpt: string };

const STOP = new Set(["about", "their", "there", "which", "would", "should", "could", "where", "while", "these", "those", "what", "when", "your", "with", "from", "that", "this", "have", "into", "more", "than", "they", "them", "every", "abroad", "african", "africans", "guide", "things", "how", "make"]);
export const dzWords = (s: string) => [...new Set(s.toLowerCase().replace(/<[^>]+>/g, " ").split(/[^\p{L}\p{N}]+/u).filter((x) => x.length > 4 && !STOP.has(x)))];

type Sort = "popular" | "active" | "trending" | "latest" | "replies" | "views";
type QOpts = { words?: string[]; fid?: string | null; not?: string[]; n: number; sort: Sort; type?: "" | "unanswered" | "questions" | "discussions" | "answered"; since?: number; pinned?: boolean; offset?: number };

const plainText = (s: string) => s.replace(/<p>\s*From the story:[\s\S]*?<\/p>/gi, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#0?39;|&#8217;/g, "’").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
const words22 = (s: string) => { const w = plainText(s).split(" ").filter(Boolean); return w.length > 22 ? w.slice(0, 22).join(" ") + "…" : w.join(" "); };

export async function q(o: QOpts): Promise<Row[]> {
  const not = (o.not ?? []).filter(Boolean).map(Number);
  const likes = o.words?.length ? o.words.slice(0, 6).map((w) => `%${w.replace(/[%_\\]/g, "")}%`) : null;
  const order = o.sort === "popular" ? sql`pc desc, likes desc, views desc` : o.sort === "active" ? sql`last_post_at desc nulls last, created_at desc`
    : o.sort === "latest" ? sql`created_at desc` : o.sort === "replies" ? sql`pc desc, last_post_at desc nulls last` : o.sort === "views" ? sql`views desc`
    : sql`(likes * 3 + pc * 2 + views / 25.0) / power(extract(epoch from now() - created_at) / 3600 + 2, 1.15) desc, created_at desc`;
  const type = o.type ?? "", since = o.since ?? 0, pin = Boolean(o.pinned);
  const rows = (await sql`select * from (select t.id::text, t.title, t.slug, f.slug forum_slug, f.title cat, coalesce(f.color, '#7a1a31') color, t.created_at, t.last_post_at, t.views, t.sticky, t.solved,
      u.name, u.image,
      (select p.body from forum_posts p where p.topic_id = t.id and p.is_first limit 1) body,
      (select count(*)::int from forum_posts p where p.topic_id = t.id and p.status = 'publish') pc,
      (select count(*)::int from forum_post_votes v join forum_posts p on p.id = v.post_id where p.topic_id = t.id and v.vote = 1) likes
    from forum_topics t join public_forums f on f.id = t.forum_id left join "user" u on u.id = t.user_id
    where t.status = 'publish' and not t.private
      and (${o.fid ?? null}::bigint is null or t.forum_id = ${o.fid ?? null}::bigint)
      and not (t.id = any(${not}::bigint[]))
      and (${likes}::text[] is null or t.title ilike any(${likes}::text[]))
      and (${since}::int = 0 or t.created_at > now() - make_interval(days => ${since}::int))
      and (${type} <> 'questions' or 'question' = any(t.tags))
      and (${type} <> 'discussions' or not ('question' = any(t.tags)))
      and (${type} <> 'answered' or t.solved)) x
    where (${type} <> 'unanswered' or (not solved and pc <= 1))
    order by ${pin ? sql`sticky desc,` : sql``} ${order} limit ${o.n} offset ${o.offset ?? 0}`) as { id: string; title: string; slug: string; forum_slug: string; cat: string; color: string; created_at: string; name: string | null; image: string | null; pc: number; likes: number; views: number; sticky: boolean; solved: boolean; body: string | null }[];
  return rows.map((r) => ({ id: r.id, title: r.title, url: `/community/${r.forum_slug}/${r.slug}/`, name: r.name ? displayName(r.name) : "Guest", image: r.image, ago: timeAgo(r.created_at),
    replies: Math.max(0, r.pc - 1), likes: r.likes, views: r.views, cat: r.cat, color: r.color, pinned: r.sticky, solved: r.solved, excerpt: words22(r.body ?? "") }));
}

export async function relatedHtml(title: string, fid: string | null, exclude: string[]) {
  const words = dzWords(title);
  let rows = words.length ? await q({ words, n: 3, sort: "popular", not: exclude }) : [];
  const not = () => [...exclude, ...rows.map((r) => r.id)];
  if (rows.length < 3 && fid) rows = rows.concat(await q({ fid, n: 3 - rows.length, sort: "active", not: not() }));
  if (rows.length < 3) rows = rows.concat(await q({ n: 3 - rows.length, sort: "trending", not: not() }));
  if (!rows.length) return "";
  const [f] = fid ? (await sql`select slug from forums where id = ${fid}`) as { slug: string }[] : [];
  const more = f ? `/community/${f.slug}/` : "/community/";
  let o = `<section class="tcdz tcdz-box tcdz-rel"><div class="tcdz-bh"><h2>${ic("cm")}Related Discussions</h2></div><ul>`;
  for (const r of rows) o += `<li><a href="${esc(r.url)}">${avatar(r.name, r.image, 38, "tcdz-av")}<span><b>${esc(r.title)}</b><small>${r.replies} ${r.replies === 1 ? "comment" : "comments"} · ${esc(r.ago)}</small></span>${ic("chev")}</a></li>`;
  return o + `</ul><a class="tcdz-all" href="${esc(more)}">View more related discussions${ic("arr")}</a></section>`;
}

const short = (a: string) => a.replace(/ ago$/, "").replace(/ hours?/, "h").replace(/ minutes?/, "m").replace(/ seconds?/, "s").replace(/ days?/, "d").replace(/ weeks?/, "w").replace(/ months?/, "mo").replace(/ years?/, "y");

export async function recentHtml(n = 5) {
  const rows = await q({ n, sort: "active" });
  if (!rows.length) return "";
  let o = `<section class="tcdz tcdz-box tcdz-recent"><div class="tcdz-bh"><h2>Recent Discussions</h2><a href="/community/">View All${ic("arr")}</a></div><ul>`;
  for (const r of rows) o += `<li>${avatar(r.name, r.image, 34, "tcdz-av")}<a href="${esc(r.url)}">${esc(r.title)}</a><span class="tcdz-pill" style="--c:${esc(r.color)}">${esc(r.cat.replace(/\s*(,|&).*$/, ""))}</span><span class="tcdz-rc"><span>${ic("cm")}${r.replies}</span><small>${esc(short(r.ago))}</small></span></li>`;
  return o + "</ul></section>";
}

export async function dzSide(pid: number, title: string) {
  const [fid, tid] = await Promise.all([forumForPost(pid), artTopic(pid)]);
  const [rel, rec] = await Promise.all([relatedHtml(title, fid, tid ? [tid] : []), recentHtml(5)]);
  return rel + rec;
}


/* ---------- homepage "Join the Conversation" and category panels (snippet 100 parts 1 and 2) ---------- */
const kfmt = (n: number) => n >= 1e6 ? `${Math.round(n / 1e5) / 10}M` : n >= 1000 ? `${Math.round(n / 100) / 10}K` : String(n);
const pill = (r: Row, sh = false) => r.cat ? `<span class="tcdz-pill" style="--c:${esc(r.color)}">${esc(sh ? r.cat.replace(/\s*(,|&).*$/, "") : r.cat)}</span>` : "";
const stats = (r: Row) => `<span class="tcdz-st"><span title="Replies">${ic("cm")}${kfmt(r.replies)}</span><span title="Likes">${ic("hrt")}${kfmt(r.likes)}</span><span title="Views">${ic("eye")}${kfmt(r.views)}</span></span>`;
/** /community/new/ sends guests to sign in and back. */
const startAttr = (fslug = "") => `href="/community/new/?${fslug ? `forum=${esc(fslug)}&amp;` : ""}type=discussion"`;

export async function homeHtml() {
  const tabs: [string, string][] = [["trending", "Trending"], ["latest", "Latest"], ["popular", "Popular"], ["unanswered", "Unanswered"]];
  const sets = await Promise.all(tabs.map(async ([k]) => {
    let rows = await q({ n: 3, sort: k === "trending" ? "trending" : k === "popular" ? "popular" : "latest", type: k === "unanswered" ? "unanswered" : "", since: k === "trending" ? 60 : 0 });
    if (k === "trending" && rows.length < 3) rows = await q({ n: 3, sort: "popular" });
    return rows;
  }));
  let o = `<section class="tcdz tcdz-home" data-tcdz-tabs><div class="tcdz-hh"><div><h2>Join the Conversation</h2><p>Real questions. Real people. Real experiences.</p></div><a class="tcdz-more" href="/community/">View All Discussions${ic("arr")}</a></div><div class="tcdz-tabs" role="tablist">`;
  tabs.forEach(([k, l], i) => { o += `<button type="button" role="tab" data-tab="${k}" aria-selected="${i ? "false" : "true"}">${l}</button>`; });
  o += "</div>";
  tabs.forEach(([k], i) => {
    const rows = sets[i]!;
    o += `<div class="tcdz-cards" data-panel="${k}"${i ? " hidden" : ""}>`;
    if (!rows.length) o += `<p class="tcdz-empty">${k === "unanswered" ? "Every question has an answer so far. Nice work, community!" : `No discussions yet. <a ${startAttr()}>Start the first one</a>.`}</p>`;
    for (const r of rows) o += `<article class="tcdz-card"><div class="tcdz-ct">${pill(r)}</div><h3><a href="${esc(r.url)}">${esc(r.title)}</a></h3>${r.excerpt ? `<p class="tcdz-ex">${esc(r.excerpt)}</p>` : ""}<div class="tcdz-by">${avatar(r.name, r.image, 36, "tcdz-av")}<span><b>${esc(r.name)}</b><small>${esc(r.ago)}</small></span></div><div class="tcdz-cf">${stats(r)}</div></article>`;
    o += "</div>";
  });
  return o + "</section>";
}

function row(r: Row) {
  return `<li class="tcdz-row${r.pinned ? " pinned" : ""}">${avatar(r.name, r.image, 40, "tcdz-av")}<div class="tcdz-rm"><div class="tcdz-rt"><a href="${esc(r.url)}">${esc(r.title)}</a>${r.pinned ? `<span class="tcdz-pinic" title="Pinned">${ic("pin")}</span>` : ""}</div><small class="tcdz-rb">${esc(r.name)} · ${esc(r.ago)}</small></div>${stats(r)}</li>`;
}

export async function followState(fid: string, uid: string | null) {
  const [r] = (await sql`select count(*)::int n, coalesce(bool_or(user_id = ${uid ?? ""}), false) mine from forum_follows where forum_id = ${fid}`) as { n: number; mine: boolean }[];
  return { n: r?.n ?? 0, on: Boolean(r?.mine) };
}

const FORUM_MAP_TERMS = async (slugs: string[]) => {
  const forums = (await sql`select id::text, slug, title, (select count(*)::int from forum_topics t where t.forum_id = f.id and t.status = 'publish' and not t.private) topics from public_forums f where not is_cat order by sort, id`) as { id: string; slug: string; title: string; topics: number }[];
  for (const s of slugs) for (const [k, v] of FORUM_MAP) if (s.includes(k)) { const f = forums.find((x) => x.slug === v); if (f) return f; }
  return forums[0] ?? null;
};

type Art = { path: string; title: string; published_at: string | null; cover: string | null };

/** Shown under a category's posts (page 1 only). Follow state is filled in by the browser so the page can stay cached. */
export async function catPanelHtml(slug: string, name: string, arts: Art[]) {
  const [t] = (await sql`select coalesce(p.slug, '') parent from terms t left join terms p on p.taxonomy = t.taxonomy and p.wp_id = t.parent_wp_id where t.taxonomy = 'category' and t.slug = ${slug}`) as { parent: string }[];
  const fo = await FORUM_MAP_TERMS([slug, t?.parent ?? ""].filter(Boolean));
  if (!fo) return "";
  const [rows, fs, evs] = await Promise.all([
    q({ fid: fo.id, n: 5, sort: "active", pinned: true }),
    followState(fo.id, null),
    Promise.resolve(sql`select e.title, e.path, e.starts_at, coalesce(v.city, '') city, coalesce(v.state, '') region, coalesce(v.country, '') country, coalesce(v.name, '') venue
      from public_events e left join venues v on v.wp_id = e.venue_wp_id where coalesce(e.ends_at, e.starts_at) >= now() order by e.starts_at limit 5`).catch(() => []) as Promise<{ title: string; path: string; starts_at: string; city: string; region: string; country: string; venue: string }[]>,
  ]);
  const nm = plainText(name), ft = plainText(fo.title);
  const signin = `/sign-in/?redirect_to=${encodeURIComponent(`/category/${slug}/`)}`;
  let o = `<section class="tcdz tcdz-catp" data-tcdz-tabs><div class="tcdz-cph"><div><h2>${esc(nm)} Discussions</h2><p>Questions and conversations from ${esc(ft)} in the Community.</p></div><div class="tcdz-cpf"><a class="tcdz-follow" href="${esc(signin)}" data-tcdz-fid="${fo.id}">${ic("bell")}<span>Follow</span></a><small><b data-tcdz-fn>${kfmt(fs.n)}</b> ${fs.n === 1 ? "follower" : "followers"} · ${kfmt(fo.topics)} discussions</small></div></div>`;
  o += `<div class="tcdz-cpbar"><div class="tcdz-utabs" role="tablist"><button type="button" role="tab" data-tab="d" aria-selected="true">Discussions</button><button type="button" role="tab" data-tab="a" aria-selected="false">Articles</button><button type="button" role="tab" data-tab="e" aria-selected="false">Events</button><button type="button" role="tab" data-tab="r" aria-selected="false">Resources</button></div><a class="tcdz-btn green" ${startAttr(fo.slug)}>${ic("plus")}Start a Discussion</a></div>`;
  o += `<div data-panel="d"><ul class="tcdz-rows">${rows.length ? rows.map(row).join("") : '<li class="tcdz-empty">No discussions here yet. Be the first to start one.</li>'}</ul><a class="tcdz-all" href="/community/${esc(fo.slug)}/">View all ${esc(ft)} discussions${ic("arr")}</a></div>`;
  const d = (s: string | null, f: Intl.DateTimeFormatOptions) => s ? new Date(s).toLocaleString("en-US", { timeZone: "UTC", ...f }) : "";
  o += `<div data-panel="a" hidden><ul class="tcdz-rows">${arts.slice(0, 5).map((p) => `<li class="tcdz-row"><span class="tcdz-thumb" style="background-image:url(${esc(p.cover ? (coverPath(p.cover) ?? "") : "")})"></span><div class="tcdz-rm"><div class="tcdz-rt"><a href="${esc(p.path)}">${esc(plainText(p.title))}</a></div><small class="tcdz-rb">${esc(d(p.published_at, { month: "short", day: "numeric", year: "numeric" }))}</small></div></li>`).join("") || '<li class="tcdz-empty">No articles yet.</li>'}</ul></div>`;
  const pinSvg = '<svg class="tcdz-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>';
  o += `<div data-panel="e" hidden><ul class="tcdz-rows">${evs.map((e) => {
    const reg = e.region || e.country, lc = (e.city + (e.city && reg ? ", " : "") + reg).trim() || plainText(e.venue);
    const when = `${d(e.starts_at, { weekday: "short" })}, ${d(e.starts_at, { month: "short", day: "numeric" })} · ${d(e.starts_at, { hour: "numeric", minute: "2-digit" }).toLowerCase()}`;
    return `<li class="tcdz-row"><span class="tcdz-date"><b>${d(e.starts_at, { day: "numeric" })}</b>${d(e.starts_at, { month: "short" })}</span><div class="tcdz-rm"><div class="tcdz-rt"><a href="${esc(e.path)}">${esc(plainText(e.title))}</a></div><small class="tcdz-rb">${esc(when)}${lc ? `<span class="tcdz-evl">${pinSvg}${esc(lc)}</span>` : ""}</small></div></li>`;
  }).join("") || '<li class="tcdz-empty">No upcoming events right now.</li>'}</ul><a class="tcdz-all" href="/events/">See all events${ic("arr")}</a></div>`;
  const res: [string, string][] = [["Find African-owned businesses", "/directory/"], ["Churches and mosques near you", "/community/services/"], ["Jobs and career help", "/community/jobs/"], ["Build a free resume", "/community/jobs/resume/"], ["Ask the community a question", "/community/"]];
  o += `<div data-panel="r" hidden><ul class="tcdz-rows">${res.map(([l, h]) => `<li class="tcdz-row tcdz-res"><a href="${h}">${esc(l)}${ic("chev")}</a></li>`).join("")}</ul></div></section>`;
  return o;
}

/** The category panel is cached, so the Follow button for a signed-in member is filled in here. */
export const TCDZ_PANEL_JS = String.raw`(function(){var b=document.querySelector('[data-tcdz-fid]');if(!b)return;
fetch('/api/dz/?action=tcdz_fstate&fid='+b.getAttribute('data-tcdz-fid'),{credentials:'same-origin',cache:'no-store'}).then(function(r){return r.json()}).then(function(d){if(!d.in)return;
if(!b)return;var x=document.createElement('button');x.type='button';x.className='tcdz-follow'+(d.on?' on':'');x.setAttribute('data-tcdz-follow',b.getAttribute('data-tcdz-fid'));x.setAttribute('aria-pressed',d.on?'true':'false');x.innerHTML=b.innerHTML;x.querySelector('span').textContent=d.on?'Following':'Follow';b.replaceWith(x);var n=document.querySelector('[data-tcdz-fn]');if(n&&d.n!=null)n.textContent=d.n}).catch(function(){})})();`;
