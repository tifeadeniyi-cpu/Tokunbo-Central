import "server-only";
import { after } from "next/server";
import { sql } from "@/lib/db";

const building = new Set<string>();

/**
 * Serves the last good result and refreshes it in the background once it is older than `maxAgeS`,
 * like the WordPress option + transient pattern. With nothing cached yet, it builds (or seeds) right away.
 */
export async function cachedFeed<T extends object>(key: string, maxAgeS: number, build: () => Promise<T | null>, seed?: () => Promise<T | null>): Promise<T | null> {
  const rows = (await sql`select data, extract(epoch from now() - updated_at)::int age from feed_cache where key = ${key}`) as { data: T; age: number }[];
  const hit = rows[0];
  if (hit && hit.age < maxAgeS) return hit.data;
  const refresh = async () => {
    if (building.has(key)) return null;
    building.add(key);
    try {
      const d = await build();
      if (d) await sql`insert into feed_cache (key, data, updated_at) values (${key}, ${JSON.stringify(d)}::jsonb, now())
        on conflict (key) do update set data = excluded.data, updated_at = now()`;
      return d;
    } finally {
      building.delete(key);
    }
  };
  if (hit) {
    after(() => refresh().catch(() => null));
    return hit.data;
  }
  const first = (seed ? await seed().catch(() => null) : null) ?? (await refresh().catch(() => null));
  if (first && seed) await sql`insert into feed_cache (key, data, updated_at) values (${key}, ${JSON.stringify(first)}::jsonb, now() - interval '100 days')
    on conflict (key) do nothing`;
  return first;
}

/** Until WordPress is retired, the first fill can copy what the live site already has. */
export async function seedFromWordPress<T>(route: string): Promise<T | null> {
  const origin = process.env.WP_ORIGIN;
  if (!origin) return null;
  try {
    const r = await fetch(`${origin}/wp-json/tc/v1/${route}`, { signal: AbortSignal.timeout(10000), cache: "no-store" });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Rebuilds a feed now if it is older than `maxAgeS` (used by the hourly /api/cron/feeds/ so feeds stay fresh without visitors). */
export async function refreshFeed<T extends object>(key: string, maxAgeS: number, build: () => Promise<T | null>): Promise<"fresh" | "updated" | "failed"> {
  const [r] = (await sql`select extract(epoch from now() - updated_at)::int age from feed_cache where key = ${key}`) as { age: number }[];
  if (r && r.age < maxAgeS) return "fresh";
  const d = await build().catch(() => null);
  if (!d) return "failed";
  await sql`insert into feed_cache (key, data, updated_at) values (${key}, ${JSON.stringify(d)}::jsonb, now())
    on conflict (key) do update set data = excluded.data, updated_at = now()`;
  return "updated";
}
