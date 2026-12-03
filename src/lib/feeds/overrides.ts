import "server-only";
import { sql } from "@/lib/db";

type O = { item_key: string; hidden: boolean; title: string | null };
type Item = Record<string, unknown>;

/**
 * Applies the admin portal's feed decisions (feed_overrides): hidden items are left out and retitled items
 * show the new title. Item keys match src/lib/admin/content.ts: news and fashion articles by link,
 * music artists by slug, music videos as "yt:<id>".
 */
export async function applyFeedOverrides(feedKey: string, data: Record<string, unknown>) {
  const rows = (await sql`select item_key, hidden, title from feed_overrides where feed_key = ${feedKey}`.catch(() => [])) as O[];
  if (!rows.length) return data;
  const by = new Map(rows.map((r) => [r.item_key, r]));
  const fix = (list: unknown, keyOf: (i: Item) => string, titleField: string) => {
    if (!Array.isArray(list)) return list;
    return (list as Item[]).flatMap((i) => {
      const o = by.get(keyOf(i));
      if (!o) return [i];
      if (o.hidden) return [];
      return [o.title ? { ...i, [titleField]: o.title } : i];
    });
  };
  const out = { ...data };
  if (feedKey === "diaspora-feed") out.items = fix(data.items, (i) => String(i.link ?? ""), "title");
  if (feedKey === "fashion") out.articles = fix(data.articles, (i) => String(i.link ?? ""), "title");
  if (feedKey === "music") {
    out.artists = fix(data.artists, (i) => String(i.slug ?? ""), "name");
    out.videos = fix(data.videos, (i) => `yt:${String(i.id ?? "")}`, "title");
  }
  return out;
}
