import "server-only";
import { getJson, getText, parseFeed, pool } from "@/lib/feeds/http";

// Ported from the WordPress snippets "TC: Market data (trending stocks)" and "TC: Diaspora news feed with images".
// The JSON they return is unchanged, so the page scripts that call /wp-json/tc/v1/... keep working.

type Quote = { s: string; n: string; p: number; c: number; t: number };
type Chart = { chart?: { result?: { meta?: { symbol: string; shortName?: string; regularMarketPrice?: number; chartPreviousClose?: number; regularMarketTime?: number } }[] } };

async function quote(sym: string): Promise<Quote | null> {
  const j = await getJson<Chart>(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=1d&interval=1d`, 8000);
  const m = j?.chart?.result?.[0]?.meta;
  if (!m || m.regularMarketPrice == null) return null;
  const prev = m.chartPreviousClose ?? 0;
  const p = m.regularMarketPrice;
  return { s: m.symbol, n: m.shortName ?? m.symbol, p: Math.round(p * 100) / 100, c: prev ? Math.round(((p - prev) / prev) * 10000) / 100 : 0, t: m.regularMarketTime ?? 0 };
}

export async function buildMarkets() {
  const tr = await getJson<{ finance?: { result?: { quotes?: { symbol: string }[] }[] } }>("https://query1.finance.yahoo.com/v1/finance/trending/US?count=25", 8000);
  let syms = (tr?.finance?.result?.[0]?.quotes ?? []).map((q) => q.symbol).filter((s) => /^[A-Z]{1,5}$/.test(s)).slice(0, 7);
  let trending = true;
  if (syms.length < 4) { syms = ["NVDA", "AAPL", "MSFT", "AMZN", "TSLA", "META", "JMIA"]; trending = false; }
  const stocks = (await pool(syms, 7, quote)).filter((q): q is Quote => Boolean(q));
  const idx = (await pool([["^GSPC", "S&P 500"], ["^IXIC", "Nasdaq"], ["^DJI", "Dow"]] as const, 3, async ([s, n]) => {
    const q = await quote(s);
    return q ? { ...q, n } : null;
  })).filter(Boolean);
  return stocks.length ? { trending, stocks, indices: idx, updated: Math.floor(Date.now() / 1000) } : null;
}

const NEWS: [string, string, number][] = [
  ["https://feeds.bbci.co.uk/news/world/africa/rss.xml", "BBC News Africa", 8],
  ["https://www.premiumtimesng.com/feed", "Premium Times", 8],
  ["https://guardian.ng/feed/", "The Guardian Nigeria", 8],
  ["https://www.myjoyonline.com/feed/", "MyJoyOnline", 8],
  ["https://www.reddit.com/r/Nigeria+ghana+Cameroon+Africa+Afrobeats/hot/.rss", "Reddit", 10],
];

export async function buildDiasporaFeed() {
  const stat: Record<string, [number, number]> = {};
  const lists = await pool(NEWS, 5, async ([url, label, max]) => {
    const xml = await getText(url, 10000);
    const items = xml ? parseFeed(xml, max).map((it) => ({
      title: label === "Google News" ? it.title.replace(/\s+-\s+[^-]+$/, "") : it.title,
      link: it.link, src: label === "Google News" && it.source ? it.source : label, img: it.img, t: it.t, kind: label === "Reddit" ? "social" : "news",
    })) : [];
    stat[label] = [items.length, items.filter((x) => x.img).length];
    return items;
  });
  const items = lists.flat();
  return items.length ? { items, stat, updated: Math.floor(Date.now() / 1000) } : null;
}
