import "server-only";
import { sql } from "@/lib/db";
import { coverPath } from "@/lib/content";

// Story lists for the Media page (/stories/), ported from tcmd_posts: published stories that have a photo.

export type MPost = { id: string; path: string; title: string; excerpt: string; date: string; mins: number; cover: string; cat: string };
const decode = (s: string) => s.replace(/&#8217;|&#039;|&#39;/g, "’").replace(/&#8216;/g, "‘").replace(/&#822[01];/g, '"').replace(/&amp;/g, "&").replace(/&#8211;/g, "–").replace(/&#8212;/g, "—").replace(/&hellip;|&#8230;/g, "…").replace(/&nbsp;/g, " ");

export async function mediaPosts(o: { cats?: string[]; notCats?: string[]; exclude?: string[]; limit: number }) {
  const cats = o.cats ?? [], notCats = o.notCats ?? [], exclude = o.exclude ?? [];
  const rows = (await sql`
    select p.wp_id::text id, p.path, p.title, p.excerpt_html, p.published_at, m.source_url cover,
      greatest(1, ceil(coalesce(array_length(regexp_split_to_array(trim(regexp_replace(p.content_raw, '<[^>]+>', ' ', 'g')), '\\s+'), 1), 0) / 220.0))::int mins,
      (select t.name from post_terms pt join terms t on t.taxonomy = pt.taxonomy and t.wp_id = pt.term_wp_id
        where pt.post_wp_id = p.wp_id and pt.taxonomy = 'category' order by t.name limit 1) cat
    from posts p join media m on m.wp_id = p.featured_media_wp
    where p.status = 'publish' and not (p.wp_id::text = any(${exclude}::text[]))
      and (cardinality(${cats}::text[]) = 0 or exists (select 1 from post_terms pt join terms t on t.taxonomy = pt.taxonomy and t.wp_id = pt.term_wp_id
        where pt.post_wp_id = p.wp_id and pt.taxonomy = 'category' and t.slug = any(${cats}::text[])))
      and not exists (select 1 from post_terms pt join terms t on t.taxonomy = pt.taxonomy and t.wp_id = pt.term_wp_id
        where pt.post_wp_id = p.wp_id and pt.taxonomy = 'category' and t.slug = any(${notCats}::text[]))
    order by p.published_at desc nulls last limit ${o.limit}`) as
    { id: string; path: string; title: string; excerpt_html: string; published_at: string | null; cover: string; mins: number; cat: string | null }[];
  return rows.map((r): MPost => ({
    id: r.id, path: r.path, title: decode(r.title), excerpt: decode(r.excerpt_html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim(), mins: r.mins,
    date: r.published_at ? new Date(r.published_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Chicago" }) : "",
    cover: coverPath(r.cover)!, cat: r.cat ? decode(r.cat) : "Story",
  }));
}
