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
