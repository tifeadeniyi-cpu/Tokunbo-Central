import type { MetadataRoute } from "next";
import { sql } from "@/lib/db";

export const revalidate = 3600;
const SITE = "https://tokunbocentral.com";

// Every published address, rebuilt or still served by WordPress, so search engines see one complete map.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const rows = (await sql`
    select path, modified_at from pages where status = 'publish' and path not like '/?%'
    union all select path, modified_at from posts where status = 'publish'
    union all select path, modified_at from public_listings
    union all select path, modified_at from public_events where coalesce(ends_at, starts_at) >= now() - interval '1 day'
    union all select '/category/' || t.slug || '/', null from terms t
      where t.taxonomy = 'category' and exists (select 1 from post_terms pt where pt.taxonomy = 'category' and pt.term_wp_id = t.wp_id)
    union all select '/community/' || slug || '/', null from public_forums where not is_cat
    union all select '/community/' || f.slug || '/' || t.slug || '/', t.last_post_at
      from forum_topics t join public_forums f on f.id = t.forum_id where t.status = 'publish' and not t.private
    union all select '/job/' || coalesce(nullif(slug, ''), id::text) || '/', activated_at from public_jobs
    union all select '/gig/' || slug || '/', updated_at from gigs where publication = 'published'
    union all select p, null from unnest(array['/blog/', '/events/', '/folktales/', '/community/', '/community/recent/']) p`) as { path: string; modified_at: string | null }[];
  const seen = new Set<string>();
  return rows
    .filter((r) => r.path && !seen.has(r.path) && seen.add(r.path))
    .map((r) => ({ url: SITE + r.path, lastModified: r.modified_at ? new Date(r.modified_at) : undefined }));
}
