import "server-only";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { iso } from "@/lib/admin/format";

/**
 * Content & Media data. Articles come from the posts table (imported from WordPress, plus drafts written here
 * with ids from 1,000,000). Curated external media come from the feeds the new site already builds
 * (feed_cache). Editorial workflow sits in editorial_items beside both, so a WordPress re-import or a feed
 * refresh can't overwrite an editor's decisions.
 */
export const NEW_POST_MIN = 1_000_000;
export type Kind = "article" | "news" | "music" | "video" | "movie";
export const KIND_LABEL: Record<Kind, string> = { article: "Article", news: "News link", music: "Music", video: "Video", movie: "Movie" };
export const KIND_ICON: Record<Kind, string> = { article: "file", news: "link", music: "music", video: "video", movie: "film" };
export const WORKFLOWS = ["draft", "in_review", "changes_requested", "approved", "scheduled", "published", "needs_update", "archived"] as const;
export type Workflow = (typeof WORKFLOWS)[number];
export const WF_LABEL: Record<Workflow, string> = { draft: "Draft", in_review: "In review", changes_requested: "Changes requested", approved: "Approved", scheduled: "Scheduled", published: "Published", needs_update: "Needs update", archived: "Archived" };
export const WF_TONE: Record<Workflow, string> = { draft: "muted", in_review: "warn", changes_requested: "bad", approved: "", scheduled: "", published: "ok", needs_update: "warn", archived: "muted" };

export type Row = {
  source: string; ref: string; kind: Kind; title: string; category: string; external: boolean; owner: string; owner_id: string | null;
  workflow: Workflow; updated_at: string | null; thumb: string | null; href: string | null; scheduled_for: string | null; timezone: string; published_at: string | null; editable: boolean;
  /** Set for member stories from Write for Us (posts.author_user_id). */
  member_author?: string | null;
};

type Overlay = { source: string; ref: string; workflow: Workflow; owner_id: string | null; owner: string | null; scheduled_for: string | null; timezone: string; updated_at: string; title: string | null; hidden: boolean | null };

export async function articleRows(): Promise<Row[]> {
  const rows = (await sql`select p.wp_id::text ref, p.title, p.path, p.status, p.published_at, p.modified_at, m.source_url thumb,
      coalesce(e.owner_id, u.id) owner_id, coalesce(eo.name, u.name, 'WordPress') owner, e.workflow, e.scheduled_for, coalesce(e.timezone, 'America/Chicago') timezone, e.updated_at e_updated, e.is_external, au.name member_author,
      (select string_agg(t.name, ', ') from post_terms pt join terms t on t.wp_id = pt.term_wp_id and t.taxonomy = pt.taxonomy where pt.post_wp_id = p.wp_id and pt.taxonomy = 'category') cats
    from posts p left join media m on m.wp_id = p.featured_media_wp left join "user" u on u."wpUserId" = p.author_wp_id
    left join editorial_items e on e.source = 'post' and e.ref = p.wp_id::text left join "user" eo on eo.id = e.owner_id
    left join "user" au on au.id = to_jsonb(p) ->> 'author_user_id'
    where p.status in ('publish', 'future', 'draft', 'pending', 'private')`) as {
    ref: string; title: string; path: string; status: string; published_at: string | null; modified_at: string | null; thumb: string | null; owner_id: string | null; owner: string;
    workflow: Workflow | null; scheduled_for: string | null; timezone: string; e_updated: string | null; is_external: boolean | null; cats: string | null; member_author: string | null }[];
  return rows.map((r) => {
    const derived: Workflow = r.status === "publish" ? "published" : r.status === "future" ? "scheduled" : "draft";
    const workflow = r.workflow ?? derived;
    const updated = [iso(r.modified_at), iso(r.e_updated)].filter(Boolean).sort().pop() ?? iso(r.published_at);
    return { source: "post", ref: r.ref, kind: "article" as const, title: r.title, category: r.cats ?? "Uncategorised", external: Boolean(r.is_external), owner: r.owner, owner_id: r.owner_id,
      workflow, updated_at: updated ?? null, thumb: r.thumb, href: r.status === "publish" && !r.path.startsWith("/?") ? r.path : null,
      scheduled_for: iso(r.scheduled_for) ?? (r.status === "future" ? iso(r.published_at) : null), timezone: r.timezone, published_at: iso(r.published_at), editable: Number(r.ref) >= NEW_POST_MIN, member_author: r.member_author };
  });
}

type FeedItem = { key: string; title: string; link: string; img: string | null; src: string; t: number | null; extra?: Record<string, unknown> };

export async function feedData() {
  const rows = (await sql`select key, data, updated_at from feed_cache where key in ('diaspora-feed', 'fashion', 'music')`) as { key: string; data: Record<string, unknown>; updated_at: string }[];
  const get = (k: string) => rows.find((r) => r.key === k);
  const news: FeedItem[] = [];
  for (const [fk, list] of [["diaspora-feed", (get("diaspora-feed")?.data.items ?? []) as Record<string, unknown>[]], ["fashion", (get("fashion")?.data.articles ?? []) as Record<string, unknown>[]]] as const) {
    for (const i of list) if (i.link) news.push({ key: `${fk}|${i.link}`, title: String(i.title ?? ""), link: String(i.link), img: (i.img as string) ?? null, src: String(i.src ?? fk), t: Number(i.t) || null });
  }
  const music = ((get("music")?.data.artists ?? []) as Record<string, unknown>[]).map((a) => ({
    key: `music|${a.slug}`, title: String(a.name ?? ""), link: `/music/#${a.slug}`, img: (a.img as string) ?? null, src: String(a.genre ?? "music"), t: null, extra: { links: a.links, featured: a.feat },
  })) as FeedItem[];
  const videos = ((get("music")?.data.videos ?? []) as Record<string, unknown>[]).map((v) => ({
    key: `music|yt:${v.id}`, title: String(v.title ?? ""), link: `https://www.youtube.com/watch?v=${v.id}`, img: `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`, src: String(v.artist ?? "YouTube"), t: Number(v.t) || null, extra: { pinned: v.pin },
  })) as FeedItem[];
  const refreshed = { news: iso(get("diaspora-feed")?.updated_at), fashion: iso(get("fashion")?.updated_at), music: iso(get("music")?.updated_at) };
  return { news, music, videos, refreshed };
}

export async function feedRows(): Promise<{ rows: Row[]; refreshed: Record<string, string | null> }> {
  const [{ news, music, videos, refreshed }, overlays, overrides] = await Promise.all([
    feedData(),
    sql`select e.source, e.ref, e.workflow, e.owner_id, u.name owner, e.scheduled_for, e.timezone, e.updated_at from editorial_items e left join "user" u on u.id = e.owner_id where e.source like 'feed:%'` as unknown as Promise<Overlay[]>,
    sql`select feed_key, item_key, hidden, title from feed_overrides` as unknown as Promise<{ feed_key: string; item_key: string; hidden: boolean; title: string | null }[]>,
  ]);
  const toRow = (kind: Kind, refreshedAt: string | null) => (i: FeedItem): Row => {
    const [fk, ik] = [i.key.split("|")[0]!, i.key.slice(i.key.indexOf("|") + 1)];
    const o = overlays.find((x) => x.source === `feed:${fk}` && x.ref === ik);
    const ov = overrides.find((x) => x.feed_key === fk && x.item_key === ik);
    const workflow: Workflow = ov?.hidden ? "archived" : o?.workflow ?? "published";
    return { source: `feed:${fk}`, ref: ik, kind, title: ov?.title || i.title, category: i.src, external: kind !== "music", owner: o?.owner ?? "Feed", owner_id: o?.owner_id ?? null, workflow,
      updated_at: iso(o?.updated_at) ?? (i.t ? new Date(i.t * 1000).toISOString() : refreshedAt), thumb: i.img, href: i.link, scheduled_for: null, timezone: "UTC", published_at: i.t ? new Date(i.t * 1000).toISOString() : null, editable: false };
  };
  return {
    rows: [...news.map(toRow("news", refreshed.news)), ...music.map(toRow("music", refreshed.music)), ...videos.map(toRow("video", refreshed.music))],
    refreshed,
  };
}

/**
 * Publishes scheduled new-site articles whose time has come. Called by the cron route and, as a catch-up,
 * when Content & Media loads. WordPress articles keep following WordPress's own schedule until the domain moves.
 */
export async function publishDue() {
  const due = (await sql`update posts p set status = 'publish', published_at = e.scheduled_for, modified_at = now(),
      path = case when p.path like '/?%' or p.path = '' then '/' || p.slug || '/' else p.path end
    from editorial_items e where e.source = 'post' and e.ref = p.wp_id::text and e.workflow = 'scheduled' and e.scheduled_for <= now()
      and p.wp_id >= ${NEW_POST_MIN} and p.status <> 'publish'
    returning p.wp_id`) as { wp_id: number }[];
  if (due.length) {
    await sql`update editorial_items set workflow = 'published', updated_at = now(), version = version + 1 where source = 'post' and ref = any(${due.map((d) => String(d.wp_id))})`;
    for (const d of due) await sql`insert into admin_audit (actor_label, action, object_type, object_id, reason) values ('scheduler', 'content.published', 'content', ${`post:${d.wp_id}`}, 'Scheduled time reached')`;
    revalidatePath("/blog/");
    revalidatePath("/");
  }
  return due.length;
}

export const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "untitled";

export function readingTime(html: string) {
  const words = html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 230));
}
