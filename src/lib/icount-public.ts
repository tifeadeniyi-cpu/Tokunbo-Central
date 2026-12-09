// The public iCount form and figures (/i-count/, WordPress snippet 17 + safeguards snippet 52).
// Answers go into icount.responses (the admin portal's iCount store). Public figures come only from the release staff
// publish in the portal (icount.snapshots), reshaped to what the WordPress page script expects. Withdrawals become a
// verified request that the iCount cron removes within minutes.
import { createCipheriv, createHash, randomBytes } from "node:crypto";
import { sql } from "@/lib/db";
import type { Artifact } from "@/lib/admin/icount";
import GEO from "./icount-geo.json";

const CEN = GEO.centroids as unknown as Record<string, [number, number]>;
export const IC_CODES = new Set(GEO.codes);
export const IC_AFRICA = new Set(GEO.africa);
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function icountStats() {
  const [s] = (await sql`select artifact, published_at from icount.snapshots where state = 'published' order by published_at desc limit 1`) as { artifact: Artifact; published_at: string }[];
  const a = s?.artifact;
  const countries = (a?.countries.rows ?? []).filter((c) => /^[A-Z]{2}$/.test(c.key)).map((c) => ({ c: c.key, n: c.n }));
  const roots = (a?.roots.rows ?? []).filter((c) => /^[A-Z]{2}$/.test(c.key)).map((c) => ({ c: c.key, n: c.n }));
  const conn: Record<string, number> = {};
  for (const c of a?.conn.rows ?? []) if (c.key !== "_") conn[c.key] = c.n;
  const cities = (a?.cities ?? []).flatMap((g) => g.cells.rows.filter((x) => !x.key.endsWith(":")).map((x) => ({ c: g.country, city: x.label, region: "", lat: CEN[g.country]?.[0] ?? 0, lon: CEN[g.country]?.[1] ?? 0, n: x.n })));
  const pins = countries.filter((c) => CEN[c.c]).map((c) => ({ c: c.c, city: "", region: "", lat: CEN[c.c]![0], lon: CEN[c.c]![1], n: c.n }));
  const total = a?.total ?? 0;
  const shown = countries.reduce((t, c) => t + c.n, 0);
  return {
    pins, cities: [], n_cities: cities.length, total, countries, other: Math.max(0, total - shown), n_countries: countries.length,
    flows: [], careers: [], n_career: 0, origins: [], roots: roots.slice(0, 15), n_roots: roots.length, conn, min: a?.min_group ?? 10,
    updated: s ? Math.floor(new Date(s.published_at).getTime() / 1000) : 0, release: !!s,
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
