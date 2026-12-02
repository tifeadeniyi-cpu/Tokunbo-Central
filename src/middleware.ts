import { NextResponse, type NextRequest } from "next/server";
import { neon } from "@neondatabase/serverless";

// Sends paths that have been rebuilt on this app to their new pages. Everything else falls through to
// WordPress (see the fallback rewrite in next.config.ts). The map is cached per instance for 5 minutes.

type Target = { kind: "post" | "listing" | "event" | "redirect"; id: string };
let cache: { at: number; map: Map<string, Target> } | null = null;

async function portedMap() {
  if (cache && Date.now() - cache.at < 5 * 60_000) return cache.map;
  const sql = neon(process.env.DATABASE_URL!);
  const rows = (await sql`
    select path, 'post' as kind, wp_id::text as id from posts where status = 'publish'
    union all
    select path, 'listing', wp_id::text from listings where status = 'publish'
    union all
    select path, 'event', wp_id::text from events where status = 'publish'
    union all
    select from_path, 'redirect', to_path from redirects`) as { path: string; kind: Target["kind"]; id: string }[];
  const map = new Map(rows.map((r) => [r.path, { kind: r.kind, id: r.id }]));
  cache = { at: Date.now(), map };
  return map;
}

export async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname.endsWith("/") ? req.nextUrl.pathname : req.nextUrl.pathname + "/";
  try {
    const hit = (await portedMap()).get(path);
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
