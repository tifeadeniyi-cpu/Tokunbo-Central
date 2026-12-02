import "server-only";

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36";

export async function getText(url: string, timeoutMs = 12000): Promise<string | null> {
  try {
    const r = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "en" }, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
    return r.ok ? await r.text() : null;
  } catch {
    return null;
  }
}

export async function getJson<T = unknown>(url: string, timeoutMs = 12000): Promise<T | null> {
  const t = await getText(url, timeoutMs);
  if (!t) return null;
  try { return JSON.parse(t) as T; } catch { return null; }
}

/** Runs tasks with at most `n` at a time. */
export async function pool<T, R>(items: T[], n: number, fn: (x: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i]!, i); }
  }));
  return out;
}

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—" };
export function decodeEntities(s: string) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") { const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : m; }
    return ENT[e.toLowerCase()] ?? m;
  });
}
export const stripAll = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, "").trim();

export type FeedItem = { title: string; link: string; img: string; t: number; source: string; content: string };

/** Small RSS/Atom reader covering what the WordPress feed code used: enclosure, media:thumbnail, media:content, first <img>. */
export function parseFeed(xml: string, max: number): FeedItem[] {
  const blocks = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/g) ?? [];
  const tag = (b: string, name: string) => {
    const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i").exec(b);
    return m ? m[1]!.replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1") : "";
  };
  const attr = (b: string, name: string, a: string) => {
    const m = new RegExp(`<${name}\\s[^>]*?${a}=["']([^"']+)["']`, "i").exec(b);
    return m ? decodeEntities(m[1]!) : "";
  };
  return blocks.slice(0, max).map((b) => {
    const content = tag(b, "content:encoded") || tag(b, "description") || tag(b, "content") || tag(b, "summary");
    let img = "";
    const enc = attr(b, "enclosure", "url");
    if (enc && /\.(jpe?g|png|webp)/i.test(enc)) img = enc;
    if (!img) img = attr(b, "media:thumbnail", "url");
    if (!img) img = attr(b, "media:content", "url");
    if (!img) { const m = /<img[^>]+src=["']([^"']+)/i.exec(decodeEntities(content)); if (m) img = decodeEntities(m[1]!); }
    const link = tag(b, "link").trim() || attr(b, "link", "href");
    const date = tag(b, "pubDate") || tag(b, "published") || tag(b, "updated") || tag(b, "dc:date");
    return {
      title: decodeEntities(stripAll(tag(b, "title"))), link: decodeEntities(link), img: /^https?:\/\//i.test(img) ? img : "",
      t: date ? Math.floor(new Date(date).getTime() / 1000) || 0 : 0, source: decodeEntities(stripAll(tag(b, "source"))), content,
    };
  });
}
