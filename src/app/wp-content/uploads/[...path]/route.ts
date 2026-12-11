import { after } from "next/server";
import { blobFor, noteMiss, okMediaPath } from "@/lib/media/copy";

export const dynamic = "force-dynamic";

// WordPress media addresses (/wp-content/uploads/2026/10/photo.jpg) keep working: copied files redirect to Vercel Blob,
// anything not copied yet is passed through from WordPress and queued for copying.
export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const parts = (await ctx.params).path.map((s) => decodeURIComponent(s));
  const path = parts.join("/");
  if (!okMediaPath(path)) return new Response("Not found", { status: 404 });
  const url = await blobFor(path).catch(() => null);
  if (url) return new Response(null, { status: 308, headers: { Location: url, "Cache-Control": "public, max-age=86400, s-maxage=604800" } });
  const origin = process.env.WP_ORIGIN;
  if (!origin) return new Response("Not found", { status: 404 });
  const r = await fetch(`${origin}/wp-content/uploads/${parts.map(encodeURIComponent).join("/")}`, { signal: AbortSignal.timeout(20000) }).catch(() => null);
  if (!r || !r.ok) return new Response("Not found", { status: 404, headers: { "Cache-Control": "public, max-age=300" } });
  after(() => noteMiss(path).catch(() => undefined));
  return new Response(r.body, { status: 200, headers: { "Content-Type": r.headers.get("content-type") ?? "application/octet-stream", "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
}
