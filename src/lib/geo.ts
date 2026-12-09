// Place lookups (WordPress snippet 131 "Location awareness", tcgeo_osm / tcgeo_from_osm): OpenStreetMap Nominatim.
import { createHash } from "node:crypto";
import { sql } from "@/lib/db";

export type Geo = { ci: string; rg: string; rc: string; co: string; cc: string; la: number; lo: number };
type OsmPlace = { lat?: string; lon?: string; address?: Record<string, string> };

export async function osm(args: Record<string, string | number>, path = "search"): Promise<OsmPlace[] | OsmPlace | null> {
  const u = new URL(`https://nominatim.openstreetmap.org/${path}`);
  for (const [k, v] of Object.entries({ format: "jsonv2", addressdetails: 1, ...args })) u.searchParams.set(k, String(v));
  try {
    const r = await fetch(u, { headers: { "User-Agent": "TokunboCentral/1.0 (info@tokunbocentral.com)", "Accept-Language": "en" }, signal: AbortSignal.timeout(8000), cache: "no-store" });
    return r.ok ? ((await r.json()) as OsmPlace[] | OsmPlace) : null;
  } catch {
    return null;
  }
}

export function fromOsm(x: OsmPlace): Geo {
  const a = x.address ?? {};
  const ci = ["city", "town", "village", "suburb", "municipality", "county"].map((k) => a[k]).find(Boolean) ?? "";
  const cc = (a.country_code ?? "").toUpperCase();
  return { ci, rg: a.state ?? "", rc: (a["ISO3166-2-lvl4"] ?? "").replace(/^[A-Z]{2}-/, ""), co: cc === "US" ? "United States" : cc === "GB" ? "United Kingdom" : (a.country ?? ""), cc, la: Number(x.lat), lo: Number(x.lon) };
}

/** Settlement search, cached for 30 days per query (same as WordPress /tc/v1/geo/find). */
export async function geoFind(q: string): Promise<Geo[]> {
  const key = `geo:find:${createHash("md5").update(q.toLowerCase()).digest("hex")}`;
  const hit = (await sql`select data from feed_cache where key = ${key} and updated_at > now() - interval '30 days'`) as { data: Geo[] }[];
  if (hit[0]) return hit[0].data;
  const j = await osm({ q, limit: 6, featureType: "settlement" });
  const out: Geo[] = [], seen = new Set<string>();
  for (const x of Array.isArray(j) ? j : []) {
    if (!x.lat) continue;
    const g = fromOsm(x);
    if (!g.ci && !g.rg) continue;
    const k = `${g.ci}|${g.rg}|${g.cc}`;
    if (seen.has(k)) continue;
    seen.add(k); out.push(g);
  }
  if (j) await sql`insert into feed_cache (key, data, updated_at) values (${key}, ${JSON.stringify(out)}::jsonb, now()) on conflict (key) do update set data = excluded.data, updated_at = now()`;
  return out;
}

/* ---------- visitor location (WordPress /tc/v1/geo) ---------- */
export type Loc = Geo & { cur?: string };
const fixCo = (g: Loc) => (g.cc === "US" ? { ...g, co: "United States" } : g.cc === "GB" ? { ...g, co: "United Kingdom" } : g);

/** Approximate location from the request. Vercel adds the visitor's city to every request, so no outside lookup is
    needed there; elsewhere it falls back to ipwho.is like WordPress did (cached per hashed address, never stored raw). */
export async function ipGeo(h: Headers): Promise<Loc | null> {
  const la = Number(h.get("x-vercel-ip-latitude")), lo = Number(h.get("x-vercel-ip-longitude")), cc = (h.get("x-vercel-ip-country") ?? "").toUpperCase();
  if (cc && (la || lo)) {
    const dec = (s: string | null) => { try { return decodeURIComponent(s ?? ""); } catch { return s ?? ""; } };
    let co = cc;
    try { co = new Intl.DisplayNames(["en"], { type: "region" }).of(cc) ?? cc; } catch { /* keep the code */ }
    return fixCo({ ci: dec(h.get("x-vercel-ip-city")), rg: "", rc: (h.get("x-vercel-ip-country-region") ?? "").toUpperCase(), co, cc, la, lo });
  }
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0]!.trim() || h.get("x-real-ip") || "";
  if (!ip || /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1|fc|fd|fe80)/i.test(ip)) return null;
  const key = `geo:ip:${createHash("sha256").update(ip + (process.env.BETTER_AUTH_SECRET ?? "")).digest("hex").slice(0, 32)}`;
  const hit = (await sql`select data from feed_cache where key = ${key} and updated_at > now() - interval '7 days'`) as { data: Loc | Record<string, never> }[];
  if (hit[0]) return "cc" in hit[0].data ? (hit[0].data as Loc) : null;
  let out: Loc | null = null;
  try {
    const r = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, { signal: AbortSignal.timeout(4000), cache: "no-store" });
    const j = (await r.json()) as { success?: boolean; city: string; region: string; region_code?: string; country: string; country_code: string; latitude: number; longitude: number; currency?: { code?: string } };
    if (j.success) out = fixCo({ ci: j.city, rg: j.region, rc: j.region_code ?? "", co: j.country, cc: j.country_code.toUpperCase(), la: j.latitude, lo: j.longitude, cur: j.currency?.code ?? "" });
  } catch { /* lookup failed */ }
  await sql`insert into feed_cache (key, data, updated_at) values (${key}, ${JSON.stringify(out ?? {})}::jsonb, now() - (case when ${!out} then interval '7 days' - interval '1 hour' else interval '0' end))
    on conflict (key) do update set data = excluded.data, updated_at = excluded.updated_at`;
  return out;
}

/** Names the place at a browser-supplied position (rounded to about 100 m), cached for 30 days. */
export async function reverseGeo(lat: number, lon: number): Promise<Loc> {
  const la = Math.round(lat * 1000) / 1000, lo = Math.round(lon * 1000) / 1000;
  const key = `geo:rev:${la},${lo}`;
  const hit = (await sql`select data from feed_cache where key = ${key} and updated_at > now() - interval '30 days'`) as { data: Loc }[];
  if (hit[0]) return hit[0].data;
  const j = await osm({ lat: la, lon: lo, zoom: 10 }, "reverse");
  const g: Loc = j && !Array.isArray(j) && j.lat ? { ...fromOsm(j), la, lo } : { ci: "", rg: "", rc: "", co: "", cc: "", la, lo };
  await sql`insert into feed_cache (key, data, updated_at) values (${key}, ${JSON.stringify(g)}::jsonb, now()) on conflict (key) do update set data = excluded.data, updated_at = now()`;
  return g;
}

/* ---------- places queue for job locations (tcgeo_place / tcgeo_geocode) ---------- */

/** Geocodes up to `max` queued places, one a second (Nominatim's limit). Run from an hourly cron. */
export async function geocodeQueue(max = 20) {
  await sql`insert into geo_places (key) select distinct lower(regexp_replace(concat_ws(', ', nullif(city, ''), nullif(region, ''), nullif(country, '')), '\s+', ' ', 'g'))
    from public_jobs where coalesce(work_arrangement, '') <> 'remote' and coalesce(city, region, '') <> '' on conflict do nothing`;
  const q = (await sql`select key from geo_places where looked_at is null order by created_at limit ${max}`) as { key: string }[];
  let n = 0;
  for (const { key } of q) {
    const j = await osm({ q: key, limit: 1 });
    const x = Array.isArray(j) ? j[0] : null;
    await sql`update geo_places set lat = ${x?.lat ? Math.round(Number(x.lat) * 1e4) / 1e4 : null}, lon = ${x?.lon ? Math.round(Number(x.lon) * 1e4) / 1e4 : null}, looked_at = now() where key = ${key}`;
    n++;
    if (n < q.length) await new Promise((r) => setTimeout(r, 1100));
  }
  if (n) await sql`delete from feed_cache where key like 'geo:near:%'`;
  return n;
}

/* ---------- what is near a point (tcgeo_near) ---------- */
export type NearItem = { t: string; u: string; img: string; m: string; ci: string; d: number | null };
export type NearResult = { biz: NearItem[]; church: NearItem[]; mosque: NearItem[]; events: NearItem[]; jobs: NearItem[]; n: Record<string, number> };

function km(a: number, b: number, c: number, d: number) {
  const r = Math.PI / 180, x = Math.sin(((c - a) * r) / 2), y = Math.sin(((d - b) * r) / 2);
  return 12742 * Math.asin(Math.min(1, Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y)));
}
const r1 = (d: number) => Math.round(d * 10) / 10;

export async function nearby(la: number, lo: number, o: { cc: string; rg: string; rc: string; ci: string; q: string }): Promise<NearResult> {
  const key = `geo:near:${createHash("md5").update([la.toFixed(1), lo.toFixed(1), o.cc, o.rg, o.rc, o.ci, o.q.toLowerCase()].join("|")).digest("hex")}`;
  const hit = (await sql`select data from feed_cache where key = ${key} and updated_at > now() - interval '30 minutes'`) as { data: NearResult }[];
  if (hit[0]) return hit[0].data;
  const words = o.q.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
  const has = (hay: string) => words.every((w) => hay.toLowerCase().includes(w));
  const res: NearResult = { biz: [], church: [], mosque: [], events: [], jobs: [], n: {} };

  const ls = (await sql`select l.directory::text dir, l.name, l.path, l.category, l.city, l.blurb, l.lat, l.lon,
      coalesce(m.source_url, (select mm.source_url from media mm where mm.attached_to = l.wp_id order by mm.wp_id limit 1)) img
    from public_listings l left join media m on m.wp_id = l.featured_media_wp where l.lat is not null and l.lon is not null`) as { dir: string; name: string; path: string; category: string; city: string; blurb: string; lat: number; lon: number; img: string | null }[];
  for (const [k, dir] of [["biz", "business"], ["church", "church"], ["mosque", "mosque"]] as const) {
    let n80 = 0;
    const rows: NearItem[] = [];
    for (const x of ls) {
      if (x.dir !== dir || (words.length && !has(`${x.name} ${x.category} ${x.blurb} ${x.city}`))) continue;
      const d = km(la, lo, x.lat, x.lon);
      if (d <= 80) n80++;
      if (d <= 500) rows.push({ t: x.name, u: x.path, img: x.img ?? "", m: x.category ?? "", ci: (x.city ?? "").trim(), d: r1(d) });
    }
    rows.sort((a, b) => a.d! - b.d!);
    res[k] = rows.slice(0, 8);
    res.n[k] = n80;
  }

  const ev = (await sql`select e.title, e.path, e.image_url, e.starts_at, e.timezone, v.city, v.state, v.lat, v.lon
    from public_events e left join venues v on v.wp_id = e.venue_wp_id
    where coalesce(e.ends_at, e.starts_at) >= now() order by e.starts_at limit 400`) as { title: string; path: string; image_url: string | null; starts_at: string; timezone: string; city: string | null; state: string | null; lat: number | null; lon: number | null }[];
  const evs: NearItem[] = [];
  let ne = 0;
  for (const e of ev) {
    const d = e.lat != null && e.lon != null ? km(la, lo, e.lat, e.lon) : null;
    const city = e.city ?? "", reg = e.state ?? "";
    let score: number | null = null;
    if (d !== null && d <= 250) score = d;
    else if (d === null && o.ci && city.toLowerCase() === o.ci.toLowerCase()) score = 5;
    else if (reg && ((o.rg && reg.toLowerCase() === o.rg.toLowerCase()) || (o.rc && reg.toLowerCase() === o.rc.toLowerCase())) && (d === null || d <= 600)) score = 300;
    if (score === null || (words.length && !has(`${e.title} ${city}`))) continue;
    if (score <= 250) ne++;
    let m = "";
    try { m = new Date(e.starts_at).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: e.timezone || "America/Chicago" }); } catch { m = new Date(e.starts_at).toDateString().slice(0, 10); }
    evs.push({ t: e.title, u: e.path, img: e.image_url ?? "", m, ci: [city, reg].filter(Boolean).join(", "), d: d === null ? null : r1(d) });
    if (evs.length >= 8) break;
  }
  res.events = evs;
  res.n.events = ne;

  const jobs = (await sql`select j.title, j.slug, j.id::text, j.company_name, j.city, j.region, j.country, j.work_arrangement, p.lat, p.lon
    from public_jobs j left join geo_places p on p.key = lower(regexp_replace(concat_ws(', ', nullif(j.city, ''), nullif(j.region, ''), nullif(j.country, '')), '\s+', ' ', 'g'))
    limit 300`) as { title: string; slug: string; id: string; company_name: string | null; city: string | null; region: string | null; country: string | null; work_arrangement: string | null; lat: number | null; lon: number | null }[];
  const jl: (NearItem & { r: number })[] = [];
  let nj = 0;
  for (const j of jobs) {
    const loc = [j.city, j.region, j.country].filter(Boolean).join(", ");
    const remote = j.work_arrangement === "remote" || /remote/i.test(loc);
    const d = !remote && j.lat != null && j.lon != null ? km(la, lo, j.lat, j.lon) : null;
    const L = loc.toLowerCase();
    const local = (d !== null && d <= 100) || (d === null && !!loc && ((!!o.ci && L.includes(o.ci.toLowerCase())) || (!!o.rg && L.includes(o.rg.toLowerCase())) || (!!o.rc && new RegExp(`\\b${o.rc.replace(/[^A-Za-z0-9]/g, "")}\\b`).test(loc))));
    if ((!local && !remote) || (words.length && !j.title.toLowerCase().includes(words.join(" ")))) continue;
    if (local) nj++;
    jl.push({ t: j.title, u: `/job/${j.slug || j.id}/`, img: "", m: j.company_name ?? "", ci: remote ? "Remote" : loc, d: d === null ? null : r1(d), r: remote ? 1 : 0 });
  }
  jl.sort((a, b) => a.r - b.r);
  res.jobs = jl.slice(0, 8).map(({ r: _r, ...x }) => x);
  res.n.jobs = nj;

  await sql`insert into feed_cache (key, data, updated_at) values (${key}, ${JSON.stringify(res)}::jsonb, now()) on conflict (key) do update set data = excluded.data, updated_at = now()`;
  return res;
}
