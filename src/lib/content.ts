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
    from public_listings l left join media m on m.wp_id = l.featured_media_wp
    where l.wp_id = ${id}`) as Listing[];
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

/** Parses "lat,lon" (the live site's ?near= format). Coordinates are rounded to 2 decimals, about 1 km. */
export function parseNear(v: string | undefined) {
  const m = /^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec((v ?? "").trim());
  if (!m) return null;
  const lat = Math.round(Number(m[1]) * 100) / 100, lon = Math.round(Number(m[2]) * 100) / 100;
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}

export async function searchListings(kind: DirectoryKind, f: { q: string; category: string; country: string; page: number; near?: { lat: number; lon: number } | null }) {
  const like = `%${f.q}%`;
  const cat = `%${f.category}%`;
  const offset = (Math.max(1, f.page) - 1) * PAGE_SIZE;
  const lat = f.near?.lat ?? null, lon = f.near?.lon ?? null;
  const rows = (await sql`
    select l.wp_id::text, l.directory::text, l.path, l.name, l.category, l.city, l.state, l.country, l.blurb,
      coalesce(m.source_url, (select mm.source_url from media mm where mm.attached_to = l.wp_id order by mm.wp_id limit 1)) as cover,
      case when ${lat}::float8 is null or l.lat is null then null else
        6371 * 2 * asin(sqrt(power(sin(radians(l.lat - ${lat}::float8) / 2), 2)
          + cos(radians(${lat}::float8)) * cos(radians(l.lat)) * power(sin(radians(l.lon - ${lon}::float8) / 2), 2))) end as dist_km,
      count(*) over()::int as total
    from public_listings l left join media m on m.wp_id = l.featured_media_wp
    where l.directory = ${kind}::directory_kind
      and (${f.q} = '' or l.name ilike ${like} or l.city ilike ${like} or l.category ilike ${like} or l.blurb ilike ${like})
      and (${f.category} = '' or l.category ilike ${cat})
      and (${f.country} = '' or l.country = ${f.country})
    order by dist_km asc nulls last, l.name
    limit ${PAGE_SIZE} offset ${offset}`) as { wp_id: string; directory: string; path: string; name: string; category: string; city: string; state: string; country: string; blurb: string; cover: string | null; dist_km: number | null; total: number }[];
  return { rows, total: rows[0]?.total ?? 0 };
}

/** Every mapped listing in a directory, for the hub map (name, city and coordinates only). */
export async function mapPoints(kind: DirectoryKind) {
  return (await sql`
    select name, city, lat, lon, path from public_listings
    where directory = ${kind}::directory_kind and lat is not null and lon is not null`) as { name: string; city: string; lat: number; lon: number; path: string }[];
}

export async function directoryFacets(kind: DirectoryKind) {
  const r = (await sql`
    select
      (select coalesce(json_agg(c order by c), '[]') from (select distinct trim(unnest(string_to_array(category, ','))) c
         from public_listings where directory = ${kind}::directory_kind) x where c <> '') as categories,
      (select coalesce(json_agg(country order by country), '[]') from (select distinct country from public_listings
         where directory = ${kind}::directory_kind and country <> '') y) as countries,
      (select count(*)::int from public_listings where directory = ${kind}::directory_kind) as total,
      (select count(distinct city)::int from public_listings where directory = ${kind}::directory_kind and city <> '') as cities`) as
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

export type EventRow = {
  wp_id: string; path: string; title: string; excerpt_html: string; starts_at: string; ends_at: string | null; all_day: boolean;
  timezone: string; cost: string; image_url: string; venue: string | null; city: string | null; country: string | null;
  lifecycle: string;
};

/** "Cancelled" or "Postponed" when staff marked the event so, else null. */
export const eventLifecycleLabel = (l: unknown) => (l === "cancelled" ? "Cancelled" : l === "postponed" ? "Postponed" : l === "rescheduled" ? "Rescheduled" : null);

export async function searchEvents(f: { q: string; city: string; category: string; page: number; size?: number }) {
  const size = f.size ?? 24;
  const like = `%${f.q}%`;
  const offset = (Math.max(1, f.page) - 1) * size;
  const rows = (await sql`
    select e.wp_id::text, e.path, e.title, e.excerpt_html, e.starts_at, e.ends_at, e.all_day, e.timezone, e.cost, e.image_url, e.lifecycle,
      v.name as venue, v.city, v.country, count(*) over()::int as total
    from public_events e left join venues v on v.wp_id = e.venue_wp_id
    where coalesce(e.ends_at, e.starts_at + interval '6 hours') >= now()
      and (${f.q} = '' or e.title ilike ${like} or v.name ilike ${like} or v.city ilike ${like})
      and (${f.city} = '' or v.city = ${f.city})
      and (${f.category} = '' or exists (select 1 from terms t where t.taxonomy = 'tribe_events_cat' and t.slug = ${f.category} and t.wp_id = any(e.category_wp_ids)))
    order by e.starts_at
    limit ${size} offset ${offset}`) as (EventRow & { total: number })[];
  return { rows, total: rows[0]?.total ?? 0, size };
}

export async function eventFacets() {
  const r = (await sql`
    select
      (select coalesce(json_agg(c order by c), '[]') from (select distinct v.city c from public_events e join venues v on v.wp_id = e.venue_wp_id
         where coalesce(e.ends_at, e.starts_at + interval '6 hours') >= now() and v.city <> '') x) as cities,
      (select coalesce(json_agg(json_build_object('name', t.name, 'slug', t.slug) order by t.name), '[]') from terms t
         where t.taxonomy = 'tribe_events_cat' and exists (select 1 from public_events e where t.wp_id = any(e.category_wp_ids))) as categories`) as
    { cities: string[]; categories: { name: string; slug: string }[] }[];
  return r[0]!;
}

export async function getEvent(id: string) {
  const r = (await sql`
    select e.wp_id::text, e.path, e.title, e.description_html, e.excerpt_html, e.starts_at, e.ends_at, e.start_local, e.end_local,
      e.all_day, e.timezone, e.cost, e.website, e.image_url, e.lifecycle, e.status_reason,
      v.name as venue, v.address, v.city, v.state, v.zip, v.country, v.lat, v.lon,
      (select t.name from terms t where t.taxonomy = 'tribe_events_cat' and t.wp_id = any(e.category_wp_ids) order by t.name limit 1) as category
    from public_events e left join venues v on v.wp_id = e.venue_wp_id
    where e.wp_id = ${id}`) as Record<string, string | number | boolean | null>[];
  return r[0] ?? null;
}

/** Formats an event time in the event's own time zone, the way the listing shows it. */
export function eventWhen(startsAt: string, endsAt: string | null, tz: string, allDay: boolean) {
  const zone = tz && /^[A-Za-z_]+\/[A-Za-z_\/]+$|^UTC$/.test(tz) ? tz : "UTC";
  const d = new Intl.DateTimeFormat("en-US", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: zone });
  const t = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: zone });
  const s = new Date(startsAt);
  const e = endsAt ? new Date(endsAt) : null;
  if (allDay) return e && d.format(e) !== d.format(s) ? `${d.format(s)} to ${d.format(e)}` : d.format(s);
  if (!e) return `${d.format(s)} · ${t.format(s)}`;
  return d.format(e) === d.format(s) ? `${d.format(s)} · ${t.format(s)} to ${t.format(e)}` : `${d.format(s)} · ${t.format(s)} to ${d.format(e)}, ${t.format(e)}`;
}

/**
 * The live site shows a listing's phone, email and exact address only to signed-in members
 * (snippet "TC: Business listing page redesign"). Until members sign in here, drop those details:
 * keep only the table rows below, and remove any tel:/mailto: links left in the text.
 */
const PUBLIC_ROWS = new Set(["services", "listing source", "website", "hours", "prayer times", "instagram", "facebook", "social", "profile", "areas served", "happy hour", "catering"]);
export function gateContacts(html: string) {
  let h = html.replace(/<tr>\s*<td>([^<]*)<\/td>[\s\S]*?<\/tr>/gi, (row, label: string) => (PUBLIC_ROWS.has(label.trim().toLowerCase()) ? row : ""));
  h = h.replace(/<a\b[^>]*href="(?:tel|mailto):[^"]*"[^>]*>[\s\S]*?<\/a>/gi, "");
  // "Get directions" links carry the street address in the query; the page keeps a map link by coordinates instead.
  h = h.replace(/<a\b[^>]*href="https?:\/\/(?:www\.)?google\.[^"]*\/maps[^"]*"[^>]*>[\s\S]*?<\/a>/gi, "");
  h = h.replace(/<p[^>]*>\s*<\/p>/gi, "");
  h = h.replace(/<table>\s*<tbody>\s*<\/tbody>\s*<\/table>/gi, "");
  return h;
}

/** The contact rows gateContacts() hides, as plain text, for signed-in members only. */
export function contactRows(raw: string) {
  const rows: { label: string; text: string; href?: string }[] = [];
  for (const m of raw.matchAll(/<tr>\s*<td>([^<]*)<\/td>\s*<td>([\s\S]*?)<\/td>\s*<\/tr>/gi)) {
    const label = m[1]!.trim();
    if (PUBLIC_ROWS.has(label.toLowerCase())) continue;
    const text = stripTags(m[2]!.replace(/<br\s*\/?>/gi, ", ")).replace(/\s+/g, " ").trim();
    if (!text) continue;
    const mail = /mailto:([^"?]+)/i.exec(m[2]!)?.[1];
    const phone = /phone/i.test(label) ? text.replace(/[^+\d]/g, "") : "";
    rows.push({ label, text, href: mail ? `mailto:${mail}` : phone.length >= 7 ? `tel:${phone}` : undefined });
  }
  return rows;
}
