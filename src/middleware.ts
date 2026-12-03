import { NextResponse, type NextRequest } from "next/server";
import { neon } from "@neondatabase/serverless";
import { CUSTOM_PAGE_IDS } from "@/lib/custom-page-ids";

// Sends paths that have been rebuilt on this app to their new pages. Everything else falls through to
// WordPress (see the fallback rewrite in next.config.ts). The map is cached per instance for 5 minutes.

type Target = { kind: "post" | "listing" | "event" | "forum" | "topic" | "page" | "redirect"; id: string };
let cache: { at: number; map: Map<string, Target> } | null = null;

async function portedMap() {
  if (cache && Date.now() - cache.at < 5 * 60_000) return cache.map;
  const sql = neon(process.env.DATABASE_URL!);
  const rows = (await sql`
    select path, 'post' as kind, wp_id::text as id from posts where status = 'publish'
    union all
    select path, 'listing', wp_id::text from public_listings
    union all
    select path, 'event', wp_id::text from events where status = 'publish'
    union all
    select path, 'page', wp_id::text from pages where status = 'publish' and wp_id::text = any(${CUSTOM_PAGE_IDS})
    union all
    select '/community/' || slug || '/', 'forum', id::text from public_forums where not is_cat
    union all
    select '/community/' || f.slug || '/' || t.slug || '/', 'topic', t.id::text
      from forum_topics t join public_forums f on f.id = t.forum_id where t.status = 'publish' and not t.private
    union all
    select from_path, 'redirect', to_path from redirects`) as { path: string; kind: Target["kind"]; id: string }[];
  const map = new Map(rows.map((r) => [r.path, { kind: r.kind, id: r.id }]));
  cache = { at: Date.now(), map };
  return map;
}

// A conversation started since the map was cached isn't in it yet, so look it up directly.
async function freshTopic(path: string): Promise<Target | undefined> {
  const m = /^\/community\/([a-z0-9-]+)\/([a-z0-9-]+)\/$/.exec(path);
  if (!m) return undefined;
  const sql = neon(process.env.DATABASE_URL!);
  const r = (await sql`select t.id::text id from forum_topics t join public_forums f on f.id = t.forum_id
    where f.slug = ${m[1]} and t.slug = ${m[2]} and t.status = 'publish' and not t.private`) as { id: string }[];
  return r[0] ? { kind: "topic", id: r[0].id } : undefined;
}

export async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname.endsWith("/") ? req.nextUrl.pathname : req.nextUrl.pathname + "/";
  try {
    const hit = (await portedMap()).get(path) ?? (await freshTopic(path));
    if (hit?.kind === "redirect") {
      const url = req.nextUrl.clone();
      url.pathname = hit.id;
      return NextResponse.redirect(url, 301);
    }
    if (hit) {
      const url = req.nextUrl.clone();
      url.pathname = `/ported/${hit.kind}/${hit.id}`;
      return NextResponse.rewrite(url);
    }
  } catch {
    // If the database is unreachable, WordPress keeps serving the page.
  }
  return NextResponse.next();
}

export const config = {
  // Skip Next internals, API routes, ported pages and WordPress assets.
  matcher: ["/((?!_next/|api/|ported/|preview|sitemap|robots|wp-content/|wp-includes/|wp-json/|wp-admin/|favicon).*)"],
};
