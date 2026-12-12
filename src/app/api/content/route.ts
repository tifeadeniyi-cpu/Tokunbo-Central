import { put } from "@vercel/blob";
import { sql } from "@/lib/db";
import { me, body } from "@/lib/members/core";
import { slugify } from "@/lib/forum";
import { refreshFeed } from "@/lib/feeds/cache";
import { buildFashion, DEFAULT_BOARDS } from "@/lib/feeds/fashion";
import { buildMusic } from "@/lib/feeds/music";
import { buildMarkets, buildDiasporaFeed } from "@/lib/feeds/simple";
import { buildMovies, buildYoutube } from "@/lib/feeds/media";
import { NEW_POST_MIN } from "@/lib/admin/content";
import { archivePastEvents } from "@/lib/wp-sync";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/* Content API for the daily tasks (directory, events, folktale, music, fashion, movies) once WordPress is retired.
   Called from a browser tab signed in to the new site as an admin or editor (same cookie as /manage), so no keys are
   needed: fetch("/api/content/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op, ... }) }).
   GET ?op=status shows feed ages, the WordPress sync and the media copy. Every write lands in the admin portal as usual. */

const out = (d: unknown, status = 200) => Response.json(d, { status, headers: { "Cache-Control": "no-store" } });
const s = (v: unknown, n = 300) => String(v ?? "").trim().slice(0, n);
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const DIR_PATH: Record<string, string> = { business: "/directory/", church: "/directory/churches/", mosque: "/directory/mosques/" };

/** Copies a remote image (a free photo the task found) into Blob storage; returns its URL or "" on failure. */
async function keepImage(url: string, folder: string) {
  if (!/^https:\/\/[^\s]+$/i.test(url) || !process.env.BLOB_READ_WRITE_TOKEN) return "";
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
    const type = r.headers.get("content-type") ?? "";
    if (!r.ok || !/^image\/(jpeg|png|webp|gif|avif)/.test(type)) return "";
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 12 * 1024 * 1024) return "";
    const d = new Date();
    const ext = type.split("/")[1]!.replace("jpeg", "jpg");
    const b = await put(`uploads/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${folder}.${ext}`, buf, { access: "public", addRandomSuffix: true, contentType: type });
    return b.url;
  } catch { return ""; }
}

/** A media row for a Blob image so listings and posts show it like any WordPress featured image. */
async function mediaRow(url: string, alt: string, attached: number | null) {
  if (!url) return null;
  const [r] = (await sql`insert into media (wp_id, path, source_url, mime_type, alt, title, sizes, attached_to, uploaded_at, meta)
    select greatest(coalesce(max(wp_id), 0) + 1, 10000000), ${url}, ${url}, 'image/jpeg', ${alt.slice(0, 200)}, ${alt.slice(0, 200)}, '{}'::jsonb, ${attached}, now(), '{}'::jsonb
    from media where wp_id >= 10000000 returning wp_id`) as { wp_id: number }[];
  return r?.wp_id ?? null;
}

async function status() {
  const feeds = (await sql`select key, updated_at from feed_cache where key in ('fx','markets','diaspora-feed','fashion','music','mv','yt','wp_sync') order by key`) as { key: string; updated_at: string }[];
  let media: Record<string, number> | undefined;
  try { [media] = (await sql`select count(*) filter (where state = 'done')::int done, count(*) filter (where state <> 'done' and tries < 5)::int queued, count(*) filter (where state = 'failed' and tries >= 5)::int failed from media_files`) as Record<string, number>[]; } catch { /* table not created yet */ }
  const [sync] = (await sql`select data from feed_cache where key = 'wp_sync'`) as { data: unknown }[];
  return { feeds, media: media ?? {}, wp_sync: sync?.data ?? null };
}

export async function GET(req: Request) {
  const m = await me(req);
  if (!m?.staff) return out({ ok: false, msg: "Sign in as an admin or editor." }, 401);
  const op = new URL(req.url).searchParams.get("op") ?? "status";
  if (op === "status") return out({ ok: true, ...(await status()) });
  if (op === "music.artists") return out({ ok: true, artists: (await sql`select name, sort, data from music_artists order by sort, name`) as unknown[] });
  if (op === "fashion.boards") {
    const [c] = (await sql`select value from admin_settings where key = 'fashion_boards'`) as { value: unknown }[];
    return out({ ok: true, boards: c?.value ?? DEFAULT_BOARDS, custom: !!c });
  }
  if (op === "events.recent") return out({ ok: true, events: (await sql`select wp_id, title, path, starts_at, status from events where starts_at > now() - interval '7 days' order by starts_at limit 300`) as unknown[] });
  if (op === "listings.find") {
    const q = `%${s(new URL(req.url).searchParams.get("q"), 80)}%`;
    return out({ ok: true, listings: (await sql`select wp_id, name, directory, city, state, path, status from listings where name ilike ${q} order by name limit 30`) as unknown[] });
  }
  return out({ ok: false, msg: "Unknown op." }, 400);
}

export async function POST(req: Request) {
  const m = await me(req);
  if (!m?.staff) return out({ ok: false, msg: "Sign in as an admin or editor." }, 401);
  const b = await body(req);
  const op = s(b.op, 40);

  if (op === "feed.refresh") {
    const key = s(b.key, 20);
    if (key === "movies") { const d = await buildMovies().catch(() => null); if (d) await sql`insert into feed_cache (key, data, updated_at) values ('mv', ${JSON.stringify(d)}::jsonb, now()) on conflict (key) do update set data = excluded.data, updated_at = now()`; return out({ ok: !!d }); }
    if (key === "youtube") return out({ ok: !!(await buildYoutube().catch(() => null)) });
    const builds: Record<string, () => Promise<object | null>> = { fashion: buildFashion, music: buildMusic, markets: buildMarkets, "diaspora-feed": buildDiasporaFeed };
    if (!builds[key]) return out({ ok: false, msg: "Unknown feed." }, 400);
    return out({ ok: true, result: await refreshFeed(key, 0, builds[key]!) });
  }

  if (op === "music.artist.save") {
    const a = (b.artist ?? {}) as Record<string, unknown>;
    const n = s(a.n, 120);
    if (n.length < 2) return out({ ok: false, msg: "artist.n (name) is required." }, 400);
    await sql`insert into music_artists (name, sort, data) values (${n}, (select coalesce(max(sort), 0) + 1 from music_artists), ${JSON.stringify({ ...a, n })}::jsonb)
      on conflict (name) do update set data = music_artists.data || excluded.data`;
    return out({ ok: true });
  }

  if (op === "fashion.boards.set") {
    const list = Array.isArray(b.boards) ? (b.boards as unknown[]) : [];
    const clean = list.map((x) => (Array.isArray(x) ? [s(x[0], 120), s(x[1], 20), s(x[2], 10)] : null))
      .filter((x): x is string[] => !!x && /^[\w.-]+\/[\w.-]+$/.test(x[0]!) && ["owambe", "asoebi", "ankara", "agbada", "senator", "kids"].includes(x[1]!) && ["women", "men", "kids"].includes(x[2]!));
    if (clean.length < 6) return out({ ok: false, msg: "Send at least 6 valid boards as [\"user/board\", category, who]." }, 400);
    await sql`insert into admin_settings (key, value, updated_by) values ('fashion_boards', ${JSON.stringify(clean)}::jsonb, ${m.id}) on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`;
    return out({ ok: true, boards: clean.length });
  }

  if (op === "listing.create") {
    const dir = s(b.directory, 10) || "business";
    const name = s(b.name, 160);
    if (!DIR_PATH[dir] || name.length < 2) return out({ ok: false, msg: "directory (business|church|mosque) and name are required." }, 400);
    const city = s(b.city, 80), state = s(b.state, 80);
    const [dup] = (await sql`select wp_id, path from listings where lower(name) = lower(${name}) and lower(city) = lower(${city}) limit 1`) as { wp_id: number; path: string }[];
    if (dup) return out({ ok: false, duplicate: dup, msg: "A listing with this name already exists in this city." }, 409);
    const [seq] = (await sql`select nextval('new_listing_wp_id')::bigint id`) as { id: number }[];
    const wp = seq!.id;
    let slug = slugify(name);
    if (((await sql`select 1 from listings where path = ${`${DIR_PATH[dir]}${slug}/`}`) as unknown[]).length) slug = `${slug}-${String(wp).slice(-4)}`;
    const details = { website: s(b.website, 300), email: s(b.email, 160), address: s(b.address, 300), online: b.online ? "yes" : "" };
    const html = s(b.content_html, 20000) || [details.address && `<p><strong>Address:</strong> ${esc(details.address)}</p>`, s(b.phone) && `<p><strong>Phone:</strong> ${esc(s(b.phone))}</p>`,
      details.website && `<p><a href="${esc(details.website)}" rel="noopener">Website</a></p>`].filter(Boolean).join("\n");
    const lat = Number.isFinite(Number(b.lat)) && b.lat !== "" && b.lat != null ? Number(b.lat) : null, lon = Number.isFinite(Number(b.lon)) && b.lon !== "" && b.lon != null ? Number(b.lon) : null;
    const publish = b.publish === true;
    const img = b.image_url ? await keepImage(s(b.image_url, 1000), slug) : "";
    await sql`insert into listings (wp_id, directory, slug, path, status, name, category, country, state, city, lat, lon, phone, blurb, keywords, content_html, content_raw, published_at, modified_at, meta)
      values (${wp}, ${dir}::directory_kind, ${slug}, ${`${DIR_PATH[dir]}${slug}/`}, ${publish ? "publish" : "draft"}, ${name}, ${s(b.category, 80)}, ${s(b.country, 60) || "US"}, ${state}, ${city}, ${lat}, ${lon},
        ${s(b.phone, 40)}, ${s(b.blurb, 600)}, ${s(b.keywords, 300)}, ${html}, ${html}, ${publish ? new Date().toISOString() : null}, now(), '{}'::jsonb)`;
    const mid = await mediaRow(img, name, wp);
    if (mid) await sql`update listings set featured_media_wp = ${mid} where wp_id = ${wp}`;
    await sql`insert into listing_admin (wp_id, publication, source, image_label, photo_source, details) values (${wp}, ${publish ? "published" : "in_review"}, 'import', ${s(b.image_label, 20) || "unknown"}, ${s(b.photo_source, 300)}, ${JSON.stringify({ ...details, image: img })})`;
    return out({ ok: true, wp_id: wp, path: `${DIR_PATH[dir]}${slug}/`, image: img });
  }

  if (op === "events.cleanup") return out({ ok: true, archived: await archivePastEvents() });

  if (op === "event.create") {
    const title = s(b.title, 200);
    const start = new Date(s(b.starts_at, 40));
    if (title.length < 3 || isNaN(start.getTime())) return out({ ok: false, msg: "title and starts_at (ISO date-time) are required." }, 400);
    const end = b.ends_at ? new Date(s(b.ends_at, 40)) : null;
    const [dup] = (await sql`select wp_id, path from events where lower(title) = lower(${title}) and starts_at::date = ${start.toISOString().slice(0, 10)}::date limit 1`) as { wp_id: number; path: string }[];
    if (dup) return out({ ok: false, duplicate: dup, msg: "This event is already listed." }, 409);
    const tz = s(b.timezone, 60) || "America/Chicago";
    const [seq] = (await sql`select nextval('new_event_wp_id')::bigint id`) as { id: number }[];
    const wp = seq!.id;
    let slug = slugify(title);
    if (((await sql`select 1 from events where path = ${`/events/${slug}/`}`) as unknown[]).length) slug = `${slug}-${String(wp).slice(-4)}`;
    const startLocal = new Intl.DateTimeFormat("en-US", { timeZone: tz, dateStyle: "medium", timeStyle: "short" }).format(start);
    const [venue] = b.venue ? ((await sql`select wp_id from venues where lower(name) = lower(${s(b.venue, 160)}) and lower(city) = lower(${s(b.city, 80)}) limit 1`) as { wp_id: number }[]) : [];
    let venueId = venue?.wp_id ?? null;
    if (!venueId && b.venue && !b.online) {
      const [v] = (await sql`insert into venues (wp_id, name, slug, address, city, state, country) values (nextval('new_event_wp_id'), ${s(b.venue, 160)}, ${slugify(s(b.venue, 160))}, ${s(b.address, 300)}, ${s(b.city, 80)}, ${s(b.state, 80)}, ${s(b.country, 60)}) returning wp_id`) as { wp_id: number }[];
      venueId = v?.wp_id ?? null;
    }
    const img = b.image_url ? await keepImage(s(b.image_url, 1000), slug) : "";
    const publish = b.publish === true;
    await sql`insert into events (wp_id, slug, path, status, title, description_html, starts_at, ends_at, start_local, timezone, website, cost, venue_wp_id, image_url, published_at, modified_at)
      values (${wp}, ${slug}, ${`/events/${slug}/`}, ${publish ? "publish" : "draft"}, ${title}, ${s(b.description_html, 20000)}, ${start.toISOString()}, ${end && !isNaN(end.getTime()) ? end.toISOString() : null}, ${startLocal}, ${tz},
        ${s(b.ticket_url, 500)}, ${s(b.cost, 80)}, ${b.online ? null : venueId}, ${img || null}, ${publish ? new Date().toISOString() : null}, now())`;
    await sql`insert into event_admin (event_wp_id, publication, ticketing_mode, external_url, category, online, source, source_url, fetched_at, image_rights, original_starts_at, original_ends_at, updated_by)
      values (${wp}, ${publish ? "published" : "in_review"}, ${b.ticket_url ? "external" : "none"}, ${s(b.ticket_url, 500)}, ${s(b.category, 60)}, ${!!b.online}, 'import', ${s(b.source_url, 500)}, now(), ${s(b.image_rights, 20) || "unknown"},
        ${start.toISOString()}, ${end && !isNaN(end.getTime()) ? end.toISOString() : null}, ${m.id})`;
    return out({ ok: true, wp_id: wp, path: `/events/${slug}/`, image: img });
  }

  if (op === "post.create") {
    const title = s(b.title, 200);
    const html = s(b.content_html, 100000);
    if (title.length < 3 || html.length < 50) return out({ ok: false, msg: "title and content_html are required." }, 400);
    let slug = slugify(s(b.slug, 80) || title);
    const taken = (await sql`select slug from posts where slug = ${slug} or slug like ${slug + "-%"}`) as { slug: string }[];
    if (taken.length) slug = `${slug}-${taken.length + 1}`;
    const when = b.publish_at ? new Date(s(b.publish_at, 40)) : null;
    const status = b.publish === true ? (when && when.getTime() > Date.now() ? "future" : "publish") : "draft";
    const img = b.image_url ? await keepImage(s(b.image_url, 1000), slug) : "";
    const [u] = (await sql`select "wpUserId" wp from "user" where id = ${m.id}`) as { wp: number | null }[];
    const [row] = (await sql`insert into posts (wp_id, slug, path, status, title, excerpt_html, content_html, content_raw, author_wp_id, published_at, modified_at, meta)
      select greatest(coalesce(max(wp_id), 0) + 1, ${NEW_POST_MIN}), ${slug}, '', ${status}, ${title}, ${s(b.excerpt, 600)}, ${html}, ${html}, ${u?.wp ?? null},
        ${status === "draft" ? null : (when ?? new Date()).toISOString()}, now(), ${JSON.stringify(b.image_credit ? { image_credit: s(b.image_credit, 300) } : {})}::jsonb
      from posts where wp_id >= ${NEW_POST_MIN} returning wp_id`) as { wp_id: number }[];
    const id = row!.wp_id;
    const [cat] = b.category ? ((await sql`select wp_id from terms where taxonomy = 'category' and (slug = ${s(b.category, 80)} or wp_id::text = ${s(b.category, 80)}) limit 1`) as { wp_id: number }[]) : [];
    const path = `/${slug}/`;
    const mid = await mediaRow(img, title, id);
    await sql`update posts set path = ${path}, featured_media_wp = ${mid} where wp_id = ${id}`;
    if (cat) await sql`insert into post_terms (post_wp_id, taxonomy, term_wp_id) values (${id}, 'category', ${cat.wp_id}) on conflict do nothing`;
    await sql`insert into editorial_items (source, ref, workflow, scheduled_for, owner_id, updated_by)
      values ('post', ${String(id)}, ${status === "draft" ? "draft" : status === "future" ? "scheduled" : "published"}, ${status === "future" ? when!.toISOString() : null}, ${m.id}, ${m.id}) on conflict do nothing`;
    return out({ ok: true, wp_id: id, path, status, image: img });
  }

  return out({ ok: false, msg: "Unknown op." }, 400);
}
