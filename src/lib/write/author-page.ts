import "server-only";
import { sql } from "@/lib/db";
import {
  esc, icon, num, mdy, strip, trimWords, words, avatar, SITE_ICON, socialsHtml, mediaHtml, profileOf, authorRow, authorState, cats, decode, type Me, type Profile,
} from "@/lib/write/core";

/* Public author profile (/author/{slug}/) and the article author box, ported from WordPress snippet 222 (tcwp). */

export type AuthorPerson = { uid: string; wp: number | null; org: boolean; me: Me; p: Profile; trusted: boolean; isAuthor: boolean; since: string };

export async function personBySlug(slug: string): Promise<AuthorPerson | null> {
  const r = (await sql`select u.id, u.name, coalesce(u.role, '') role, u.image, u."wpUserId" wp, u.email, u."createdAt" created, a.since
    from member_profiles mp join "user" u on u.id = mp.user_id left join authors a on a.user_id = u.id where mp.slug = ${slug}`) as (Me & { created: string; since: string | null })[];
  const u = r[0];
  if (!u) return null;
  const st = authorState(u, await authorRow(u.id));
  return { uid: u.id, wp: u.wp, org: u.wp === 1, me: u, p: await profileOf(u.id), trusted: st.trusted, isAuthor: st.is, since: u.since ?? u.created };
}

/** Published stories by a person: those written on the new site, plus WordPress posts credited to their WordPress account. */
export const byPerson = (a: { uid: string; wp: number | null }) => sql`(p.author_user_id = ${a.uid} or (p.author_user_id is null and p.author_wp_id = ${a.wp ?? -1}))`;

type Card = { id: number; title: string; path: string; excerpt: string; content: string; published: string; thumb: string | null; cat: { name: string; slug: string } | null; responses: number };

export async function personStats(a: AuthorPerson) {
  const [r] = (await sql`select count(*)::int stories, coalesce(sum((select total from post_views v where v.post_wp_id = p.wp_id)), 0)::int views,
      coalesce(sum((select count(*) from article_topics t join forum_posts fp on fp.topic_id = t.topic_id where t.post_wp_id = p.wp_id and fp.status = 'publish' and not fp.private)), 0)::int responses
    from posts p where p.status = 'publish' and ${byPerson(a)}`) as { stories: number; views: number; responses: number }[];
  return r!;
}

export async function personPosts(a: AuthorPerson, page: number, per = 12): Promise<{ rows: Card[]; pages: number }> {
  const rows = (await sql`select p.wp_id::int id, p.title, p.path, p.excerpt_html excerpt, p.content_html content, p.published_at published, m.source_url thumb,
      (select json_build_object('name', t.name, 'slug', t.slug) from post_terms pt join terms t on t.taxonomy = pt.taxonomy and t.wp_id = pt.term_wp_id
        where pt.post_wp_id = p.wp_id and pt.taxonomy = 'category' and t.slug not in ('uncategorized') order by t.name limit 1) cat,
      (select count(*)::int from article_topics t join forum_posts fp on fp.topic_id = t.topic_id where t.post_wp_id = p.wp_id and fp.status = 'publish' and not fp.private) responses,
      count(*) over ()::int total
    from posts p left join media m on m.wp_id = p.featured_media_wp
    where p.status = 'publish' and ${byPerson(a)} order by p.published_at desc nulls last limit ${per} offset ${(page - 1) * per}`) as (Card & { total: number })[];
  return { rows, pages: Math.max(1, Math.ceil((rows[0]?.total ?? 0) / per)) };
}

const rel = (u: string | null) => (u ? u.replace(/^https?:\/\/(?:www\.)?tokunbocentral\.com/, "") : u);
const arrow = () => icon('<path d="M5 12h14M13 6l6 6-6 6"/>');
const ORG_BIO = "Real stories, practical tips and resources to help Africans abroad live, work and thrive.";

export async function authorPageHtml(a: AuthorPerson, page: number, viewerId: string | null) {
  const p = a.p, me = viewerId === a.uid, org = a.org;
  const s = await personStats(a);
  const { rows, pages } = await personPosts(a, page);
  const url = `/author/${p.slug}/`;
  let o = '<div class="tcwp"><section class="cvr" aria-hidden="true"></section><div class="wrap">';
  o += `<section class="hd">${org ? `<img class="av" src="${SITE_ICON}" alt="" width="128" height="128">` : avatar(p.name, p.image, 128)}<div class="nm"><p class="eye">${org ? "Tokunbo Central" : a.trusted ? "Tokunbo Central author" : "Contributor"}</p><h1>${esc(p.name)}</h1>${p.headline ? `<p class="hl">${esc(p.headline)}</p>` : ""}${socialsHtml(p, 30, "tcwr-soc lg")}</div>`;
  o += `<div class="ac">${me ? '<a class="btn w" href="/write/?tab=profile">Edit profile</a><a class="btn gh" href="/write/">Dashboard</a>' : ""}<button type="button" class="btn gh sh" data-url="${esc("https://tokunbocentral.com" + url)}" data-t="${esc(p.name + " on Tokunbo Central")}">${icon('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>')}Share</button></div></section>`;
  o += `<ul class="st"><li><b>${s.stories.toLocaleString("en-US")}</b><span>${s.stories === 1 ? "Story" : "Stories"}</span></li>`;
  if (s.views >= 50) o += `<li><b>${esc(num(s.views))}</b><span>Reads</span></li>`;
  if (s.responses) o += `<li><b>${s.responses.toLocaleString("en-US")}</b><span>Comments</span></li>`;
  o += `<li><b>${esc(new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "America/Chicago" }).format(new Date(a.since)))}</b><span>${org ? "Since" : "Writing since"}</span></li></ul>`;
  const bio = p.bio || (org ? ORG_BIO : "");
  const all = await cats();
  const top = p.topics.map((t) => all.find((c) => c.id === t)).filter(Boolean).map((c) => `<a href="/category/${esc(c!.slug)}/">${esc(c!.name)}</a>`);
  if (bio || top.length) o += `<section class="ab card"><h2>About</h2>${bio ? bio.split(/\n{2,}/).map((x) => `<p>${esc(x).replace(/\n/g, "<br />\n")}</p>`).join("\n") : ""}${top.length ? `<div class="tp"><span>Writes about</span>${top.join("")}</div>` : ""}</section>`;
  else if (me) o += '<section class="ab card em"><p>Add a bio, your links and a featured video so readers know who you are.</p><a class="btn w" href="/write/?tab=profile">Complete your profile</a></section>';
  const med = mediaHtml(p);
  if (med) o += `<section class="md"><h2>See more of my work</h2><div class="mg">${med}</div></section>`;
  o += `<section class="ps"><h2>${org ? "Latest stories" : "Stories by " + esc(p.name)}</h2>`;
  if (rows.length) {
    o += '<div class="gr">';
    for (const po of rows) {
      const th = rel(po.thumb);
      const ex = trimWords(po.excerpt ? strip(po.excerpt) : strip(po.content), 20);
      o += `<article class="pc"><a class="im" href="${esc(po.path)}"${th ? ` style="background-image:url(${esc(th)})"` : ""} aria-hidden="true" tabindex="-1"></a><div class="bd">${po.cat ? `<a class="ct" href="/category/${esc(po.cat.slug)}/">${esc(decode(po.cat.name))}</a>` : ""}<h3><a href="${esc(po.path)}">${esc(strip(po.title))}</a></h3><p>${esc(ex)}</p><small>${esc(po.published ? mdy(po.published) : "")} · ${Math.max(1, Math.round(words(po.content) / 220))} min read${po.responses ? ` · ${po.responses} comments` : ""}</small></div></article>`;
    }
    o += "</div>";
    if (pages > 1) {
      const link = (n: number) => (n === 1 ? url : `${url}page/${n}/`);
      o += '<nav class="pg" aria-label="More stories">';
      if (page > 1) o += `<a class="prev page-numbers" href="${link(page - 1)}">‹ Newer</a>`;
      for (let n = 1; n <= pages; n++) o += n === page ? `<span aria-current="page" class="page-numbers current">${n}</span>` : `<a class="page-numbers" href="${link(n)}">${n}</a>`;
      if (page < pages) o += `<a class="next page-numbers" href="${link(page + 1)}">Older ›</a>`;
      o += "</nav>";
    }
  } else o += `<div class="card em"><p>${me ? "Your published stories will appear here." : "No stories published yet. Check back soon."}</p>${me ? '<a class="btn w" href="/write/?tab=write">Write a story</a>' : ""}</div>`;
  o += "</section>";
  if (!me) o += `<section class="cta"><div><h2>Have a story to tell?</h2><p>Write for Tokunbo Central and reach Africans across the diaspora.</p></div><a class="btn au" href="/write/">Become an author ${arrow()}</a></section>`;
  return o + "</div></div>";
}

export const AUTHOR_JS = `document.querySelectorAll('.tcwp .sh').forEach(function(b){b.addEventListener('click',function(){var u=b.getAttribute('data-url'),t=b.getAttribute('data-t');if(navigator.share){navigator.share({title:t,url:u}).catch(function(){});}else if(navigator.clipboard){navigator.clipboard.writeText(u).then(function(){b.lastChild.textContent='Link copied';});}});});`;

/** "Written by" box under a member's article (tcwp_box). */
export async function authorBox(postId: number) {
  // Stories written on the new site carry author_user_id; WordPress posts are matched through the author's WordPress account.
  const [r] = (await sql`select coalesce(p.author_user_id, (select u.id from "user" u where u."wpUserId" = p.author_wp_id limit 1)) uid,
      (p.author_user_id is not null) member, (p.author_user_id is null and p.author_wp_id = 1) org
    from posts p where p.wp_id = ${postId}`) as { uid: string | null; member: boolean; org: boolean }[];
  if (!r?.uid) return null;
  const p = await profileOf(r.uid);
  if (!p.slug) return null;
  const url = `/author/${p.slug}/`;
  const img = r.org ? SITE_ICON : p.image;
  if (r.org && !p.bio) p.bio = "Real stories, practical tips and resources to help Africans abroad live, work and thrive.";
  const html = `<div class="tcar-author tcwp-box">${avatar(p.name, img, 64, "tcar-av")}<div class="tx"><span>Written by</span><b><a href="${esc(url)}">${esc(p.name)}</a></b>${p.headline ? `<em>${esc(p.headline)}</em>` : ""}${p.bio ? `<p>${esc(trimWords(p.bio, 45))}</p>` : ""}${socialsHtml(p, 8)}</div><a class="tcar-btn ghost" href="${esc(url)}">View profile</a></div>`
    + `<p class="tcwp-wf">${icon('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>')}Have a story to share? <a href="/write/">Write for Tokunbo Central</a></p>`;
  return { name: p.name, url, html, image: img, member: r.member, org: r.org };
}

/* Author box base styles from WordPress snippet 75 (article page layout); snippet 222's WP_CSS layers on top. */
export const BOX_CSS = String.raw`.tcar-av{width:48px;height:48px;border-radius:50%;object-fit:cover;flex:none;background:#f1ece0}
.tcar-btn,.tcar-btn:not(#x){display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:11px 18px;border-radius:6px;background:#1f4a33!important;color:#fff!important;border:1px solid #1f4a33!important;font:700 14px/1 Arial,sans-serif!important;cursor:pointer;white-space:nowrap;text-decoration:none!important;box-shadow:none!important}
.tcar-btn.ghost:not(#x){background:#fff!important;color:#7a1a31!important;border-color:#7a1a31!important}
.tcar-author{display:flex;align-items:center;gap:16px;border:1px solid #ece6d6;border-radius:12px;padding:18px 20px;background:#fff;margin:28px 0 10px}
.tcar-author .tcar-av{width:64px;height:64px}
.tcar-author div{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;font-size:13px;color:#6b7368}
.tcar-author b{font-size:16px;color:#1f2a22}
.tcar-author p{margin:4px 0 0!important;font-size:14px;line-height:1.5;color:#4d574f}
@media(max-width:720px){.tcar-author{flex-wrap:wrap}}`;
