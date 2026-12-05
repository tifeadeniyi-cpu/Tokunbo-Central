import "server-only";
import { sql } from "@/lib/db";
import { cachedFeed, seedFromWordPress } from "@/lib/feeds/cache";
import { getJson } from "@/lib/feeds/http";
import { buildMarkets } from "@/lib/feeds/simple";
import { buildMusic } from "@/lib/feeds/music";
import { listTopics } from "@/lib/forum";
import { coverPath } from "@/lib/content";

// Data for the home page, ported from the WordPress snippet "TC: Home page layout" (tchp_*).

export const up = (f: string) => `/wp-content/uploads/2026/10/${f}`;
const decode = (s: string) => s.replace(/&#8217;|&#039;|&#39;/g, "’").replace(/&#8216;/g, "‘").replace(/&#822[01];/g, '"').replace(/&amp;/g, "&").replace(/&#8211;/g, "–").replace(/&#8212;/g, "—").replace(/&hellip;|&#8230;/g, "…").replace(/&nbsp;/g, " ");
const plain = (h: string) => decode(h.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

/** Same short-number rule as tchp_n: 950, 1.2K, 12K, 1.3M. */
export function shortNum(n: number) {
  if (n < 1000) return n.toLocaleString("en-US");
  const f = (v: number) => String(Number(v.toFixed(1)));
  if (n < 1_000_000) return `${n < 10_000 ? f(n / 1000) : Math.round(n / 1000)}K`;
  return `${f(n / 1_000_000)}M`;
}

const CC: Record<string, string> = { "united kingdom": "GB", uk: "GB", england: "GB", scotland: "GB", wales: "GB", "united states": "US", usa: "US", "united arab emirates": "AE", uae: "AE" };

export type Tile = { key: string; n: number; label: string; src: string };

/** The site stats under the hero. A stat stays hidden until it reaches its minimum, as on WordPress. */
export async function homeTiles(): Promise<Tile[]> {
  const [s] = (await sql`select
      (select count(*)::int from posts where status = 'publish') stories,
      (select count(*)::int from "user") members,
      (select count(*)::int from subscribers where consent and unsubscribed_at is null) subs,
      (select count(*)::int from public_listings where directory = 'business') biz,
      (select count(*)::int from public_events where starts_at > now()) events,
      (select coalesce(array_agg(distinct lower(trim(country))), '{}') from public_listings where trim(coalesce(country, '')) <> '') countries`) as
    { stories: number; members: number; subs: number; biz: number; events: number; countries: string[] }[];
  const countries = new Set(s!.countries.map((c) => CC[c] ?? c)).size;
  const all: (Tile & { min: number })[] = [
    { key: "stories", n: s!.stories, label: "Stories Published", min: 20, src: "Articles published on Tokunbo Central" },
    { key: "members", n: s!.members, label: "Community Members", min: 50, src: "Registered members" },
    { key: "subs", n: s!.subs, label: "Newsletter Subscribers", min: 50, src: "Readers of The Tokunbo Letter" },
    { key: "countries", n: countries, label: "Countries Reached", min: 5, src: "Countries of our readers and listed organisations" },
    { key: "biz", n: s!.biz, label: "Businesses Listed", min: 10, src: "African-owned businesses in our directory" },
    { key: "events", n: s!.events, label: "Upcoming Events", min: 5, src: "Diaspora events in our calendar" },
  ];
  return all.filter((t) => t.n > 0 && t.n >= t.min).slice(0, 4);
}

export type HomePost = { id: string; path: string; title: string; excerpt: string; date: string; mins: number; cover: string; cat: string; catSlug: string };

const PILL: Record<string, string> = { japa: "b", "career-advice": "b", career: "b", culture: "r", "culture-learning": "r", folktales: "y", food: "g", recipes: "g", wahala: "r", spotlight: "y", gist: "p", "watch-and-learn": "b", owambe: "p" };
export const pillClass = (slug: string) => PILL[slug] ?? "g";

/** Featured This Week: editor's picks first (newest), topped up with the latest stories, then two more recent ones. */
export async function homePosts() {
  const rows = (await sql`
    with base as (
      select p.wp_id, p.path, p.title, p.excerpt_html, p.published_at, m.source_url cover,
        greatest(1, round(coalesce(array_length(regexp_split_to_array(trim(regexp_replace(case when length(p.content_html) > length(p.content_raw) then p.content_html else p.content_raw end, '<[^>]+>|\\[[^\\]]*\\]', ' ', 'g')), '\\s+'), 1), 0) / 220.0))::int mins,
        exists (select 1 from post_terms pt join terms t on t.taxonomy = pt.taxonomy and t.wp_id = pt.term_wp_id
          where pt.post_wp_id = p.wp_id and pt.taxonomy = 'post_tag' and t.slug = 'editors-pick') pick,
        (select json_build_object('name', t.name, 'slug', t.slug) from post_terms pt join terms t on t.taxonomy = pt.taxonomy and t.wp_id = pt.term_wp_id
          where pt.post_wp_id = p.wp_id and pt.taxonomy = 'category' order by (t.slug = 'businesses'), t.name limit 1) cat
      from posts p left join media m on m.wp_id = p.featured_media_wp
      where p.status = 'publish'
    )
    (select *, 0 grp from base where pick order by published_at desc nulls last limit 6)
    union all
    (select *, 1 grp from base order by published_at desc nulls last limit 10)`) as
    { wp_id: string; path: string; title: string; excerpt_html: string; published_at: string | null; cover: string | null; mins: number; cat: { name: string; slug: string } | null; grp: number }[];
  const seen = new Set<string>();
  const posts: (HomePost & { grp: number })[] = [];
  for (const r of rows) {
    if (seen.has(r.wp_id)) continue;
    seen.add(r.wp_id);
    posts.push({ grp: r.grp,
      id: r.wp_id, path: r.path, title: decode(r.title), excerpt: plain(r.excerpt_html), mins: r.mins,
      date: r.published_at ? new Date(r.published_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Chicago" }) : "",
      cover: coverPath(r.cover) ?? up("tokunbo-story-lagos.jpg"), cat: r.cat?.name ? decode(r.cat.name) : "Stories", catSlug: r.cat?.slug ?? "",
    });
  }
  const top = posts.slice(0, 4);
  const inTop = new Set(top.map((p) => p.id));
  // The latest stories that aren't already featured (the newest, not leftover picks).
  const latest = rows.filter((r) => r.grp === 1 && !inTop.has(r.wp_id)).slice(0, 2).map((r) => posts.find((p) => p.id === r.wp_id)!);
  return { top, latest };
}

const trimWords = (s: string, n: number) => { const w = s.split(/\s+/); return w.length > n ? `${w.slice(0, n).join(" ")}…` : s; };
export { trimWords };

/** Trending conversations: trending topics, topped up with the most-replied ones. */
export async function homeConvos() {
  const [tr, pop] = await Promise.all([listTopics({ sort: "trending", limit: 8 }), listTopics({ sort: "replies", limit: 12 })]);
  const out = [...tr.rows];
  const ids = new Set(out.map((t) => t.id));
  for (const t of pop.rows) { if (out.length >= 8) break; if (!ids.has(t.id)) { out.push(t); ids.add(t.id); } }
  return out.slice(0, 8);
}

export type Fx = { date: string; r: Record<string, number>; p: Record<string, number> };
const FX_CODES = ["usd", "gbp", "eur", "cad", "aud", "ngn", "ghs", "kes", "zar", "xof", "xaf", "egp", "etb", "ugx", "tzs", "rwf", "mad"];

async function fxDay(date: string) {
  for (const u of [`https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${date}/v1/currencies/usd.min.json`, `https://${date}.currency-api.pages.dev/v1/currencies/usd.min.json`]) {
    const j = await getJson<{ date?: string; usd?: Record<string, number> }>(u, 12000);
    if (!j?.usd || !j.date) continue;
    const r: Record<string, number> = {};
    for (const c of FX_CODES) if (typeof j.usd[c] === "number") r[c] = j.usd[c]!;
    r.usd = 1;
    return { date: j.date, r };
  }
  return null;
}

/** Mid-market rates against USD and the day before, from the same free source as the WordPress "FX Today" snippet. */
export async function buildFx(): Promise<Fx | null> {
  const now = await fxDay("latest");
  if (!now?.r.ngn) return null;
  const prevDate = new Date(Date.parse(now.date) - 86_400_000).toISOString().slice(0, 10);
  const prev = await fxDay(prevDate);
  return { date: now.date, r: now.r, p: prev?.r ?? {} };
}

export const homeFx = () => cachedFeed("fx", 7200, buildFx);
export const homeMarkets = () => cachedFeed("markets", 900, buildMarkets, () => seedFromWordPress("markets")) as Promise<{ stocks?: { s: string; n: string; p: number; c: number }[] } | null>;

type MusicArtist = { name: string; img: string; genre: string; links: Record<string, string>; release: { title: string; date: string; art: string; apple: string } | null };

/** Two newest releases that aren't secular, released ones first (tchp_music). */
export async function homeMusic() {
  const d = (await cachedFeed("music", 43200, buildMusic, () => seedFromWordPress("music"))) as { artists?: MusicArtist[] } | null;
  const today = new Date().toISOString().slice(0, 10);
  const a = (d?.artists ?? []).filter((x) => x.release?.title && (!x.genre || x.genre !== "secular"));
  a.sort((x, y) => {
    const ox = x.release!.date <= today, oy = y.release!.date <= today;
    if (ox !== oy) return ox ? -1 : 1;
    return y.release!.date.localeCompare(x.release!.date);
  });
  return a.slice(0, 2).map((x) => {
    const r = x.release!;
    const soon = r.date.slice(0, 10) > today;
    return {
      name: x.name, img: x.img || r.art, title: r.title, soon,
      out: soon ? new Date(`${r.date.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) : "",
      href: x.links.spotify || r.apple || x.links.apple || "/music/",
    };
  });
}

const TOPICS: [string, string][] = [["food", "Food & Recipes"], ["culture", "Culture"], ["folktales", "Folktales"], ["japa", "Japa & Travel"], ["watch-and-learn", "Watch & Learn"], ["wahala", "Wahala"], ["career-advice", "Career Advice"], ["gist", "Gist"]];

/** Explore by Topic: up to six categories, each with a different story's photo and its story count. */
export async function homeTopics() {
  const rows = (await sql`
    select t.slug, count(distinct p.wp_id)::int n,
      (array_agg(p.wp_id::text || '|' || m.source_url order by p.published_at desc) filter (where m.source_url is not null))[1:6] pics
    from terms t join post_terms pt on pt.taxonomy = t.taxonomy and pt.term_wp_id = t.wp_id
    join posts p on p.wp_id = pt.post_wp_id and p.status = 'publish' left join media m on m.wp_id = p.featured_media_wp
    where t.taxonomy = 'category' and t.slug = any(${TOPICS.map((x) => x[0])}::text[]) group by t.slug`) as { slug: string; n: number; pics: string[] | null }[];
  const by = new Map(rows.map((r) => [r.slug, r]));
  const used = new Set<string>();
  const out: { label: string; href: string; n: number; img: string }[] = [];
  for (const [slug, label] of TOPICS) {
    if (out.length >= 6) break;
    const r = by.get(slug);
    const pick = (r?.pics ?? []).map((x) => x.split("|")).find(([id]) => !used.has(id!));
    if (!r || !pick) continue;
    used.add(pick[0]!);
    out.push({ label, href: `/category/${slug}/`, n: r.n, img: coverPath(pick.slice(1).join("|"))! });
  }
  return out.length >= 3 ? out : [];
}

export async function siteCss(key: string) {
  const [r] = (await sql`select css from site_css where key = ${key}`) as { css: string }[];
  return r?.css ?? "";
}
