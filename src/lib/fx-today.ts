import "server-only";
import { sql } from "@/lib/db";
import { getJson } from "@/lib/feeds/http";
import { coverPath } from "@/lib/content";

// FX Today (/fx-today/), ported from the WordPress snippet "TC: FX Today" (tcfx_*). Daily mid-market reference rates
// against USD from the free fawazahmed0 currency API, a year of history in fx_rates (db/330), and the same page markup.

export const FX_CODES = ["usd", "gbp", "eur", "cad", "aud", "ngn", "ghs", "kes", "zar", "xof", "xaf", "egp", "etb", "ugx", "tzs", "rwf", "mad"] as const;
type Code = (typeof FX_CODES)[number];
export const FX_META: Record<Code, [string, string, string]> = {
  usd: ["$", "us", "US dollar"], gbp: ["£", "gb", "British pound"], eur: ["€", "eu", "Euro"], cad: ["C$", "ca", "Canadian dollar"], aud: ["A$", "au", "Australian dollar"],
  ngn: ["₦", "ng", "Nigerian naira"], ghs: ["GH₵", "gh", "Ghanaian cedi"], kes: ["KSh", "ke", "Kenyan shilling"], zar: ["R", "za", "South African rand"], xof: ["CFA", "sn", "West African CFA franc"],
  xaf: ["FCFA", "cm", "Central African CFA franc"], egp: ["E£", "eg", "Egyptian pound"], etb: ["Br", "et", "Ethiopian birr"], ugx: ["USh", "ug", "Ugandan shilling"], tzs: ["TSh", "tz", "Tanzanian shilling"],
  rwf: ["FRw", "rw", "Rwandan franc"], mad: ["DH", "ma", "Moroccan dirham"],
};
type Rates = Partial<Record<Code, number>>;

async function fetchDay(date: string): Promise<{ date: string; r: Rates } | null> {
  for (const u of [`https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${date}/v1/currencies/usd.min.json`, `https://${date}.currency-api.pages.dev/v1/currencies/usd.min.json`]) {
    const j = await getJson<{ date?: string; usd?: Record<string, number> }>(u, 15000);
    if (!j?.usd || !j.date) continue;
    const r: Rates = {};
    for (const c of FX_CODES) if (typeof j.usd[c] === "number") r[c] = j.usd[c];
    r.usd = 1;
    return { date: j.date, r };
  }
  return null;
}

async function store(d: { date: string; r: Rates } | null) {
  if (!d?.r.ngn) return;
  await sql`insert into fx_rates (day, r) values (${d.date}, ${JSON.stringify(d.r)}) on conflict (day) do update set r = excluded.r, fetched_at = now()`;
}

/**
 * Latest rates: refreshed at most hourly (tcfx_latest), always the newest day we have.
 * The CDN's @latest tag can lag a day behind, so today's dated file is asked for first,
 * and a newer day already stored by the backfill wins over a stale @latest answer.
 */
export async function fxLatest(force = false): Promise<{ date: string; r: Rates } | null> {
  const newest = async () => (await sql`select day::text d, r, fetched_at > now() - interval '1 hour' fresh from fx_rates order by day desc limit 1`) as { d: string; r: Rates; fresh: boolean }[];
  const today = new Date().toISOString().slice(0, 10);
  const [row] = await newest();
  if (row && !force && (row.fresh || row.d >= today)) return { date: row.d, r: row.r };
  for (const tag of [today, "latest"]) {
    const d = await fetchDay(tag);
    if (d) await store(d);
    if (d && d.date >= today) break;
  }
  const [top] = await newest();
  return top ? { date: top.d, r: top.r } : null;
}

/** Fills missing history: every day for 5 weeks, then every 4th day back a year (tcfx_targets / tcfx_backfill). */
export async function fxBackfill(max = 10) {
  const have = new Set(((await sql`select day::text d from fx_rates union select day::text from fx_tried`) as { d: string }[]).map((x) => x.d));
  const now = Date.now(), day = 86_400_000, targets: string[] = [];
  for (let i = 0; i <= 35; i++) targets.push(new Date(now - i * day).toISOString().slice(0, 10));
  for (let i = 38; i <= 368; i += 4) targets.push(new Date(now - i * day).toISOString().slice(0, 10));
  let done = 0, remaining = 0;
  for (const d of targets) {
    if (have.has(d)) continue;
    if (done >= max) { remaining++; continue; }
    const x = await fetchDay(d); done++;
    if (x?.r.ngn) await store(x); else await sql`insert into fx_tried (day) values (${d}) on conflict do nothing`;
  }
  await sql`delete from fx_rates where day < now() - interval '400 days'`;
  const [c] = (await sql`select count(*)::int n from fx_rates`) as { n: number }[];
  return { fetched: done, remaining, days: c?.n ?? 0 };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const SPACED = new Set(["kes", "zar", "xof", "xaf", "etb", "ugx", "tzs", "rwf", "mad"]);
const num = (v: number, dec: number) => v.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
function fmt(v: number, q: Code) {
  const sym = FX_META[q][0], s = num(v, v >= 1 ? 2 : 4);
  return SPACED.has(q) ? `${sym} ${s}` : `${sym}${s}`;
}
const flag = (c: Code) => `<img class="fx-flag" src="https://flagcdn.com/w40/${FX_META[c][1]}.png" alt="" width="24" height="16" loading="lazy">`;
const PAIRS: [Code, Code][] = [["usd", "ngn"], ["usd", "ghs"], ["usd", "kes"], ["gbp", "ngn"], ["eur", "ngn"], ["cad", "ngn"], ["usd", "zar"], ["usd", "xof"], ["usd", "egp"], ["usd", "etb"], ["usd", "ugx"], ["gbp", "ghs"], ["gbp", "kes"], ["eur", "xof"], ["cad", "ghs"], ["aud", "ngn"]];
const up = (f: string) => `/wp-content/${f}`;

type InsightPost = { path: string; title: string; excerpt: string; published_at: string; cover: string | null; cat: string | null; words: number };

/** Up to three posts about money and exchange rates, then Japa posts, then the newest (same order as WordPress). */
async function insightPosts(): Promise<InsightPost[]> {
  const out: InsightPost[] = [], seen = new Set<string>();
  const add = (rows: InsightPost[]) => { for (const p of rows) if (out.length < 3 && !seen.has(p.path)) { seen.add(p.path); out.push(p); } };
  for (const s of ["naira", "exchange rate", "money transfer", "remittance", "dollar", "send money", "bank"]) {
    if (out.length >= 3) break;
    add((await sql`select p.path, p.title, coalesce(nullif(p.excerpt_html, ''), p.content_html, '') excerpt, p.published_at, m.source_url cover,
        (select t.name from post_terms pt join terms t on t.wp_id = pt.term_wp_id and t.taxonomy = 'category' where pt.post_wp_id = p.wp_id and pt.taxonomy = 'category' limit 1) cat,
        coalesce(array_length(regexp_split_to_array(trim(regexp_replace(p.content_html, '<[^>]+>', ' ', 'g')), '\s+'), 1), 0) words
      from posts p left join media m on m.wp_id = p.featured_media_wp
      where p.status = 'publish' and (p.title ilike ${`%${s}%`} or p.content_html ilike ${`%${s}%`}) order by p.published_at desc limit 3`) as InsightPost[]);
  }
  if (out.length < 3) add((await sql`select p.path, p.title, coalesce(nullif(p.excerpt_html, ''), p.content_html, '') excerpt, p.published_at, m.source_url cover, 'Japa' cat, 500 words
      from posts p left join media m on m.wp_id = p.featured_media_wp join post_terms pt on pt.post_wp_id = p.wp_id and pt.taxonomy = 'category'
      join terms t on t.wp_id = pt.term_wp_id and t.taxonomy = 'category' and t.slug = 'japa' where p.status = 'publish' order by p.published_at desc limit 6`) as InsightPost[]);
  if (out.length < 3) add((await sql`select p.path, p.title, coalesce(nullif(p.excerpt_html, ''), p.content_html, '') excerpt, p.published_at, m.source_url cover, null cat, 500 words
      from posts p left join media m on m.wp_id = p.featured_media_wp where p.status = 'publish' order by p.published_at desc limit 6`) as InsightPost[]);
  return out;
}

const plainWords = (h: string, n: number) => {
  const w = h.replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  return w.length > n ? `${w.slice(0, n).join(" ")}…` : w.join(" ");
};
const fdate = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" });

/** The page body (tc_fx_today) and the data the browser script reads. */
export async function fxTodayHtml(): Promise<{ html: string; data: object } | null> {
  const L = await fxLatest();
  if (!L) return null;
  const hist = (await sql`select day::text d, r from fx_rates order by day`) as { d: string; r: Rates }[];
  const dates = hist.map((h) => h.d);
  const series = Object.fromEntries(FX_CODES.map((c) => [c, hist.map((h) => (h.r[c] != null ? Math.round(Number(h.r[c]) * 1e6) / 1e6 : null))]));
  const prev = [...hist].reverse().find((h) => h.d < L.date)?.r ?? null;
  const upd = new Date(`${L.date}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  const img = up("uploads/2026/10/tokunbo-fx-hero.jpg");
  let o = '<div class="fx">';
  o += `<section class="fx-hero" style="background-image:linear-gradient(90deg,#1f3a2b 0%,rgba(31,58,43,.97) 38%,rgba(31,58,43,.55) 62%,rgba(31,58,43,.05) 100%),url(${img})"><div class="fx-hero-in"><nav class="fx-crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>›</span><span>FX Today</span></nav><h1>Foreign Exchange</h1><p class="fx-tag">Track exchange rates, compare trends, and stay informed.</p><p class="fx-lead">Get the latest reference FX rates, helpful insights and resources to move money across borders with confidence — for your family, business and future across Africa and beyond.</p><div class="fx-hbtns"><a class="fx-btn fx-wine" href="#fx-rates">Check Rates Live →</a><a class="fx-btn fx-ghost" href="#fx-insights">Explore Money Transfer Resources</a></div></div><div class="fx-hbadge"><span aria-hidden="true">🌐</span>Stronger Connections.<br>Brighter Tomorrows.</div></section>`;
  o += `<div class="fx-g1"><section class="fx-card fx-rates" id="fx-rates"><div class="fx-ch"><p class="fx-live"><i></i>Live rates <span>· Updated ${esc(upd)} (daily reference)</span></p><button type="button" class="fx-link fx-more">View All Rates →</button></div><h2>Key Exchange Rates</h2><p class="fx-sub">Selected currency pairs for the African diaspora.</p><table class="fx-tbl"><thead><tr><th>Currency pair</th><th>Rate (1 unit)</th><th>Change (24h)</th><th>Trend</th></tr></thead><tbody>`;
  PAIRS.forEach(([b, q], i) => {
    const rb = L.r[b], rq = L.r[q];
    if (!rb || !rq) return;
    const v = rq / rb;
    const ch = prev?.[b] && prev[q] ? (v / (prev[q] / prev[b]) - 1) * 100 : null;
    o += `<tr${i >= 6 ? ' class="fx-extra" hidden' : ""} data-b="${b}" data-q="${q}"><td class="fx-pair">${flag(b)}<b>${b.toUpperCase()} / ${q.toUpperCase()}</b></td><td>${esc(fmt(v, q))}</td><td class="${ch === null ? "" : ch >= 0 ? "fx-up" : "fx-dn"}">${ch === null ? "—" : `${ch >= 0 ? "▲ +" : "▼ "}${num(ch, 2)}%`}</td><td><svg class="fx-spark" viewBox="0 0 80 24" aria-hidden="true"></svg></td></tr>`;
  });
  o += '</tbody></table><p class="fx-note">Mid-market reference rates, updated daily. Banks, transfer apps and parallel (street) markets use their own rates, so the rate you get will differ.</p></section>';
  const sel = `<select class="fx-pairsel" aria-label="Currency pair">${PAIRS.map(([b, q]) => `<option value="${b}-${q}">${`${b} / ${q}`.toUpperCase()}</option>`).join("")}</select>`;
  o += `<section class="fx-card fx-trend" id="fx-trends"><div class="fx-ch"><p class="fx-kick"><span aria-hidden="true">📈</span> Rate trends</p><div class="fx-range" role="tablist"><button type="button" data-r="7">7D</button><button type="button" data-r="30" class="on">1M</button><button type="button" data-r="90">3M</button><button type="button" data-r="365">1Y</button></div></div><div class="fx-th"><h2><span class="fx-tpair">USD / NGN</span> Trend</h2>${sel}</div><p class="fx-tval"><b class="fx-tnow"></b> <span class="fx-tchg"></span> <small class="fx-tper">(last 30 days)</small></p><svg class="fx-chart" viewBox="0 0 560 230" preserveAspectRatio="none" role="img" aria-label="Exchange rate trend chart"></svg></section>`;
  o += `<section class="fx-card fx-comp"><p class="fx-kick"><span aria-hidden="true">⚖</span> Rate comparison <small class="fx-cpair">(USD / NGN)</small></p><p class="fx-sub">Today's rate against the selected period.</p><div class="fx-c3"><div><span class="fx-cl">Period low</span><b class="fx-clo"></b><small>Lowest reference rate in the period</small></div><div class="fx-mid"><span class="fx-cl">Mid-market today</span><b class="fx-cmid"></b><small>Reference rate, ${esc(upd)}</small></div><div><span class="fx-cl">Period high</span><b class="fx-chi"></b><small>Highest reference rate in the period</small></div></div></section>`;
  const opts = FX_CODES.map((c) => `<option value="${c}">${c.toUpperCase()} — ${esc(FX_META[c][2])}</option>`).join("");
  o += `<section class="fx-card fx-conv"><p class="fx-kick"><span aria-hidden="true">⇄</span> Currency converter</p><p class="fx-sub">Convert currencies instantly with today's reference rates.</p><label class="fx-lab" for="fx-amt">Amount</label><div class="fx-row"><input id="fx-amt" type="number" min="0" step="any" value="1" inputmode="decimal"><select class="fx-from" aria-label="From currency">${opts}</select></div><button type="button" class="fx-swap" aria-label="Swap currencies">⇅</button><label class="fx-lab">Convert to</label><div class="fx-row"><input class="fx-outv" type="text" readonly aria-label="Converted amount"><select class="fx-to" aria-label="To currency">${opts}</select></div><div class="fx-res"><span>Converted amount</span><b class="fx-resv"></b><small class="fx-resr"></small></div><a class="fx-btn fx-green fx-go fx-lemfi" href="https://lemfi.com/" target="_blank" rel="nofollow noopener noreferrer"><img src="${up("uploads/tc-logos/lemfi.png?v=1")}" alt="" width="30" height="30"><span class="fx-lemfi-t"><b>Convert Now on LemFi</b><small>See LemFi's live rate and fees</small></span><span aria-hidden="true" class="fx-lemfi-a">↗</span><span class="screen-reader-text"> (opens in a new tab)</span></a><style>.fx-lemfi{display:flex!important;align-items:center;gap:12px;justify-content:flex-start!important;text-align:left!important;padding:10px 14px!important}.fx-lemfi img{width:30px;height:30px;border-radius:8px;background:#fff;padding:2px;flex:none}.fx-lemfi-t{flex:1;min-width:0;line-height:1.25}.fx-lemfi-t b{display:block;font-size:15px}.fx-lemfi-t small{display:block;font-size:12px;opacity:.85;font-weight:500}.fx-lemfi-a{font-size:18px}</style><p class="fx-ext"><strong>Heads up:</strong> this button takes you to LemFi, a third-party money transfer service. Tokunbo Central is not affiliated with or endorsed by LemFi. Check their rates, fees and terms before you send.</p><p class="fx-note">Reference rate only. Providers add fees and a margin, so compare the total cost before you send.</p></section></div>`;
  o += `<div class="fx-g2"><div class="fx-card fx-tips"><div class="fx-tip"><span class="fx-ti" aria-hidden="true">🕒</span><div><h3>Watch the Trend</h3><p>Rates move every day. Check the chart above to see whether today's rate is high or low for the month before you send.</p><a href="#fx-trends">View trends →</a></div></div><div class="fx-tip"><span class="fx-ti" aria-hidden="true">📊</span><div><h3>What Affects Rates?</h3><p>Central bank policy, inflation, interest rates, oil prices and demand for dollars all move African currencies.</p><a href="/community/?wpfs=exchange+rate">Ask the community →</a></div></div><div class="fx-tip"><span class="fx-ti" aria-hidden="true">💡</span><div><h3>Transfer Smarter</h3><p>Compare the rate offered and the fees together. The mid-market rate is a benchmark; providers add a margin on top.</p><a href="/community/services/?q=money+transfer">Find transfer services →</a></div></div></div>`;
  o += '<form class="fx-sub-box" novalidate><span class="fx-mail" aria-hidden="true">✉</span><div><h3>Subscribe for FX Updates</h3><p>Get exchange rate news, market insights and money transfer tips from Tokunbo Central, straight to your inbox.</p><div class="fx-subrow"><input type="email" name="email" placeholder="Enter your email address" aria-label="Email address" required><input type="text" name="website" class="fx-hp" tabindex="-1" autocomplete="off" aria-hidden="true"><button type="submit">Subscribe</button></div><small class="fx-submsg">No spam. Unsubscribe anytime.</small></div></form></div>';
  const fb = up("uploads/2026/10/tokunbo-fx-notes.jpg");
  o += '<div class="fx-g3"><section class="fx-card fx-ins" id="fx-insights"><div class="fx-ch"><h2 class="fx-h2s"><span aria-hidden="true">📰</span> Latest FX Updates &amp; Insights</h2><a class="fx-link" href="/stories/">View All Articles →</a></div><div class="fx-ig">';
  for (const p of await insightPosts()) {
    const th = coverPath(p.cover) ?? fb;
    o += `<a class="fx-icard" href="${esc(p.path)}"><span class="fx-iimg" style="background-image:url(${esc(th)})"></span><span class="fx-ieye">${esc(p.cat ?? "Insights")}</span><b>${p.title}</b><span class="fx-iex">${esc(plainWords(p.excerpt, 14))}</span><small>${esc(fdate(p.published_at))} · ${Math.max(1, Math.ceil(Number(p.words) / 220))} min read</small></a>`;
  }
  o += '</div></section><aside class="fx-card fx-rel"><h2 class="fx-h2s"><span aria-hidden="true">🧳</span> Related Services</h2>';
  for (const [i, t, s, h] of [["✈", "Money Transfer Services", "Compare trusted providers", "/community/services/?q=money+transfer"], ["🏛", "International Banking", "Explore banking options abroad", "/community/services/?q=bank"], ["💼", "Business Payments", "Tax, accounting and payment help", "/community/services/?svc=tax"], ["👥", "Immigration & Relocation", "Plan your global journey", "/community/services/?svc=immigration"]] as const) {
    o += `<a class="fx-rrow" href="${h}"><span class="fx-ri" aria-hidden="true">${i}</span><span><b>${esc(t)}</b><small>${esc(s)}</small></span><span aria-hidden="true">›</span></a>`;
  }
  o += '</aside></div><p class="fx-disc">Rates shown are daily mid-market reference rates from an open currency data source, provided for information only. They are not a quote or financial advice. Always confirm the rate and fees with your bank or transfer provider.</p></div>';
  const data = { dates, s: series, latest: L.r, ld: L.date, sym: Object.fromEntries(FX_CODES.map((c) => [c, FX_META[c][0]])), api: "/api/fxsub/" };
  return { html: o, data };
}
