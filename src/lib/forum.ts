import { sql } from "@/lib/db";
import { stripTags } from "@/lib/content";

export const FORUM_PAGE = 20;
export const TYPE_TAGS = ["question", "discussion", "announcement", "tips"] as const;
export type Sort = "new" | "active" | "trending" | "replies" | "views";
export const SORTS: [Sort, string][] = [["new", "Newest first"], ["active", "Recently active"], ["trending", "Trending"], ["replies", "Most replies"], ["views", "Most viewed"]];

export type Forum = { id: string; slug: string; title: string; description: string; icon: string | null; color: string | null; topics: number; posts: number };
export type TopicRow = {
  id: string; slug: string; title: string; forum_slug: string; forum_title: string; created_at: string; last_post_at: string;
  views: number; sticky: boolean; solved: boolean; closed: boolean; tags: string[]; author: string | null; replies: number; excerpt: string;
};

/** First name and last initial, as the live forum shows members ("Jenny H."). */
export function displayName(name: string | null | undefined) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Member";
  if (parts.length === 1 || /^tokunbo central$/i.test(parts.join(" "))) return parts.join(" ");
  return `${parts[0]} ${parts[parts.length - 1]!.charAt(0).toUpperCase()}.`;
}

export const tagLabel = (t: string) => (/[A-Z]/.test(t) ? t : t.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()));
export const topicPath = (t: { forum_slug: string; slug: string }) => `/community/${t.forum_slug}/${t.slug}/`;
export const typeOf = (tags: string[]) => TYPE_TAGS.find((t) => tags.includes(t)) ?? "discussion";

export function timeAgo(d: string | Date) {
  const s = Math.max(1, Math.round((Date.now() - new Date(d).getTime()) / 1000));
  const steps: [number, string][] = [[60, "second"], [60, "minute"], [24, "hour"], [7, "day"], [4.345, "week"], [12, "month"], [Infinity, "year"]];
  let v = s;
  for (const [n, unit] of steps) {
    if (v < n) { const r = Math.floor(v); return `${r} ${unit}${r === 1 ? "" : "s"} ago`; }
    v /= n;
  }
  return "";
}

export async function listForums() {
  return (await sql`
    select f.id::text, f.slug, f.title, f.description, f.icon, f.color,
      (select count(*)::int from forum_topics t where t.forum_id = f.id and t.status = 'publish' and not t.private) topics,
      (select count(*)::int from forum_posts p join forum_topics t on t.id = p.topic_id where t.forum_id = f.id and p.status = 'publish' and not p.private and not t.private) posts
    from public_forums f where not f.is_cat order by f.sort, f.id`) as Forum[];
}

export async function listTopics(o: { forumId?: string; type?: string; tag?: string; sort?: Sort; unanswered?: boolean; page?: number; excludeId?: string; limit?: number }) {
  const limit = o.limit ?? FORUM_PAGE;
  const offset = ((o.page ?? 1) - 1) * limit;
  const sort = o.sort ?? "new";
  const rows = (await sql`
    with t as (
      select t.id, t.slug, t.title, f.slug forum_slug, f.title forum_title, t.created_at, t.last_post_at, t.views, t.sticky, t.solved, t.closed, t.tags,
        u.name author, (select count(*)::int from forum_posts p where p.topic_id = t.id and not p.is_first and p.status = 'publish' and not p.private) replies,
        (select left(regexp_replace(p.body, '<[^>]+>', ' ', 'g'), 400) from forum_posts p where p.topic_id = t.id and p.is_first limit 1) excerpt
      from forum_topics t join public_forums f on f.id = t.forum_id left join "user" u on u.id = t.user_id
      where t.status = 'publish' and not t.private
        and (${o.forumId ?? null}::bigint is null or t.forum_id = ${o.forumId ?? null}::bigint)
        and (${o.type ?? null}::text is null or ${o.type ?? null}::text = any(t.tags))
        and (${o.tag ?? null}::text is null or lower(${o.tag ?? null}::text) = any(select lower(x) from unnest(t.tags) x))
        and (${o.excludeId ?? null}::bigint is null or t.id <> ${o.excludeId ?? null}::bigint)
    )
    select id::text, slug, title, forum_slug, forum_title, created_at, last_post_at, views, sticky, solved, closed, tags, author, replies, excerpt,
      count(*) over ()::int total
    from t where (not ${Boolean(o.unanswered)} or replies = 0)
    order by case when ${o.forumId ? true : false} then sticky end desc nulls last,
      case ${sort} when 'replies' then replies::float8 when 'views' then views::float8
        when 'trending' then (replies * 5 + views)::float8 / power(extract(epoch from now() - created_at) / 3600 + 2, 1.5)
        when 'active' then extract(epoch from last_post_at) else extract(epoch from created_at) end desc, id desc
    limit ${limit} offset ${offset}`) as (TopicRow & { total: number })[];
  return { rows: rows.map((r) => ({ ...r, excerpt: stripTags(r.excerpt ?? "").replace(/\s+/g, " ").trim() })), total: rows[0]?.total ?? 0 };
}

export async function getForum(id: string) {
  const r = (await sql`select id::text, slug, title, description, icon, color from public_forums where id = ${id} and not is_cat`) as Omit<Forum, "topics" | "posts">[];
  return r[0] ?? null;
}

export type PostRow = { id: string; parent_id: string | null; body: string; created_at: string; is_first: boolean; is_answer: boolean; author: string | null; user_id: string | null; score: number };

export async function getTopic(id: string) {
  const r = (await sql`
    select t.id::text, t.slug, t.title, t.created_at, t.modified_at, t.views, t.solved, t.closed, t.tags, t.user_id,
      f.id::text forum_id, f.slug forum_slug, f.title forum_title, u.name author
    from forum_topics t join public_forums f on f.id = t.forum_id left join "user" u on u.id = t.user_id
    where t.id = ${id} and t.status = 'publish' and not t.private`) as {
      id: string; slug: string; title: string; created_at: string; modified_at: string; views: number; solved: boolean; closed: boolean; tags: string[];
      user_id: string | null; forum_id: string; forum_slug: string; forum_title: string; author: string | null }[];
  if (!r[0]) return null;
  const posts = (await sql`
    select p.id::text, p.parent_id::text, p.body, p.created_at, p.is_first, p.is_answer, u.name author, p.user_id,
      coalesce((select sum(vote)::int from forum_post_votes v where v.post_id = p.id), 0) score
    from forum_posts p left join "user" u on u.id = p.user_id
    where p.topic_id = ${id} and p.status = 'publish' and not p.private order by p.is_first desc, p.created_at`) as PostRow[];
  return { ...r[0], posts };
}

/** Plain text from the reply box, made safe to store and show as HTML. */
export function textToHtml(text: string) {
  const esc = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  return esc.split(/\n{2,}/).map((p) => `<p>${p.trim().replace(/\n/g, "<br>")}</p>`).filter((p) => p !== "<p></p>").join("\n");
}

export function slugify(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 90) || "topic";
}

// The live forum shows times in the site's time zone (US Central), e.g. "Oct 24, 2026 at 11:18 AM".
const TZ = "America/Chicago";
export const fmtDate = (d: string) => {
  const x = new Date(d);
  return `${x.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: TZ })} at ${x.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: TZ })}`;
};
