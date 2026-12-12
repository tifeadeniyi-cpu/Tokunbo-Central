import "server-only";
import { sql } from "@/lib/db";

/* Until the domain moves, WordPress keeps getting new content (daily tasks add listings, events, folktales and posts).
   This copies what changed from WordPress's public REST API into staging.wp_raw in the same shape the first copy used,
   then tc_wp_transform (db/403) upserts it into the site's tables.
   Public REST has no "raw" fields or drafts, so it merges: rendered HTML is refreshed, the raw source we have is kept,
   and an empty meta never wipes the meta we already have. */

type Job = { kind: string; path: string; modified?: boolean; pages?: number };
const JOBS: Job[] = [
  { kind: "post", path: "wp/v2/posts", modified: true },
  { kind: "page", path: "wp/v2/pages", modified: true },
  { kind: "media", path: "wp/v2/media", modified: true },
  { kind: "category", path: "wp/v2/categories", pages: 3 },
  { kind: "tag", path: "wp/v2/tags", pages: 5 },
];

async function getJson(url: string) {
  const r = await fetch(url, { signal: AbortSignal.timeout(25000), cache: "no-store", headers: { Accept: "application/json" } });
  if (!r.ok) return { items: null as unknown[] | null, totalPages: 0, status: r.status };
  const items = (await r.json()) as unknown;
  return { items: Array.isArray(items) ? items : (items as { events?: unknown[]; venues?: unknown[] }).events ?? (items as { venues?: unknown[] }).venues ?? [], totalPages: Number(r.headers.get("x-wp-totalpages") ?? (items as { total_pages?: number }).total_pages ?? 1), status: r.status };
}

const decodeTitle = (h: string) => h.replace(/<[^>]*>/g, "").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");

async function save(kind: string, items: unknown[]) {
  let n = 0;
  for (const it of items) {
    const d = it as Record<string, unknown> & { id?: number };
    if (!d || typeof d.id !== "number") continue;
    const meta = d.meta && typeof d.meta === "object" && !Array.isArray(d.meta) && Object.keys(d.meta).length ? d.meta : null;
    const body = { ...d } as Record<string, unknown>;
    delete body._links;
    if (!meta) delete body.meta;
    // Public REST has rendered HTML but no "raw" source: keep the raw we already have (else use the rendered HTML).
    const fix = (k: string, prev: string | null) => {
      const v = body[k] as { raw?: string; rendered?: string } | string | undefined;
      if (!v || typeof v !== "object" || typeof v.raw === "string") return;
      body[k] = { ...v, raw: prev ?? v.rendered ?? "" };
    };
    const [old] = (await sql`select data->'content'->>'raw' c, data->'excerpt'->>'raw' e from staging.wp_raw where kind = ${kind} and wp_id = ${d.id}`) as { c: string | null; e: string | null }[];
    fix("content", old?.c ?? null); fix("excerpt", old?.e ?? null);
    const tt = body.title as { raw?: string; rendered?: string } | undefined;
    if (tt && typeof tt === "object" && typeof tt.raw !== "string") body.title = { ...tt, raw: decodeTitle(tt.rendered ?? "") };
    await sql`insert into staging.wp_raw (kind, wp_id, data, fetched_at) values (${kind}, ${d.id}, ${JSON.stringify(body)}::jsonb, now())
      on conflict (kind, wp_id) do update set data = staging.wp_raw.data || excluded.data
        || case when ${meta === null} then jsonb_build_object('meta', coalesce(staging.wp_raw.data->'meta', '{}'::jsonb)) else '{}'::jsonb end,
        fetched_at = now()`;
    n++;
  }
  return n;
}

export async function wpSync(full = false) {
  const origin = process.env.WP_ORIGIN;
  if (!origin) return { error: "WP_ORIGIN not set" };
  const [st] = (await sql`select data->>'since' since from feed_cache where key = 'wp_sync'`) as { since: string | null }[];
  const since = full || !st?.since ? "2026-11-25T00:00:00" : st.since;
  const started = new Date(Date.now() - 10 * 60_000).toISOString().slice(0, 19);
  const runStart = new Date().toISOString();
  const out: Record<string, number | string> = { since };
  for (const j of JOBS) {
    let saved = 0;
    for (let p = 1; p <= (j.pages ?? 20); p++) {
      const q = j.modified ? `per_page=100&page=${p}&orderby=modified&order=desc&modified_after=${encodeURIComponent(since)}` : `per_page=100&page=${p}`;
      const r = await getJson(`${origin}/wp-json/${j.path}?${q}`);
      if (!r.items) { if (r.status !== 400) out[`${j.kind}_error`] = r.status; break; }
      saved += await save(j.kind, r.items);
      if (p >= r.totalPages || !r.items.length) break;
    }
    out[j.kind] = saved;
  }
  // Events Calendar: everything from 60 days ago on (its v1 API has no "modified after" filter), plus venues.
  const from = new Date(Date.now() - 60 * 86_400_000).toISOString().slice(0, 10);
  let ev = 0;
  for (let p = 1; p <= 20; p++) {
    const r = await getJson(`${origin}/wp-json/tribe/events/v1/events?per_page=50&page=${p}&start_date=${from}&end_date=2030-12-31&status=publish`);
    if (!r.items) break;
    ev += await save("tribe_event", r.items);
    const venues = r.items.map((e) => (e as { venue?: { id?: number } }).venue).filter((v) => v && typeof v.id === "number");
    if (venues.length) await save("tribe_venue_v1", venues as unknown[]);
    if (p >= r.totalPages || !r.items.length) break;
  }
  out.tribe_event = ev;
  // Apply only what this run fetched (db/403 tc_wp_transform = db/010 + db/020 limited by fetched_at).
  try { await sql`select tc_wp_transform(${runStart}::timestamptz)`; out.transformed = "yes"; } catch (e) { out.transformed = String((e as Error).message).slice(0, 200); }
  await sql`insert into feed_cache (key, data, updated_at) values ('wp_sync', ${JSON.stringify({ since: started, last: out })}::jsonb, now())
    on conflict (key) do update set data = excluded.data, updated_at = now()`;
  return out;
}

/** Events that ended more than 2 days ago are archived (what the daily events task did in WordPress by trashing them).
 *  Archived events leave every public list but keep their page record for staff. Returns how many were archived. */
export async function archivePastEvents() {
  const r = (await sql`
    insert into event_admin (event_wp_id, publication)
    select e.wp_id, 'archived' from events e
    where coalesce(e.ends_at, e.starts_at + interval '6 hours') < now() - interval '2 days'
      and coalesce((select a.publication from event_admin a where a.event_wp_id = e.wp_id), case e.status when 'publish' then 'published' else 'in_review' end) = 'published'
    on conflict (event_wp_id) do update set publication = 'archived'
    returning event_wp_id`) as unknown[];
  return r.length;
}
