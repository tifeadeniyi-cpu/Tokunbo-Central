import "server-only";
import { sql } from "@/lib/db";
import { esc, avatar } from "@/lib/write/core";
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

type Row = { id: string; title: string; url: string; name: string; image: string | null; ago: string; replies: number; cat: string; color: string };

const STOP = new Set(["about", "their", "there", "which", "would", "should", "could", "where", "while", "these", "those", "what", "when", "your", "with", "from", "that", "this", "have", "into", "more", "than", "they", "them", "every", "abroad", "african", "africans", "guide", "things", "how", "make"]);
export const dzWords = (s: string) => [...new Set(s.toLowerCase().replace(/<[^>]+>/g, " ").split(/[^\p{L}\p{N}]+/u).filter((x) => x.length > 4 && !STOP.has(x)))];

async function q(o: { words?: string[]; fid?: string | null; not?: string[]; n: number; sort: "popular" | "active" | "trending" }): Promise<Row[]> {
  const not = (o.not ?? []).filter(Boolean).map(Number);
  const likes = o.words?.length ? o.words.slice(0, 6).map((w) => `%${w.replace(/[%_\\]/g, "")}%`) : null;
  const order = o.sort === "popular" ? sql`pc desc, likes desc, views desc` : o.sort === "active" ? sql`last_post_at desc nulls last, created_at desc`
    : sql`(likes * 3 + pc * 2 + views / 25.0) / power(extract(epoch from now() - created_at) / 3600 + 2, 1.15) desc, created_at desc`;
  const rows = (await sql`select * from (select t.id::text, t.title, t.slug, f.slug forum_slug, f.title cat, coalesce(f.color, '#7a1a31') color, t.created_at, t.last_post_at, t.views,
      u.name, u.image,
      (select count(*)::int from forum_posts p where p.topic_id = t.id and p.status = 'publish') pc,
      (select count(*)::int from forum_post_votes v join forum_posts p on p.id = v.post_id where p.topic_id = t.id and v.vote = 1) likes
    from forum_topics t join public_forums f on f.id = t.forum_id left join "user" u on u.id = t.user_id
    where t.status = 'publish' and not t.private
      and (${o.fid ?? null}::bigint is null or t.forum_id = ${o.fid ?? null}::bigint)
      and not (t.id = any(${not}::bigint[]))
      and (${likes}::text[] is null or t.title ilike any(${likes}::text[]))) x
    order by ${order} limit ${o.n}`) as { id: string; title: string; slug: string; forum_slug: string; cat: string; color: string; created_at: string; name: string | null; image: string | null; pc: number }[];
  return rows.map((r) => ({ id: r.id, title: r.title, url: `/community/${r.forum_slug}/${r.slug}/`, name: r.name ? displayName(r.name) : "Guest", image: r.image, ago: timeAgo(r.created_at), replies: Math.max(0, r.pc - 1), cat: r.cat, color: r.color }));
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
