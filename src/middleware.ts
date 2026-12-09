import { NextResponse, type NextRequest } from "next/server";
import { neon } from "@neondatabase/serverless";
import { APP_PAGE_IDS } from "@/lib/custom-page-ids";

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
    select path, 'event', wp_id::text from public_events
    union all
    select path, 'page', wp_id::text from pages where status = 'publish' and wp_id::text = any(${APP_PAGE_IDS})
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

// An organiser's event published since the map was cached (the Sell Tickets dashboard) isn't in it yet either.
async function freshEvent(path: string): Promise<Target | undefined> {
  if (!/^\/events\/[a-z0-9-]+\/$/.test(path)) return undefined;
  const sql = neon(process.env.DATABASE_URL!);
  const r = (await sql`select wp_id::text id from public_events where path = ${path}`) as { id: string }[];
  return r[0] ? { kind: "event", id: r[0].id } : undefined;
}

// Public maintenance mode (Settings → General). Cached per instance for 30 seconds; the portal, sign-in and staff
// invitations stay reachable so administrators keep access. Fails open if the database is unreachable.
let maint: { at: number; on: boolean } | null = null;
const MAINT_EXEMPT = /^\/(manage|sign-in|lost-password|reset-password|confirm-email|staff-invite|maintenance)\//;
async function maintenanceOn() {
  if (maint && Date.now() - maint.at < 30_000) return maint.on;
  try {
    const sql = neon(process.env.DATABASE_URL!);
    const r = (await sql`select (value ->> 'on')::boolean on from admin_settings where key = 'maintenance'`) as { on: boolean | null }[];
    maint = { at: Date.now(), on: r[0]?.on === true };
  } catch { maint = { at: Date.now(), on: false }; }
  return maint.on;
}

// Invite links (?ref={profile slug}) are remembered for 30 days so the sign-up can credit the inviter.
function withRef(req: NextRequest, res: NextResponse) {
  const ref = req.nextUrl.searchParams.get("ref");
  if (ref && /^[a-z0-9-]{1,60}$/.test(ref) && !req.cookies.get("tc_ref")) res.cookies.set("tc_ref", ref, { path: "/", maxAge: 60 * 60 * 24 * 30, httpOnly: true, sameSite: "lax", secure: true });
  return res;
}

export async function middleware(req: NextRequest) {
  return withRef(req, await route(req));
}

async function route(req: NextRequest) {
  const path = req.nextUrl.pathname.endsWith("/") ? req.nextUrl.pathname : req.nextUrl.pathname + "/";
  if (!MAINT_EXEMPT.test(path) && (await maintenanceOn())) {
    const url = req.nextUrl.clone();
    url.pathname = "/maintenance/";
    return NextResponse.rewrite(url, { status: 503, headers: { "retry-after": "600", "cache-control": "no-store" } });
  }
  try {
    const hit = (await portedMap()).get(path) ?? (await freshTopic(path)) ?? (await freshEvent(path));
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
