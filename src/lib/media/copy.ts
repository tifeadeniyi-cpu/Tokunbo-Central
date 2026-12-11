import "server-only";
import { put } from "@vercel/blob";
import { sql } from "@/lib/db";

/* Copies WordPress uploads into Vercel Blob, a batch per run (hourly-ish cron), until every queued path is done.
   Files keep their WordPress path under wp-content/uploads/ so they are easy to find in the Blob dashboard. */

const OK_PATH = /^[A-Za-z0-9._/ ()+@,-]+\.[A-Za-z0-9]{2,5}$/;
export const okMediaPath = (p: string) => OK_PATH.test(p) && !p.includes("..") && !p.startsWith("/");

export async function copyBatch(limit = 100, budgetMs = 240_000) {
  const origin = process.env.WP_ORIGIN;
  if (!origin || !process.env.BLOB_READ_WRITE_TOKEN) return { copied: 0, failed: 0, left: -1, why: "not configured" };
  const t0 = Date.now();
  const rows = (await sql`select path from media_files where state <> 'done' and tries < 5 order by state = 'failed', tries, source = 'miss' desc, path limit ${limit}`) as { path: string }[];
  let copied = 0, failed = 0;
  for (const { path } of rows) {
    if (Date.now() - t0 > budgetMs) break;
    try {
      if (!okMediaPath(path)) throw new Error("bad path");
      const r = await fetch(`${origin}/wp-content/uploads/${path.split("/").map(encodeURIComponent).join("/")}`, { signal: AbortSignal.timeout(30000), cache: "no-store" });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const type = r.headers.get("content-type") ?? "application/octet-stream";
      if (/text\/html/.test(type)) throw new Error("got a web page, not a file");
      const buf = Buffer.from(await r.arrayBuffer());
      const b = await put(`wp-content/uploads/${path}`, buf, { access: "public", addRandomSuffix: false, allowOverwrite: true, contentType: type, cacheControlMaxAge: 31536000 });
      await sql`update media_files set state = 'done', blob_url = ${b.url}, bytes = ${buf.length}, tries = tries + 1, error = '', updated_at = now() where path = ${path}`;
      copied++;
    } catch (e) {
      await sql`update media_files set state = 'failed', tries = tries + 1, error = ${String((e as Error).message).slice(0, 300)}, updated_at = now() where path = ${path}`;
      failed++;
    }
  }
  const [l] = (await sql`select count(*)::int n from media_files where state <> 'done' and tries < 5`) as { n: number }[];
  return { copied, failed, left: l?.n ?? 0 };
}

/** Blob URL for an uploads path, falling back from a resized copy (photo-300x200.jpg) to the original. */
export async function blobFor(path: string): Promise<string | null> {
  const alt = path.replace(/-\d{2,5}x\d{2,5}(\.[A-Za-z0-9]{2,5})$/, "$1");
  const scaled = alt.replace(/(\.[A-Za-z0-9]{2,5})$/, "-scaled$1");
  const rows = (await sql`select path, blob_url from media_files where state = 'done' and path in (${path}, ${alt}, ${scaled})`) as { path: string; blob_url: string }[];
  const by = new Map(rows.map((r) => [r.path, r.blob_url]));
  return by.get(path) ?? by.get(alt) ?? by.get(scaled) ?? null;
}

/** A file the site asked for that is not copied yet: queue it so the next run copies it too. */
export async function noteMiss(path: string) {
  if (!okMediaPath(path)) return;
  await sql`insert into media_files (path, source) values (${path}, 'miss') on conflict (path) do nothing`;
}
