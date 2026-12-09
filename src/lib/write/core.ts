import "server-only";
import { sql } from "@/lib/db";
import { NEW_POST_MIN, slugify } from "@/lib/admin/content";

/* Write for Tokunbo: data layer ported from WordPress snippet 219 ("Authors core"). Member stories are posts rows with
   wp_id >= NEW_POST_MIN and author_user_id set; review state lives in the portal's editorial_items. */

export const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&#0?39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#8217;/g, "’").replace(/&#8211;/g, "–");
export const strip = (h: string) => decode(h.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
export const words = (h: string) => strip(h).split(/\s+/).filter(Boolean).length;
export const trimWords = (s: string, n: number) => { const w = s.split(/\s+/).filter(Boolean); return w.length > n ? w.slice(0, n).join(" ") + "…" : w.join(" "); };

export function num(n: number) {
  n = Math.trunc(n || 0);
  if (n < 1000) return n.toLocaleString("en-US");
  return (n / 1000).toFixed(n < 10000 ? 1 : 0).replace(/\.0$/, "") + "K";
}

export const TZ = "America/Chicago";
const fmt = (d: Date | string | number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: TZ, ...o }).format(new Date(d));
export const mdy = (d: Date | string | number) => fmt(d, { month: "short", day: "numeric", year: "numeric" });
export const md = (d: Date | string | number) => fmt(d, { month: "short", day: "numeric" });
export const mdt = (d: Date | string | number) => fmt(d, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).replace(" AM", "am").replace(" PM", "pm");
export const mdyt = (d: Date | string | number) => fmt(d, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).replace(/, (\d+:\d+)/, " at $1").replace(" AM", "am").replace(" PM", "pm");
export function ago(d: Date | string | number) {
  const s = Math.max(1, (Date.now() - new Date(d).getTime()) / 1000);
  const u: [number, string][] = [[31536000, "year"], [2592000, "month"], [604800, "week"], [86400, "day"], [3600, "hour"], [60, "min"]];
  for (const [k, l] of u) if (s >= k) { const n = Math.round(s / k); return `${n} ${l}${n > 1 ? "s" : ""}`; }
  return `${Math.round(s)} sec${Math.round(s) > 1 ? "s" : ""}`;
}
/** YYYY-MM-DD in the site's time zone. */
export const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
/** "YYYY-MM-DDTHH:MM" local to the site's time zone, for datetime-local inputs. */
export function localInput(d: Date) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "00";
  return `${g("year")}-${g("month")}-${g("day")}T${g("hour")}:${g("minute")}`;
}
/** Parses a datetime-local value as site time and returns the UTC instant. */
export function fromLocal(v: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(v);
  if (!m) return null;
  const guess = Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!);
  const off = (t: number) => { const s = localInput(new Date(t)); const n = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(s)!; return Date.UTC(+n[1]!, +n[2]! - 1, +n[3]!, +n[4]!, +n[5]!) - t; };
  let t = guess - off(guess);
  t = guess - off(t);
  return new Date(t);
}

/* topics authors can write in (WordPress option tcwr_cats default) */
export const CAT_IDS = [6, 10, 95, 30, 31, 28, 32, 37, 33, 35, 34, 23, 91, 86, 87, 92, 1, 7, 4, 12];
export async function cats(): Promise<{ id: number; name: string; slug: string }[]> {
  const r = (await sql`select wp_id::int id, name, slug from terms where taxonomy = 'category' and wp_id = any(${CAT_IDS})`) as { id: number; name: string; slug: string }[];
  return r.map((c) => ({ ...c, name: decode(c.name) })).sort((a, b) => a.name.localeCompare(b.name));
}

export function icon(path: string, cls = "tcwr-i") {
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

/* every platform we accept profile links for: key => label, svg path */
export const PLATFORMS: [string, string, string][] = [
  ["website", "Website", '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'],
  ["instagram", "Instagram", '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/>'],
  ["tiktok", "TikTok", '<path d="M14 3v11.5a3.5 3.5 0 1 1-3-3.46"/><path d="M14 3c.5 2.5 2.5 4.5 5 5"/>'],
  ["x", "X (Twitter)", '<path d="M4 4l16 16M20 4L4 20"/>'],
  ["facebook", "Facebook", '<path d="M15 3h-2a4 4 0 0 0-4 4v3H7v4h2v7h4v-7h3l1-4h-4V7a1 1 0 0 1 1-1h2z"/>'],
  ["linkedin", "LinkedIn", '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7"/>'],
  ["youtube", "YouTube", '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10 9.5v5l4.5-2.5z" fill="currentColor"/>'],
  ["threads", "Threads", '<path d="M16.5 11c-.5-3-2.5-4.5-5-4.5-3 0-5 2.3-5 5.5s2 5.5 5.5 5.5c2.5 0 4.5-1.5 4.5-3.5 0-2.5-3-3.2-5-2.6-1.6.5-1.8 2.6 0 2.9 2.6.4 4-1.3 4-4.8"/>'],
  ["snapchat", "Snapchat", '<path d="M12 3c3 0 5 2.2 5 5v2.5l2 .8-1.6 1.4c.6 1.4 1.8 2.3 3.1 2.6-.6 1-2 1.1-3 1.3-.3 1-1 1.3-2 1-1.4-.3-2.3 1.4-3.5 1.4s-2.1-1.7-3.5-1.4c-1 .3-1.7 0-2-1-1-.2-2.4-.3-3-1.3 1.3-.3 2.5-1.2 3.1-2.6L5 11.3l2-.8V8c0-2.8 2-5 5-5z"/>'],
  ["pinterest", "Pinterest", '<circle cx="12" cy="12" r="9"/><path d="M11 8.5c3-1 5.5.6 5 3.3-.4 2.2-2.6 3.4-4 2.2M11.5 10l-2.5 11"/>'],
  ["whatsapp", "WhatsApp", '<path d="M21 12a9 9 0 0 1-13.3 7.9L3 21l1.2-4.5A9 9 0 1 1 21 12z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .8c-1-.4-2.3-1.7-2.7-2.7l.8-1-1-2z"/>'],
  ["telegram", "Telegram", '<path d="M21 4L3 11l6 2 2 6 3-4 5 4z"/><path d="M9 13l8-6"/>'],
  ["bluesky", "Bluesky", '<path d="M12 11c-1.5-3-5-6-7-6-1.5 0-1.5 2.5-1 5 .6 2.5 3 3 5 2.5-3 .8-4 3-2 5 2.5 2.3 4-1 5-3.5 1 2.5 2.5 5.8 5 3.5 2-2 1-4.2-2-5 2 .5 4.4 0 5-2.5.5-2.5.5-5-1-5-2 0-5.5 3-7 6z"/>'],
  ["spotify", "Spotify", '<circle cx="12" cy="12" r="9"/><path d="M7.5 9.5c3-1 6.5-.7 9 .8M8 12.5c2.5-.7 5.2-.4 7.3.8M8.5 15.3c2-.5 4-.3 5.6.6"/>'],
  ["apple_podcasts", "Apple Podcasts", '<circle cx="12" cy="10" r="2.5"/><path d="M12 13.5v7M7.5 15a6 6 0 1 1 9 0M5 17.5a9 9 0 1 1 14 0"/>'],
  ["soundcloud", "SoundCloud", '<path d="M3 15v2M6 13v4M9 11v6M12 9v8h6a3 3 0 0 0 0-6 5 5 0 0 0-6-2"/>'],
  ["audiomack", "Audiomack", '<path d="M3 14l3-4 3 6 3-9 3 9 3-5 3 3"/>'],
  ["boomplay", "Boomplay", '<circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l5.5-3.5z" fill="currentColor"/>'],
  ["substack", "Substack", '<path d="M5 4h14M5 8h14M5 12h14v8l-7-4-7 4z"/>'],
  ["medium", "Medium", '<circle cx="7" cy="12" r="4"/><ellipse cx="15" cy="12" rx="2" ry="4"/><path d="M20 8v8"/>'],
  ["github", "GitHub", '<path d="M9 19c-4 1.5-4-2-6-2.5M15 21v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12 12 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/>'],
  ["twitch", "Twitch", '<path d="M4 3h16v11l-4 4h-4l-3 3v-3H4z"/><path d="M11 8v4M15 8v4"/>'],
  ["behance", "Behance", '<path d="M3 7h5a2.5 2.5 0 0 1 0 5H3zM3 12h6a2.5 2.5 0 0 1 0 5H3zM14 13.5h7a3.5 3.5 0 1 0-1 2.5M15 7h5"/>'],
  ["other", "Other link", '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'],
];

/** Initials on a coloured circle, in place of WordPress Gravatar images. */
export function avatarSrc(name: string, image?: string | null) {
  if (image && /^https?:\/\/|^\//.test(image)) return image;
  const ini = name.replace(/[^\p{L}\s]/gu, "").trim().split(/\s+/).slice(0, 2).map((w) => w[0] ?? "").join("").toUpperCase() || "TC";
  const hues = ["#1f4a33", "#711c35", "#7a6020", "#2f5f93", "#5a3fa8"];
  const bg = hues[[...name].reduce((n, ch) => n + ch.charCodeAt(0), 0) % hues.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="${bg}"/><text x="40" y="50" font-family="Arial,sans-serif" font-size="30" font-weight="700" fill="#fff" text-anchor="middle">${ini}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
export const SITE_ICON = "/wp-content/uploads/2026/12/tc-icon-2026-12-192.png";
export function avatar(name: string, image: string | null | undefined, size: number, cls = "av") {
  return `<img alt="" src="${esc(avatarSrc(name, image))}" class="avatar avatar-${size} photo ${cls}" height="${size}" width="${size}" loading="lazy" decoding="async">`;
}

/* ---------- who is signed in ---------- */
export type Me = { id: string; name: string; role: string; image: string | null; wp: number | null; email: string };
export type AuthorRow = { status: "active" | "trusted" | "paused"; topics: number[]; ideas: Idea[]; since: string };
export type Idea = { id: string; title: string; note: string; at: number };

const STAFF = new Set(["administrator", "editor"]);
export const isEditor = (me: Me | null) => Boolean(me && STAFF.has(me.role));

export async function getMe(uid: string): Promise<Me | null> {
  const r = (await sql`select id, name, coalesce(role, '') role, image, "wpUserId" wp, email from "user" where id = ${uid}`) as Me[];
  return r[0] ?? null;
}
export async function authorRow(uid: string): Promise<AuthorRow | null> {
  const r = (await sql`select status, topics, ideas, since from authors where user_id = ${uid}`) as AuthorRow[];
  return r[0] ?? null;
}
/** tcwr_is / tcwr_trusted / paused */
export function authorState(me: Me | null, a: AuthorRow | null) {
  const ed = isEditor(me);
  const paused = a?.status === "paused" && !ed;
  return { is: ed || a?.status === "active" || a?.status === "trusted", trusted: ed || a?.status === "trusted", paused, ed };
}

/* ---------- member profile ---------- */
export type Profile = { slug: string; name: string; headline: string; bio: string; social: Record<string, string>; media: { url: string; title: string }[]; topics: number[]; image: string | null };

/** Returns the member's profile row, creating it (with a unique slug) the first time. */
export async function ensureProfile(me: Me) {
  const r = (await sql`select slug from member_profiles where user_id = ${me.id}`) as { slug: string }[];
  if (r[0]) return r[0].slug;
  const base = slugify(me.name || "member").slice(0, 50) || "member";
  let slug = base;
  for (let i = 2; i < 50; i++) {
    const t = (await sql`select 1 from member_profiles where slug = ${slug}`) as unknown[];
    if (!t.length) break;
    slug = `${base}-${i}`;
  }
  await sql`insert into member_profiles (user_id, slug) values (${me.id}, ${slug}) on conflict (user_id) do nothing`;
  return ((await sql`select slug from member_profiles where user_id = ${me.id}`) as { slug: string }[])[0]!.slug;
}

export async function profileOf(uid: string): Promise<Profile> {
  const r = (await sql`select u.name, u.image, p.slug, coalesce(p.headline, '') headline, coalesce(p.bio, '') bio, coalesce(p.social, '{}') social, coalesce(p.media, '[]') media, coalesce(a.topics, '{}') topics
    from "user" u left join member_profiles p on p.user_id = u.id left join authors a on a.user_id = u.id where u.id = ${uid}`) as Profile[];
  const p = r[0]!;
  return { ...p, slug: p.slug ?? "", social: p.social ?? {}, media: Array.isArray(p.media) ? p.media : [], topics: (p.topics ?? []).map(Number) };
}
export const authorUrl = (slug: string) => `/author/${slug}/`;

export function socialsHtml(p: Profile, max = 30, cls = "tcwr-soc") {
  let o = "", n = 0;
  for (const [k, label, d] of PLATFORMS) {
    const u = p.social[k];
    if (!u || n >= max) continue;
    n++;
    o += `<a href="${esc(u)}" target="_blank" rel="noopener nofollow me" title="${esc(label)}" aria-label="${esc(label)}">${icon(d)}</a>`;
  }
  return o ? `<div class="${esc(cls)}">${o}</div>` : "";
}

/* featured media: an embed for the services we can play inline, otherwise a link card */
export function embedFor(url: string): string {
  let m: RegExpExecArray | null;
  const fr = (src: string, h = 405, extra = "") => `<iframe src="${esc(src)}" width="720" height="${h}" frameborder="0" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" allowfullscreen${extra}></iframe>`;
  if ((m = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/i.exec(url))) return fr(`https://www.youtube-nocookie.com/embed/${m[1]}`);
  if ((m = /vimeo\.com\/(?:video\/)?(\d+)/i.exec(url))) return fr(`https://player.vimeo.com/video/${m[1]}`);
  if ((m = /open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album|playlist|episode|show|artist)\/(\w+)/i.exec(url))) return fr(`https://open.spotify.com/embed/${m[1]}/${m[2]}`, /episode|show/.test(m[1]!) ? 232 : 352);
  if (/soundcloud\.com\/[\w-]+\/[\w-]+/i.test(url)) return fr(`https://w.soundcloud.com/player/?url=${encodeURIComponent(url)}&visual=true`, 300);
  if ((m = /tiktok\.com\/@[\w.-]+\/video\/(\d+)/i.exec(url))) return fr(`https://www.tiktok.com/embed/v2/${m[1]}`, 740);
  if ((m = /podcasts\.apple\.com\/([a-z]{2})\/podcast\/([^?#]+)/i.exec(url))) return fr(`https://embed.podcasts.apple.com/${m[1]}/podcast/${m[2]}${/[?&]i=\d+/.test(url) ? "?" + /i=\d+/.exec(url)![0] : ""}`, 175);
  return "";
}
export function mediaHtml(p: Profile) {
  let o = "";
  for (const it of p.media) {
    const url = it.url; if (!url) continue;
    const title = it.title ?? "";
    const emb = embedFor(url);
    let host = ""; try { host = new URL(url).host.replace(/^www\./, ""); } catch { /* skip */ }
    o += `<figure class="tcwr-med${emb ? " emb" : ""}">`;
    o += emb ? `<div class="fr">${emb}</div>` : `<a class="lk" href="${esc(url)}" target="_blank" rel="noopener nofollow">${icon('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5v5l4.5-2.5z" fill="currentColor"/>')}<span><b>${esc(title || host)}</b><small>${esc(host)}</small></span></a>`;
    if (title && emb) o += `<figcaption>${esc(title)}</figcaption>`;
    o += "</figure>";
  }
  return o;
}

/* ---------- stories ---------- */
export type St = "draft" | "pending" | "future" | "publish";
export type Story = {
  id: number; title: string; excerpt: string; content: string; status: St; modified: string; published: string | null; path: string;
  thumb: string | null; thumbId: number | null; cat: { id: number; name: string; slug: string } | null; note: string; want: number; tags: string[];
  views: number; responses: number; author: string | null; scheduled: string | null; workflow: string;
};

const storySelect = (uid: string | null, id: number | null) => sql`
  select p.wp_id::int id, p.title, p.excerpt_html excerpt, p.content_html content, p.status pstatus, coalesce(p.modified_at, now()) modified, p.published_at published, p.path,
    m.source_url thumb, p.featured_media_wp::int thumb_id, coalesce(p.meta->>'want', '0')::bigint want, coalesce(p.meta->'tags', '[]') tags,
    coalesce(e.workflow, 'draft') workflow, e.scheduled_for scheduled, coalesce(to_jsonb(e)->>'author_note', '') note, p.author_user_id author,
    (select json_build_object('id', t.wp_id, 'name', t.name, 'slug', t.slug) from post_terms pt join terms t on t.taxonomy = pt.taxonomy and t.wp_id = pt.term_wp_id
      where pt.post_wp_id = p.wp_id and pt.taxonomy = 'category' limit 1) cat,
    coalesce((select total from post_views v where v.post_wp_id = p.wp_id), 0) views,
    coalesce((select count(*)::int from article_topics a join forum_posts fp on fp.topic_id = a.topic_id where a.post_wp_id = p.wp_id and fp.status = 'publish' and not fp.private), 0) responses
  from posts p left join media m on m.wp_id = p.featured_media_wp left join editorial_items e on e.source = 'post' and e.ref = p.wp_id::text
  where p.status <> 'trash' and (${uid}::text is null or p.author_user_id = ${uid}) and (${id}::bigint is null or p.wp_id = ${id})
  order by coalesce(p.modified_at, now()) desc`;

type Raw = Omit<Story, "status"> & { pstatus: string; thumb_id: number | null };
function shape(r: Raw): Story {
  let status: St = "draft";
  if (r.pstatus === "publish") status = "publish";
  else if (r.workflow === "scheduled") status = "future";
  else if (r.workflow === "in_review" || r.workflow === "approved") status = "pending";
  const cat = r.cat ? { ...r.cat, id: Number(r.cat.id), name: decode(r.cat.name) } : null;
  return { ...r, status, cat, thumbId: r.thumb_id, want: Number(r.want) || 0, tags: Array.isArray(r.tags) ? r.tags : [], note: r.workflow === "changes_requested" ? (r.note || "Our editor asked for some changes before this goes live. Check your email for details.") : "" };
}
export async function myStories(uid: string, st?: St[]): Promise<Story[]> {
  const all = ((await storySelect(uid, null)) as Raw[]).map(shape);
  return st ? all.filter((s) => st.includes(s.status)) : all;
}
export async function story(id: number): Promise<Story | null> {
  if (!Number.isFinite(id) || id < 1) return null;
  const r = ((await storySelect(null, id)) as Raw[]).map(shape);
  return r[0] ?? null;
}
export const storyUrl = (s: Story) => (s.status === "publish" ? s.path : `/write/?tab=preview&id=${s.id}`);

/** Reads per day for a set of posts over the last `days` days (site time), oldest first. */
export async function series(ids: number[], days: number): Promise<[string, number][]> {
  const out = new Map<string, number>();
  for (let i = days - 1; i >= 0; i--) out.set(dayKey(new Date(Date.now() - i * 86400000)), 0);
  if (ids.length) {
    const from = [...out.keys()][0]!;
    const r = (await sql`select to_char(day, 'YYYY-MM-DD') day, sum(views)::int v from post_views_daily where post_wp_id = any(${ids}) and day >= ${from}::date group by day`) as { day: string; v: number }[];
    for (const x of r) if (out.has(x.day)) out.set(x.day, x.v);
  }
  return [...out.entries()];
}
export async function periodReads(ids: number[], days: number): Promise<Map<number, number>> {
  const from = dayKey(new Date(Date.now() - (days - 1) * 86400000));
  const r = ids.length ? ((await sql`select post_wp_id::int id, sum(views)::int v from post_views_daily where post_wp_id = any(${ids}) and day >= ${from}::date group by 1`) as { id: number; v: number }[]) : [];
  return new Map(r.map((x) => [x.id, x.v]));
}

/* ---------- comments on an author's stories (the forum topic behind each article) ---------- */
export type Resp = { postid: number; topicid: number; parentid: number; userid: string | null; name: string; image: string | null; body: string; created: string; status: number; is_first: boolean; post_id: number; post_title: string; post_path: string; thumb: string | null };
export async function respRows(uid: string, limit = 150): Promise<Resp[]> {
  return (await sql`select fp.id::int postid, fp.topic_id::int topicid, coalesce(fp.parent_id, 0)::int parentid, fp.user_id userid, coalesce(u.name, 'Guest') name, u.image,
      fp.body, fp.created_at created, case when fp.status = 'publish' then 0 else 1 end status, fp.is_first, p.wp_id::int post_id, p.title post_title, p.path post_path, m.source_url thumb
    from posts p join article_topics a on a.post_wp_id = p.wp_id join forum_posts fp on fp.topic_id = a.topic_id
      left join "user" u on u.id = fp.user_id left join media m on m.wp_id = p.featured_media_wp
    where p.author_user_id = ${uid} and p.status = 'publish' and not fp.private
    order by fp.created_at desc limit ${limit}`) as Resp[];
}

/** Next id for a new-site article (shared range with the portal's Content page). */
export async function nextPostId() {
  const r = (await sql`select greatest(coalesce(max(wp_id), 0) + 1, ${NEW_POST_MIN})::bigint id from posts where wp_id >= ${NEW_POST_MIN}`) as { id: number }[];
  return Number(r[0]!.id);
}
