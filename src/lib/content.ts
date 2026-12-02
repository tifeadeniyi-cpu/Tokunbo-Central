import "server-only";
import { sql } from "@/lib/db";

export type Post = {
  wp_id: string; slug: string; path: string; title: string; excerpt_html: string; content_html: string;
  published_at: string | null; modified_at: string | null; featured: string | null; featured_alt: string | null;
  categories: { name: string; slug: string }[];
};

export async function getPost(id: string): Promise<Post | null> {
  const rows = (await sql`
    select p.wp_id::text, p.slug, p.path, p.title, p.excerpt_html, p.content_html, p.published_at, p.modified_at,
      m.source_url as featured, m.alt as featured_alt,
      coalesce((select json_agg(json_build_object('name', t.name, 'slug', t.slug) order by t.name)
        from post_terms pt join terms t on t.taxonomy = pt.taxonomy and t.wp_id = pt.term_wp_id
        where pt.post_wp_id = p.wp_id and pt.taxonomy = 'category'), '[]') as categories
    from posts p left join media m on m.wp_id = p.featured_media_wp
    where p.wp_id = ${id} and p.status = 'publish'`) as Post[];
  return rows[0] ?? null;
}

export type Listing = {
  wp_id: string; directory: "business" | "church" | "mosque"; slug: string; path: string; name: string; category: string;
  country: string; state: string; city: string; lat: number | null; lon: number | null; phone: string; blurb: string;
  content_html: string; featured: string | null; featured_alt: string | null; tier: string; modified_at: string | null;
};

export async function getListing(id: string): Promise<Listing | null> {
  const rows = (await sql`
    select l.wp_id::text, l.directory::text, l.slug, l.path, l.name, l.category, l.country, l.state, l.city, l.lat, l.lon,
      l.phone, l.blurb, l.content_html, l.tier, l.modified_at,
      coalesce(m.source_url, (select mm.source_url from media mm where mm.attached_to = l.wp_id order by mm.wp_id limit 1)) as featured,
      m.alt as featured_alt
    from listings l left join media m on m.wp_id = l.featured_media_wp
    where l.wp_id = ${id} and l.status = 'publish'`) as Listing[];
  return rows[0] ?? null;
}

/** WordPress stores absolute links to the live domain. Make them relative so they stay on whichever host serves the page. */
export function relativize(html: string) {
  return html.replace(/https?:\/\/(?:www\.)?tokunbocentral\.com(?=\/)/g, "");
}

export function stripTags(html: string) {
  return html.replace(/<[^>]+>/g, "").replace(/&#8217;/g, "’").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").trim();
}

/**
 * Turns stored WordPress block markup (post_content) into safe display HTML:
 * drops block comments and shortcodes (reviews, forms, recommend buttons are rebuilt as components later)
 * and makes links relative. We never render WordPress's server-rendered HTML, because it was captured
 * from an admin session and contains form nonces and pre-filled admin details.
 */
export function blocksToHtml(raw: string) {
  let h = raw.replace(/<!--\s*\/?wp:[\s\S]*?-->/g, "");
  h = h.replace(/\[\/?[a-z_][\w-]*(?:\s[^\]]*)?\]/gi, "");
  h = h.replace(/<div class="wp-block-group tc-listing-actions[^"]*">\s*<\/div>/g, "");
  h = h.replace(/<(script|style|form|iframe)[\s\S]*?<\/\1>/gi, "");
  h = h.replace(/\son\w+="[^"]*"/gi, "");
  return relativize(h).replace(/\n{3,}/g, "\n\n").trim();
}



/** Media URLs are stored absolute; serve them from whichever host renders the page. */
export function coverPath(url: string | null) {
  return url ? url.replace(/^https?:\/\/(?:www\.)?tokunbocentral\.com/, "") : null;
}

/** The lead paragraphs of a WordPress page (everything before its first custom HTML or shortcode block), as safe HTML. */
export function leadParagraphs(raw: string) {
  const cut = raw.search(/<!--\s*wp:(html|shortcode)/);
  return blocksToHtml(cut >= 0 ? raw.slice(0, cut) : raw);
}

export type DirectoryKind = "business" | "church" | "mosque";
export const PAGE_SIZE = 24;

export async function searchListings(kind: DirectoryKind, f: { q: string; category: string; country: string; page: number }) {
  const like = `%${f.q}%`;
  const cat = `%${f.category}%`;
  const offset = (Math.max(1, f.page) - 1) * PAGE_SIZE;
  const rows = (await sql`
    select l.path, l.name, l.category, l.city, l.state, l.country, l.blurb,
      coalesce(m.source_url, (select mm.source_url from media mm where mm.attached_to = l.wp_id order by mm.wp_id limit 1)) as cover,
      count(*) over()::int as total
    from listings l left join media m on m.wp_id = l.featured_media_wp
    where l.directory = ${kind}::directory_kind and l.status = 'publish'
      and (${f.q} = '' or l.name ilike ${like} or l.city ilike ${like} or l.category ilike ${like} or l.blurb ilike ${like})
      and (${f.category} = '' or l.category ilike ${cat})
      and (${f.country} = '' or l.country = ${f.country})
    order by l.name
    limit ${PAGE_SIZE} offset ${offset}`) as { path: string; name: string; category: string; city: string; state: string; country: string; blurb: string; cover: string | null; total: number }[];
  return { rows, total: rows[0]?.total ?? 0 };
}

export async function directoryFacets(kind: DirectoryKind) {
  const r = (await sql`
    select
      (select coalesce(json_agg(c order by c), '[]') from (select distinct trim(unnest(string_to_array(category, ','))) c
         from listings where directory = ${kind}::directory_kind and status = 'publish') x where c <> '') as categories,
      (select coalesce(json_agg(country order by country), '[]') from (select distinct country from listings
         where directory = ${kind}::directory_kind and status = 'publish' and country <> '') y) as countries,
      (select count(*)::int from listings where directory = ${kind}::directory_kind and status = 'publish') as total,
      (select count(distinct city)::int from listings where directory = ${kind}::directory_kind and status = 'publish' and city <> '') as cities`) as
    { categories: string[]; countries: string[]; total: number; cities: number }[];
  return r[0]!;
}

export async function listPosts(f: { category?: string; page: number; pageSize?: number }) {
  const size = f.pageSize ?? 12;
  const offset = (Math.max(1, f.page) - 1) * size;
  const cat = f.category ?? "";
  const rows = (await sql`
    select p.path, p.title, p.excerpt_html, p.published_at, m.source_url as cover,
      (select t.name from post_terms pt join terms t on t.taxonomy = pt.taxonomy and t.wp_id = pt.term_wp_id
        where pt.post_wp_id = p.wp_id and pt.taxonomy = 'category' and t.slug <> 'uncategorized' order by t.name limit 1) as category,
      count(*) over()::int as total
    from posts p left join media m on m.wp_id = p.featured_media_wp
    where p.status = 'publish'
      and (${cat} = '' or exists (select 1 from post_terms pt join terms t on t.taxonomy = pt.taxonomy and t.wp_id = pt.term_wp_id
        where pt.post_wp_id = p.wp_id and pt.taxonomy = 'category' and t.slug = ${cat}))
    order by p.published_at desc nulls last
    limit ${size} offset ${offset}`) as { path: string; title: string; excerpt_html: string; published_at: string | null; cover: string | null; category: string | null; total: number }[];
  return { rows, total: rows[0]?.total ?? 0, size };
}

export async function postCategories() {
  return (await sql`
    select t.name, t.slug, count(*)::int n from terms t
    join post_terms pt on pt.taxonomy = t.taxonomy and pt.term_wp_id = t.wp_id
    join posts p on p.wp_id = pt.post_wp_id and p.status = 'publish'
    where t.taxonomy = 'category' and t.slug <> 'uncategorized'
    group by t.name, t.slug order by n desc`) as { name: string; slug: string; n: number }[];
}
