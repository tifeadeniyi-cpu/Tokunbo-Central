// The public iCount form and figures (/i-count/, WordPress snippet 17 + safeguards snippet 52).
// Answers go into icount.responses (the admin portal's iCount store). Public figures are live, as on WordPress, in the
// shape the WordPress page script expects. Withdrawals become a verified request that the iCount cron removes within minutes.
import { createCipheriv, createHash, randomBytes } from "node:crypto";
import { sql } from "@/lib/db";
import GEO from "./icount-geo.json";

const CEN = GEO.centroids as unknown as Record<string, [number, number]>;
export const IC_CODES = new Set(GEO.codes);
export const IC_AFRICA = new Set(GEO.africa);
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");

type Row = { live: string; region: string; city: string; roots: string; conn: string; career: string | null; lat: number | null; lon: number | null;
  ocountry: string; ocity: string; olat: number | null; olon: number | null };
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Live public figures, computed the way WordPress snippet 17 did (no release step): everyone counted and not withdrawn.
 *  Cities and journeys are shown at city level (no names or exact places are ever stored); careers only once at least
 *  `min` people share one. Cached 5 minutes by the route. */
export async function icountStats() {
  const rows = (await sql`select live, region, city, roots, conn, career, lat::float8 lat, lon::float8 lon, ocountry, ocity, olat::float8 olat, olon::float8 olon
    from icount.responses where withdrawn_at is null and coalesce(disposition, 'eligible') = 'eligible'`) as Row[];
  const [last] = (await sql`select max(created_at) at from icount.responses`) as { at: string | null }[];
  const MIN = 10;
  const tally = <K,>(list: K[]) => { const m = new Map<K, number>(); for (const k of list) m.set(k, (m.get(k) ?? 0) + 1); return m; };
  const live = rows.filter((r) => /^[A-Z]{2}$/.test(r.live));
  const countries = [...tally(live.map((r) => r.live))].map(([c, n]) => ({ c, n })).sort((a, b) => b.n - a.n);

  // Cities: grouped by country + city; a member without coordinates joins their city's coordinates if anyone has them.
  const cityMap = new Map<string, { c: string; city: string; region: string; lat: number | null; lon: number | null; n: number }>();
  for (const r of live) {
    if (!r.city) continue;
    const k = `${r.live}|${r.city.toLowerCase()}`;
    const g = cityMap.get(k) ?? { c: r.live, city: r.city, region: r.region, lat: null, lon: null, n: 0 };
    g.n++; if (r.lat != null && g.lat == null) { g.lat = r2(r.lat); g.lon = r2(r.lon!); } if (!g.region && r.region) g.region = r.region;
    cityMap.set(k, g);
  }
  const cities = [...cityMap.values()].map((g) => ({ ...g, lat: g.lat ?? CEN[g.c]?.[0] ?? null, lon: g.lon ?? CEN[g.c]?.[1] ?? null }))
    .filter((g) => g.lat != null) as { c: string; city: string; region: string; lat: number; lon: number; n: number }[];
  cities.sort((a, b) => b.n - a.n);
  const inCities = new Set(live.filter((r) => r.city).map((r) => r.live));
  const pins = [...cities, ...countries.filter((c) => !inCities.has(c.c) && CEN[c.c]).map((c) => ({ c: c.c, city: "", region: "", lat: CEN[c.c]![0], lon: CEN[c.c]![1], n: c.n }))];

  // Hometowns and journeys (hometown -> where they live now).
  const withHome = live.filter((r) => /^[A-Z]{2}$/.test(r.ocountry) && r.olat != null && r.olon != null);
  const oMap = new Map<string, { c: string; city: string; lat: number; lon: number; n: number }>();
  const fMap = new Map<string, { oc: string; ocity: string; ola: number; olo: number; c: string; city: string; la: number; lo: number; n: number }>();
  for (const r of withHome) {
    const ok = `${r.ocountry}|${r.ocity.toLowerCase()}`;
    const o = oMap.get(ok) ?? { c: r.ocountry, city: r.ocity, lat: r2(r.olat!), lon: r2(r.olon!), n: 0 };
    o.n++; oMap.set(ok, o);
    const dest = cityMap.get(`${r.live}|${r.city.toLowerCase()}`);
    const la = r.lat ?? dest?.lat ?? CEN[r.live]?.[0], lo = r.lon ?? dest?.lon ?? CEN[r.live]?.[1];
    if (la == null || lo == null) continue;
    const fk = `${ok}>${r.live}|${r.city.toLowerCase()}`;
    const f = fMap.get(fk) ?? { oc: r.ocountry, ocity: r.ocity, ola: o.lat, olo: o.lon, c: r.live, city: r.city, la: r2(la), lo: r2(lo), n: 0 };
    f.n++; fMap.set(fk, f);
  }
  const roots = [...tally(rows.map((r) => r.roots).filter((c) => /^[A-Z]{2}$/.test(c)))].map(([c, n]) => ({ c, n })).sort((a, b) => b.n - a.n);
  const conn: Record<string, number> = {};
  for (const [k, n] of tally(rows.map((r) => r.conn).filter(Boolean))) conn[k] = n;
  const careerRows = rows.map((r) => (r.career ?? "").trim()).filter(Boolean);
  const careers = [...tally(careerRows.map((c) => c.toLowerCase()))].filter(([, n]) => n >= MIN)
    .map(([k, n]) => ({ career: careerRows.find((c) => c.toLowerCase() === k)!, n })).sort((a, b) => b.n - a.n);
  const total = rows.length;
  return {
    pins, cities, n_cities: cities.length, total, countries, other: Math.max(0, total - countries.reduce((t, c) => t + c.n, 0)), n_countries: countries.length,
    flows: [...fMap.values()], careers, n_career: careerRows.length, origins: [...oMap.values()].sort((a, b) => b.n - a.n),
    roots: roots.slice(0, 15), n_roots: roots.length, conn, min: MIN,
    updated: last?.at ? Math.floor(new Date(last.at).getTime() / 1000) : 0, release: true,
  };
}

function key() {
  return createHash("sha256").update(`${process.env.BETTER_AUTH_SECRET ?? ""}|tc-icount`).digest();
}
export function encEmail(email: string) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(email, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString("base64");
}

/** Withdrawal code from the form, normalised like WordPress: ABCDE-12345. */
export const normCode = (c: string) => c.toUpperCase().replace(/[^A-Z0-9-]/g, "");
export function newCode() {
  const h = randomBytes(5).toString("hex").toUpperCase().slice(0, 10);
  return `${h.slice(0, 5)}-${h.slice(5)}`;
}
