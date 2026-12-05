import "server-only";
import { sql } from "@/lib/db";
import { decodeEntities, getText, pool } from "@/lib/feeds/http";

// Ported from the WordPress snippet "TC: Media page layout": Trending on YouTube (public channel pages, ranked by
// real view counts) and Trending African Movies (Netflix Top 10, Silverbird and Nu Metro listings).
// Results go to feed_cache 'yt' and 'mv' in the same shapes WordPress stored (tcmd_yt, tcmd_mv2);
// working state (channel ids, per-channel videos, genre lookups) lives in feed_cache 'yt_state' and 'mv_state'.

async function getState<T>(key: string, empty: T): Promise<T> {
  const [r] = (await sql`select data from feed_cache where key = ${key}`) as { data: T }[];
  return r?.data ?? empty;
}
async function putFeed(key: string, data: unknown) {
  await sql`insert into feed_cache (key, data, updated_at) values (${key}, ${JSON.stringify(data)}::jsonb, now())
    on conflict (key) do update set data = excluded.data, updated_at = now()`;
}
export async function readFeed<T>(key: string) {
  const [r] = (await sql`select data from feed_cache where key = ${key}`) as { data: T }[];
  return r?.data ?? null;
}

/* ---------- Trending on YouTube ---------- */

export const YT_CHANNELS: Record<string, string[]> = {
  music: ["burnaboy", "wizkidayo", "davido", "asakemusic", "heisrema", "tiwasavage", "ayrastarr", "temsbaby", "diamondplatnumz", "sarkodie", "blacksherif", "mavinrecords", "olamide", "tylaa", "kizzdaniel", "omahlay", "fireboydml", "yemialade", "mosesbliss", "nathanielbassey"],
  news: ["bbcnewsafrica", "channelstv", "africanews", "arisetv", "tvcnewsnigeria", "citinewsroom", "ntvkenya", "sabcnews", "joynews", "citizentvkenya"],
  comedy: ["markangelcomedy", "brodashaggi", "mrfunny1", "ibakatv", "yorubaplustv", "nollywoodpicturestv", "rok_tv", "officialtaaooma", "kieskieofficial", "lasisielenu"],
  food: ["sisiyemmie", "flochinyere", "allnigerianrecipes", "kikifoodies", "nigerianlazychef", "zeelicious", "mymotherskitchen", "chefnorah"],
};
export const YT_GROUPS: [string, string][] = [["all", "All"], ["music", "Music"], ["news", "News"], ["comedy", "Comedy & Nollywood"], ["food", "Food & Lifestyle"]];

export type YtVideo = { id: string; t: string; ch: string; vt: string; v: number; ts: number; age: string; g: string };
type YtState = { ids: Record<string, { id: string; g: string; fail?: number }>; store: Record<string, { ch?: string; vids?: Omit<YtVideo, "g">[]; at: number; g: string }> };

const now = () => Math.floor(Date.now() / 1000);
function ytNum(s: string) {
  const m = /([\d.,]+)\s*([KMB]?)/i.exec(s);
  if (!m) return 0;
  const n = Number(m[1]!.replace(/,/g, ""));
  const u = m[2]!.toUpperCase();
  return Math.round(n * (u === "K" ? 1e3 : u === "M" ? 1e6 : u === "B" ? 1e9 : 1));
}
function ytAge(s: string) {
  const m = /(\d+)\s*(second|minute|hour|day|week|month|year)/i.exec(s);
  const mul: Record<string, number> = { second: 1, minute: 60, hour: 3600, day: 86400, week: 604800, month: 2592000, year: 31536000 };
  return m ? Number(m[1]) * mul[m[2]!.toLowerCase()]! : 0;
}
function walk(n: unknown, out: Record<string, unknown>[]) {
  if (!n || typeof n !== "object") return;
  const o = n as Record<string, unknown>;
  if (o.lockupViewModel && typeof o.lockupViewModel === "object") out.push(o.lockupViewModel as Record<string, unknown>);
  for (const v of Object.values(o)) if (v && typeof v === "object") walk(v, out);
}

async function ytChannel(cid: string) {
  const x = await getText(`https://www.youtube.com/channel/${cid}/videos`, 9000);
  const m = x ? /var ytInitialData = (\{.*?\});<\/script>/s.exec(x) : null;
  if (!m) return null;
  let j: Record<string, unknown>;
  try { j = JSON.parse(m[1]!); } catch { return null; }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const chan: string = (j as any)?.metadata?.channelMetadataRenderer?.title ?? "";
  const l: Record<string, unknown>[] = [];
  walk(j, l);
  const vids: Omit<YtVideo, "g">[] = [];
  const seen = new Set<string>();
  for (const v of l) {
    const id = String(v.contentId ?? "");
    if (!/^[\w-]{11}$/.test(id) || seen.has(id)) continue;
    seen.add(id);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const md = (v as any)?.metadata?.lockupMetadataViewModel ?? {};
    const title: string = md?.title?.content ?? "";
    let vt = "", vl = "", at = "";
    for (const row of md?.metadata?.contentMetadataViewModel?.metadataRows ?? []) {
      for (const p of row?.metadataParts ?? []) {
        const text: string | undefined = p?.text?.content;
        if (!text) continue;
        const label: string = p.accessibilityLabel ?? text;
        if (/views?$/i.test(label)) { vl = label; vt = /views?$/i.test(text) ? text : `${text} views`; }
        else if (/ago$/i.test(label)) at = label;
      }
    }
    if (!title || !vt || !at) continue;
    vids.push({ id, t: title, ch: chan, vt, v: ytNum(vl.replace(/\s*thousand/i, "K").replace(/\s*million/i, "M").replace(/\s*billion/i, "B")), ts: now() - ytAge(at), age: at });
    if (vids.length >= 15) break;
  }
  return { ch: chan, vids, at: now() };
}

/** Refreshes the stalest channels (a few per run, like the hourly WordPress job) and rebuilds the ranking. */
export async function buildYoutube(perRun = 10) {
  const st = await getState<YtState>("yt_state", { ids: {}, store: {} });
  let tries = 0;
  const toResolve: [string, string][] = [];
  for (const [g, list] of Object.entries(YT_CHANNELS)) for (const h of list) {
    const c = st.ids[h];
    if (c && (c.id || now() - (c.fail ?? 0) < 7 * 86400)) continue;
    if (++tries > 14) break;
    toResolve.push([h, g]);
  }
  await pool(toResolve, 4, async ([h, g]) => {
    const x = await getText(`https://www.youtube.com/@${encodeURIComponent(h)}`, 9000);
    const cid = x ? (/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/.exec(x)?.[1] ?? /"externalId":"(UC[\w-]{22})"/.exec(x)?.[1] ?? "") : "";
    st.ids[h] = cid ? { id: cid, g } : { id: "", g, fail: now() };
  });
  const todo = Object.entries(st.ids).filter(([, c]) => c.id).sort(([a], [b]) => (st.store[a]?.at ?? 0) - (st.store[b]?.at ?? 0)).slice(0, perRun);
  await pool(todo, 4, async ([h, c]) => {
    const r = await ytChannel(c.id);
    st.store[h] = r ? { ...r, g: c.g } : { ...(st.store[h] ?? {}), at: now(), g: c.g };
  });
  await putFeed("yt_state", st);
  const cut = 30 * 86400;
  const all: YtVideo[] = [];
  let ok = 0;
  for (const [h, s] of Object.entries(st.store)) {
    if (!s.vids?.length || !st.ids[h]?.id) continue;
    ok++;
    for (const v of s.vids) if (now() - v.ts <= cut) all.push({ ...v, g: s.g });
  }
  all.sort((a, b) => b.v - a.v);
  const per: Record<string, number> = {};
  const videos = all.filter((x) => (per[x.ch] = (per[x.ch] ?? 0) + 1) <= 3).slice(0, 60);
  const d = { videos, channels: ok, updated: now() };
  if (videos.length) await putFeed("yt", d);
  return d;
}

/* ---------- Trending African Movies ---------- */

export const MV_MARKETS: Record<string, { l: string; nf: string; cin: string[] | "numetro"; src: string; home: string }> = {
  nigeria: { l: "Nigeria", nf: "ng", cin: ["galleria", "ikeja", "jabi", "sec-abuja"], src: "Silverbird Cinemas, Lagos & Abuja", home: "https://silverbirdcinemas.com/" },
  "south-africa": { l: "South Africa", nf: "za", cin: "numetro", src: "Nu Metro, South Africa", home: "https://numetro.co.za/now-showing/" },
  ghana: { l: "Ghana", nf: "", cin: ["accra", "westhills"], src: "Silverbird Cinemas, Accra", home: "https://silverbirdcinemas.com/cinema/accra/" },
};

export type NfItem = { r: number; id: string; t: string; img: string; logo: string; w: number; g?: string };
export type CinItem = { t: string; u: string; img: string; rt: number; g: string };
export type SoonItem = CinItem & { rd: number; mk: string };
export type Movies = { m: Record<string, { nf: { week: string; items: NfItem[] } | null; cin: CinItem[] | null; cin_t: number }>; soon?: SoonItem[]; soon_t?: number; t: number };
type MvState = { gc: Record<string, { g: string; t: number }>; nc: Record<string, { a: boolean; t: number }> };

const AFRICAN_GENRES = /African|Nollywood|Nigerian|Ghanaian|Kenyan|Afrikaans|Ugandan|Tanzanian|Ethiopian|Egyptian|Moroccan/i;
const AFRICAN_TEXT = /\b(Afrikaans|isiZulu|Zulu|isiXhosa|Xhosa|Sesotho|Setswana|Tshivenda|Xitsonga|Sepedi|South Africa|South African|Johannesburg|Joburg|Jozi|Soweto|Cape Town|Cape Flats|Durban|Pretoria|Tshwane|Gqeberha|Bloemfontein|Karoo|Limpopo|KwaZulu|Mzansi|Nollywood|Nigeria|Nigerian|Lagos|Ghana|Ghanaian|Accra|Kenya|Nairobi)\b/;
const SB_AFRICAN = ["nollywood", "ghallywood", "kannywood", "kumawood", "african", "ghana", "nigerian"];
const plain = (h: string) => decodeEntities(h.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const curl = (u: string) => fetchText(u, "curl/8.4.0");
async function fetchText(u: string, ua?: string) {
  if (!ua) return (await getText(u, 20000)) ?? "";
  try {
    const r = await fetch(u, { headers: { "User-Agent": ua, "Accept-Language": "en-US,en;q=0.9" }, signal: AbortSignal.timeout(20000), cache: "no-store" });
    return r.ok ? await r.text() : "";
  } catch { return ""; }
}

async function netflix(slug: string) {
  const b = await curl(`https://www.netflix.com/tudum/top10/${slug}`);
  if (!b.includes("top10-cards")) return null;
  const out = { week: "", items: [] as NfItem[] };
  const wk = /data-uia="section-eyebrow-heading"[^>]*>[^<|]*\|\s*([0-9/]+\s*-\s*[0-9/]+)</.exec(b);
  if (wk) out.week = wk[1]!.trim();
  const weeks: Record<number, number> = {};
  const tb = /data-uia="top10-table"[\s\S]*?<\/table>/.exec(b);
  if (tb) for (const rw of tb[0].matchAll(/<span[^>]*>(\d{2})<\/span>[\s\S]*?<button[^>]*>([\s\S]*?)<\/button>[\s\S]*?top10-table-row-weeks"[^>]*>(\d+)</g)) weeks[Number(rw[1])] = Number(rw[3]);
  const s = b.indexOf('data-uia="top10-cards"');
  const ul = b.slice(s, b.indexOf("</ul>", s));
  for (const li of ul.split("<li data-entity-id=")) {
    const id = /"top10-[^"]*?-(\d+)"/.exec(li);
    const rk = /#(\d+) in [A-Za-z ]+<\/div>/.exec(li);
    if (!id || !rk) continue;
    const bg = /background-image:url\((https:\/\/[^)]+)\)/.exec(li);
    const lg = /data-uia="top10-card-logo"[^>]*><img src="([^"]+)" alt="([^"]*)"/.exec(li);
    const t = lg ? decodeEntities(lg[2]!) : "";
    if (!t) continue;
    const n = Number(rk[1]);
    out.items.push({ r: n, id: id[1]!, t, img: bg ? decodeEntities(bg[1]!) : "", logo: lg ? decodeEntities(lg[1]!) : "", w: weeks[n] ?? 0 });
  }
  out.items.sort((a, c) => a.r - c.r);
  return out.items.length >= 5 ? out : null;
}

async function nfGenres(id: string, cc: string, st: MvState, budget: { n: number }) {
  const c = st.gc[id];
  if (c && (c.g || now() - c.t < 86400)) return c.g;
  if (budget.n-- <= 0) return "";
  const b = await curl(`https://www.netflix.com/${cc}/title/${encodeURIComponent(id)}`);
  const m = />Genres<\/h4>\s*<span[^>]*>([^<]{2,300})<\/span>/.exec(b);
  const g = m ? decodeEntities(m[1]!) : "";
  st.gc[id] = { g, t: now() };
  return g;
}

const sbImg = (s: string) => s.replace(/-\d+x\d+(\.\w+)$/, "$1");
async function silverbird(slugs: string[]) {
  const out: CinItem[] = [];
  const seen = new Set<string>();
  let ok = false;
  for (const sl of slugs) {
    const b = await fetchText(`https://silverbirdcinemas.com/cinema/${sl}/`);
    if (!b) continue;
    ok = true;
    for (const a of b.split("<article").slice(1)) {
      const h = /<h4[^>]*><a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(a);
      if (!h) continue;
      const gm = [...a.matchAll(/\/genre\/([a-z0-9-]+)\/"[^>]*>([^<]+)</g)];
      const gs = gm.map((x) => x[1]!);
      if (!gs.includes("now-showing") || !gs.some((x) => SB_AFRICAN.includes(x))) continue;
      const t = plain(h[2]!);
      const k = t.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (seen.has(k)) continue;
      seen.add(k);
      const im = /<img[^>]+src="([^"]+)"/.exec(a);
      const rt = /(\d+)\s*hours?\s*(\d+)\s*minutes/.exec(a);
      const lab = gm.filter((x) => !["now-showing", "slider", "coming-soon"].includes(x[1]!)).map((x) => x[2]!.trim());
      out.push({ t, u: h[1]!, img: im ? sbImg(im[1]!) : "", rt: rt ? Number(rt[1]) * 60 + Number(rt[2]) : 0, g: lab.slice(0, 3).join(", ") });
    }
  }
  return ok ? out : null;
}

type NmMovie = { id?: string | number; title?: string; poster_file?: string; running_time?: number | string; genres?: string; release_date?: string; synopsis_short?: string; cast_secondary?: string };
async function numetro(st: MvState, budget: { n: number }) {
  let j: NmMovie[];
  try { j = JSON.parse(await fetchText("https://numetro.co.za/api/?movies=true")); } catch { return null; }
  if (!Array.isArray(j) || !j.length) return null;
  const out: CinItem[] = [];
  const seen = new Set<string>();
  for (const m of j) {
    if (!m.id || !m.title) continue;
    const id = String(m.id).replace(/\D/g, "");
    if (!st.nc[id]) {
      if (budget.n-- <= 0) continue;
      const d = await fetchText(`https://numetro.co.za/movie/${id}/`);
      if (!d) continue;
      let tx = plain(d);
      const p = tx.indexOf("Movie Information"), e = tx.indexOf("Confirm your date");
      tx = tx.slice(p < 0 ? 0 : p, e < 0 ? (p < 0 ? 0 : p) + 3000 : e);
      st.nc[id] = { a: AFRICAN_TEXT.test(tx), t: now() };
    }
    if (!st.nc[id]!.a) continue;
    const t = decodeEntities(String(m.title)).trim();
    const k = t.replace(/\b(screen ?x|4dx|imax|3d)\b/gi, "").toLowerCase().replace(/[^a-z0-9]/g, "");
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ t, u: `https://numetro.co.za/movie/${id}/`, img: String(m.poster_file ?? ""), rt: Number(m.running_time) || 0, g: String(m.genres ?? "") });
  }
  return out;
}

async function comingSoon() {
  const out: SoonItem[] = [];
  let got = false;
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  const t0 = Math.floor(today.getTime() / 1000);
  const ghCin = ["accra", "westhills", "kumasi"];
  const b = await fetchText("https://silverbirdcinemas.com/genre/coming-soon/");
  if (b) {
    got = true;
    for (const a of b.split("<article").slice(1)) {
      const h = /<h[2-4][^>]*><a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(a);
      if (!h) continue;
      const gm = [...a.matchAll(/\/genre\/([a-z0-9-]+)\/"[^>]*>([^<]+)</g)];
      if (!gm.some((x) => SB_AFRICAN.includes(x[1]!))) continue;
      const rl = /Release:<\/label>\s*<span>([^<]+)<\/span>/.exec(a);
      const rd = rl ? Math.floor((Date.parse(rl[1]!.trim()) || 0) / 1000) : 0;
      if (rd && rd < t0) continue;
      const cm = [...a.matchAll(/\/cinema\/([a-z0-9-]+)\//g)].map((x) => x[1]!);
      const gh = cm.some((c) => ghCin.includes(c)), ng = cm.some((c) => !ghCin.includes(c));
      const mk = [ng ? "Nigeria" : "", gh ? "Ghana" : ""].filter(Boolean).join(" & ");
      const im = /<img[^>]+src="([^"]+)"/.exec(a);
      const rt = /(\d+)\s*hours?\s*(\d+)\s*minutes/.exec(a);
      const lab = [...new Set(gm.filter((x) => !["now-showing", "slider", "coming-soon"].includes(x[1]!)).map((x) => x[2]!.trim()))];
      out.push({ t: plain(h[2]!), u: h[1]!, img: im ? sbImg(im[1]!) : "", rd, mk: mk || "Nigeria & Ghana", g: lab.slice(0, 3).join(", "), rt: rt ? Number(rt[1]) * 60 + Number(rt[2]) : 0 });
    }
  }
  try {
    const j = JSON.parse(await fetchText("https://numetro.co.za/api/?comingsoon=true")) as NmMovie[];
    if (Array.isArray(j)) {
      got = true;
      for (const m of j) {
        if (!m.id || !m.title) continue;
        if (!AFRICAN_TEXT.test(decodeEntities(`${m.title} ${m.synopsis_short ?? ""} ${m.cast_secondary ?? ""}`))) continue;
        const rd = m.release_date ? Math.floor((Date.parse(m.release_date) || 0) / 1000) : 0;
        if (rd && rd < t0) continue;
        out.push({ t: decodeEntities(String(m.title)).trim(), u: `https://numetro.co.za/movie/${String(m.id).replace(/\D/g, "")}/`, img: String(m.poster_file ?? ""), rd, mk: "South Africa", g: String(m.genres ?? ""), rt: Number(m.running_time) || 0 });
      }
    }
  } catch { /* Nu Metro unavailable */ }
  if (!got) return null;
  const seen = new Set<string>();
  const u = out.filter((x) => { const k = x.t.toLowerCase().replace(/[^a-z0-9]/g, ""); if (!k || seen.has(k)) return false; seen.add(k); return true; });
  u.sort((a, c) => (a.rd || Number.MAX_SAFE_INTEGER) - (c.rd || Number.MAX_SAFE_INTEGER));
  return u.slice(0, 24);
}

/** Twice-daily rebuild. Each part keeps its last good result when a source is unavailable. */
export async function buildMovies() {
  const d = (await readFeed<Movies>("mv")) ?? { m: {}, t: 0 };
  const st = await getState<MvState>("mv_state", { gc: {}, nc: {} });
  const budget = { n: 25 };
  for (const [slug, mk] of Object.entries(MV_MARKETS)) {
    const cur = d.m[slug] ?? { nf: null, cin: null, cin_t: 0 };
    if (mk.nf) {
      const x = await netflix(slug);
      if (x) {
        const keep: NfItem[] = [];
        for (const it of x.items) { const g = await nfGenres(it.id, mk.nf, st, budget); if (AFRICAN_GENRES.test(g)) keep.push({ ...it, g }); }
        cur.nf = { week: x.week, items: keep };
      }
    }
    const c = mk.cin === "numetro" ? await numetro(st, budget) : await silverbird(mk.cin);
    if (c) { cur.cin = c.slice(0, 14); cur.cin_t = now(); }
    d.m[slug] = cur;
  }
  const soon = await comingSoon();
  if (soon) { d.soon = soon; d.soon_t = now(); }
  d.t = now();
  await putFeed("mv_state", st);
  await putFeed("mv", d);
  return d;
}

export function mvWeek(w: string) {
  const m = /^(\d+)\/(\d+)\/(\d+)\s*-\s*(\d+)\/(\d+)\/(\d+)$/.exec(w);
  if (!m) return w;
  const a = new Date(Date.UTC(2000 + Number(m[3]), Number(m[1]) - 1, Number(m[2])));
  const b = new Date(Date.UTC(2000 + Number(m[6]), Number(m[4]) - 1, Number(m[5])));
  const f = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
  return `${f(a, { month: "short", day: "numeric" })} – ${a.getUTCMonth() === b.getUTCMonth() ? b.getUTCDate() : f(b, { month: "short", day: "numeric" })}, ${b.getUTCFullYear()}`;
}

/** Same wording as tcmd_ago. */
export function ago(t: number) {
  const d = now() - t;
  if (d < 3600) return `${Math.max(1, Math.floor(d / 60))} min ago`;
  if (d < 86400) { const h = Math.floor(d / 3600); return `${h} hour${h === 1 ? "" : "s"} ago`; }
  const n = Math.floor(d / 86400);
  if (n < 7) return `${n} day${n === 1 ? "" : "s"} ago`;
  const w = Math.floor(n / 7);
  if (n < 30) return `${w} week${w === 1 ? "" : "s"} ago`;
  return new Date(t * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
