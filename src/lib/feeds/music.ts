import "server-only";
import { sql } from "@/lib/db";
import { decodeEntities, getJson, getText, pool } from "@/lib/feeds/http";
import { extractPhpArray, parsePhpArray } from "@/lib/feeds/php-array";

// Ported from the WordPress snippet "TC music feed". Same JSON shape as /wp-json/tc/v1/music.

export type Artist = {
  n: string; img?: string; apple?: number; yt?: string[]; roots?: string; base?: string; sp?: string; feat?: number; em?: number;
  nodz?: number; g?: string; gl?: string; pin?: Record<string, string>; so?: Record<string, string>;
};

/**
 * The artist list. It is copied once from the old WordPress snippet into music_artists, so it can be edited
 * there (and by the daily new-music check) without a code change.
 */
export async function musicArtists(): Promise<Artist[]> {
  await sql`create table if not exists music_artists (name text primary key, sort int not null, data jsonb not null, added_at timestamptz not null default now())`;
  const [has] = (await sql`select 1 from music_artists limit 1`) as unknown[];
  if (has) {
    // Artists whose admin profile isn't published are hidden (view from db/090).
    const rows = (await sql`select data from public_music_artists order by sort, name`) as { data: Artist }[];
    return rows.map((r) => r.data);
  }
  const [snip] = (await sql`select data->>'code' code from staging.wp_raw where kind = 'snippet' and wp_id = 15`) as { code: string }[];
  if (!snip) return [];
  const base = parsePhpArray(extractPhpArray(snip.code, "base") ?? "array()") as Artist[];
  const so = parsePhpArray(extractPhpArray(snip.code, "so") ?? "array()") as Record<string, Record<string, string>> | unknown[];
  const social = Array.isArray(so) ? {} : so;
  const list = base.map((a) => (social[a.n] && !a.so ? { ...a, so: social[a.n] } : a));
  await sql`insert into music_artists (name, sort, data)
    select x->>'n', ord::int, x from jsonb_array_elements(${JSON.stringify(list)}::jsonb) with ordinality as t(x, ord)
    on conflict (name) do nothing`;
  return list;
}

const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** YouTube "N days ago" → unix time, like PHP strtotime('-N days'). */
function ago(s: string) {
  const m = /^(\d+) (second|minute|hour|day|week|month|year)s?$/.exec(s);
  if (!m) return 0;
  const sec: Record<string, number> = { second: 1, minute: 60, hour: 3600, day: 86400, week: 604800, month: 2629800, year: 31557600 };
  return Math.floor(Date.now() / 1000) - Number(m[1]) * sec[m[2]!]!;
}

/** Fallback when a channel's RSS feed is unavailable: read the channel's videos page. Returns pseudo-feed entries. */
async function ytPage(ch: string) {
  const b = await getText(`https://www.youtube.com/channel/${ch}/videos`);
  if (!b) return [];
  const out: { id: string; title: string; t: number }[] = [];
  const seen = new Set<string>();
  for (const c of b.split(/"(?:lockupViewModel|videoRenderer)":\{/).slice(1)) {
    const v = /"videoId":"([\w-]{11})"/.exec(c);
    if (!v || seen.has(v[1]!)) continue;
    const t = /"lockupMetadataViewModel":\{"title":\{"content":"((?:[^"\\]|\\.)*)"/.exec(c) ?? /"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/.exec(c);
    if (!t) continue;
    const a = /"(?:accessibilityLabel|simpleText)":"(?:Streamed )?([0-9]+ (?:second|minute|hour|day|week|month|year)s?) ago"/.exec(c);
    if (!a) continue;
    seen.add(v[1]!);
    let title: string;
    try { title = JSON.parse(`"${t[1]}"`) as string; } catch { title = t[1]!.replace(/\\(.)/g, "$1"); }
    out.push({ id: v[1]!, title, t: ago(a[1]!) });
    if (seen.size >= 15) break;
  }
  return out;
}

async function channelVideos(ch: string) {
  const x = await getText(`https://www.youtube.com/feeds/videos.xml?channel_id=${ch}`);
  if (!x) return ytPage(ch);
  const out: { id: string; title: string; t: number }[] = [];
  for (const e of x.match(/<entry>[\s\S]*?<\/entry>/g) ?? []) {
    const v = /<yt:videoId>([\w-]{11})<\/yt:videoId>/.exec(e);
    if (!v || /href="https:\/\/www\.youtube\.com\/shorts\//.test(e)) continue;
    const t = /<title>([\s\S]*?)<\/title>/.exec(e);
    const p = /<published>(.*?)<\/published>/.exec(e);
    out.push({ id: v[1]!, title: decodeEntities(t?.[1] ?? ""), t: p ? Math.floor(new Date(p[1]!).getTime() / 1000) : 0 });
  }
  return out;
}

async function pinnedDate(id: string) {
  const [c] = (await sql`select data from feed_cache where key = ${"vdate:" + id}`) as { data: { t: number } }[];
  if (c) return c.data.t;
  const pg = await getText(`https://www.youtube.com/watch?v=${id}`);
  let t = 0;
  const m = pg && /"(?:uploadDate|datePublished)" content="([^"]+)"/.exec(pg);
  if (m) t = Math.floor(new Date(m[1]!).getTime() / 1000) || 0;
  if (!t && pg) { const d = /publishDate.{1,45}?([A-Z][a-z]{2} [0-9]{1,2}, [0-9]{4})/.exec(pg); if (d) t = Math.floor(new Date(d[1]!).getTime() / 1000) || 0; }
  if (t) await sql`insert into feed_cache (key, data) values (${"vdate:" + id}, ${JSON.stringify({ t })}::jsonb) on conflict (key) do update set data = excluded.data, updated_at = now()`;
  return t;
}

const SKIP = /vlog|\bhrs\b|hours in|behind the scenes|\bbts\b|interview|podcast|24\/7|live ?stream|trailer|teaser|announcement|q&a|reaction|unboxing|\bis live\b|prophetic (?:prayers?|altar)|\bday \d+\b|sermon|lessons of|staircase/i;
const KEEP = /official|video|visuali[sz]er|lyric|live|medley|performance|audio|session|acoustic|feat\.?|ft\.| - | x /i;

type Video = { id: string; title: string; artist: string; slug: string; t: number; pin?: number };
type Release = { title: string; type: string; date: string; art: string; apple: string };
type ItunesResult = { artistLinkUrl?: string; collectionName: string; releaseDate: string; artworkUrl100: string; collectionViewUrl: string };

export async function buildMusic() {
  const list = await musicArtists();
  if (!list.length) return null;
  const seenV = new Set<string>();
  const stat: Record<string, unknown> = {};
  // Apple and Deezer throttle bursts of lookups, so a refresh can come back without some releases or photos.
  // Keep each artist's last good values instead of wiping them.
  type Prev = { name: string; img?: string; release?: Release | null; links?: Record<string, string> };
  const [old] = (await sql`select data from feed_cache where key = 'music'`) as { data: { artists?: Prev[] } }[];
  const prev = new Map((old?.data.artists ?? []).map((x) => [x.name, x]));
  const built = await pool(list, 6, async (a) => {
    const n = a.n;
    const q = encodeURIComponent(n);
    const row = {
      name: n, slug: slugify(n), roots: a.roots ?? "", base: a.base ?? "", feat: Boolean(a.feat), img: "", release: null as Release | null,
      links: {} as Record<string, string>, social: a.so ?? {}, genre: a.g ?? "gospel", glabel: a.gl ?? "Gospel", em: Boolean(a.em),
    };
    if (a.apple) {
      const j = await getJson<{ results?: ItunesResult[] }>(`https://itunes.apple.com/lookup?id=${a.apple}&entity=album&sort=recent&limit=5&country=us`);
      const res = j?.results ?? [];
      if (res.length) {
        row.links.apple = (res[0]!.artistLinkUrl ?? "").split("?")[0]!;
        const al = res.slice(1).sort((x, y) => y.releaseDate.localeCompare(x.releaseDate));
        const x = al[0];
        if (x) row.release = {
          title: x.collectionName.replace(/ - (Single|EP)$/, ""), type: x.collectionName.includes(" - Single") ? "Single" : x.collectionName.includes(" - EP") ? "EP" : "Album",
          date: x.releaseDate.slice(0, 10), art: x.artworkUrl100.replace("100x100bb", "600x600bb"), apple: x.collectionViewUrl.split("?")[0]!,
        };
      }
    }
    if (!a.nodz) {
      const j = await getJson<{ data?: { name: string; link: string; picture_xl?: string }[] }>(`https://api.deezer.com/search/artist?q=${q}&limit=5`);
      const d = j?.data?.find((x) => x.name.trim().toLowerCase() === n.toLowerCase());
      if (d) { row.links.deezer = d.link; if (d.picture_xl && !d.picture_xl.includes("/artist//")) row.img = d.picture_xl; }
    }
    row.links.spotify = a.sp ? `https://open.spotify.com/artist/${a.sp}` : `https://open.spotify.com/search/${q}`;
    if (a.yt?.length) row.links.youtube = `https://www.youtube.com/channel/${a.yt[0]}`;
    row.links.audiomack = `https://audiomack.com/search?q=${q}`;
    row.links.boomplay = `https://www.boomplay.com/search/default/${q}`;
    const was = prev.get(n);
    if (was) {
      if (!row.release && was.release) row.release = was.release;
      if (!row.links.apple && was.links?.apple) row.links.apple = was.links.apple;
      if (!row.links.deezer && was.links?.deezer) { row.links.deezer = was.links.deezer; if (!row.img && was.img) row.img = was.img; }
    }
    if (!row.img && row.release) row.img = row.release.art;
    const videos: Video[] = [];
    for (const [pid, ptitle] of Object.entries(a.pin ?? {})) {
      if (seenV.has(pid)) continue;
      seenV.add(pid);
      videos.push({ id: pid, title: ptitle, artist: n, slug: row.slug, t: await pinnedDate(pid), pin: 1 });
    }
    for (const ch of a.yt ?? []) {
      for (const v of await channelVideos(ch)) {
        if (/#shorts?\b/i.test(v.title) || seenV.has(v.id)) continue;
        seenV.add(v.id);
        if (SKIP.test(v.title) || !KEEP.test(v.title)) continue;
        videos.push({ ...v, artist: n, slug: row.slug });
      }
    }
    if (a.img) row.img = a.img;
    stat[n] = { apple: Boolean(row.links.apple), deezer: Boolean(row.links.deezer), img: Boolean(row.img), videos: videos.length };
    return { row, videos };
  });
  const all = built.flatMap((b) => b.videos).sort((x, y) => (y.pin ?? 0) - (x.pin ?? 0) || y.t - x.t);
  const per: Record<string, number> = {};
  const videos = all.filter((v) => { if (v.pin) return true; per[v.slug] = (per[v.slug] ?? 0) + 1; return per[v.slug]! <= 6; }).slice(0, 120);
  return { artists: built.map((b) => b.row), videos, stat, updated: Math.floor(Date.now() / 1000) };
}
