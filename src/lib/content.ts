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
