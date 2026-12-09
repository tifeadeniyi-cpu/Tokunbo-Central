// Flights page (/travel/flights/), ported from the WordPress snippet "TC: Travel hub" (snippet 213, tcfly_*).
// Live fares come from the Travelpayouts (Aviasales) Data API when TRAVELPAYOUTS_TOKEN is set (and
// TRAVELPAYOUTS_MARKER for the affiliate marker). Until then, and while WordPress is still up, fare lookups are
// passed through to WordPress, which holds the token today. Without either, routes link to live searches.
import { sql } from "@/lib/db";
import DATA from "./flights-data.json";

type Origin = [string, string, string, number, number];
type Dest = [string, string, string, string, string, string];
const ORIGINS = DATA.origins as unknown as Origin[];
const DESTS = DATA.dests as unknown as Dest[];
const PHOTOS = DATA.photos as unknown as Record<string, [number, string, string, string]>;
const ICONS = DATA.icons as Record<string, string>;

const MN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const CN: Record<string, string> = { GB: "United Kingdom", US: "United States", CA: "Canada", AU: "Australia" };
const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
const ic = (k: string) =>
  `<svg class="tcfly-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k] ?? ""}</svg>`;
const flag = (cc: string) => [...cc.toUpperCase()].map((c) => String.fromCodePoint(127397 + c.charCodeAt(0))).join("");
const photo = (k: string) => (k === "HERO" ? "/wp-content/uploads/2026/10/tokunbo-travel-hero-scaled.jpg" : `/wp-content/uploads/2026/10/tokunbo-travel-${k.toLowerCase()}.jpg`);

function bestText(s: string) {
  const r: string[] = [];
  let start = 0;
  if (s[0] === "g" && s[11] === "g") while (start < 12 && s[start] === "g") start++;
  for (let k = 0; k < 12; k++) {
    const i = (start + k) % 12;
    if (s[i] !== "g") continue;
    let j = i, n = 0;
    while (n < 12 && s[(j + 1) % 12] === "g" && k + n + 1 < 12) { j = (j + 1) % 12; n++; }
    r.push(i === j ? MN[i]! : `${MN[i]}–${MN[j]}`);
    k += n;
  }
  return r.join(", ");
}

export const flyOrigin = (c: string) => ORIGINS.find((o) => o[0] === c) ?? null;
export const flyDest = (c: string) => DESTS.find((d) => d[0] === c) ?? null;
export const liveAvailable = () => !!process.env.TRAVELPAYOUTS_TOKEN || !!process.env.WP_ORIGIN;

export function flightsHtml(signedIn: boolean) {
  const dests = DESTS.map((d) => ({ c: d[0], n: d[1], k: d[2], cc: d[3], f: flag(d[3]), s: d[4], b: bestText(d[4]), t: d[5], img: PHOTOS[d[0]] ? photo(d[0]) : "" }));
  const orgs = ORIGINS.map((x) => ({ c: x[0], n: x[1], cc: x[2], la: x[3], lo: x[4] }));
  const lv = liveAvailable();
  const data = { o: orgs, d: dests, fs: "mlllmmhhllmh", rest: "/api/flights", cn: CN, lv, mk: process.env.TRAVELPAYOUTS_MARKER ?? "", in: signedIn,
    si: "/sign-in/?redirect_to=%2Ftravel%2Fflights%2F", ajax: "/api/flights/nonce/" };
  let h = `<div class="tcfly" id="tcfly">`;
  h += `<section class="tcfly-hero"><div class="bg" style="background-image:url(${photo("HERO")})" role="img" aria-label="Aeroplane flying at sunset"></div><div class="tx"><span class="tag">Travel with ease</span><h1>Fly Home for Less</h1><p class="sub">Compare fares, discover the best times to travel, and find the most affordable routes to Africa — all in one place.</p>`
    + `<ul class="feat"><li><span>${ic("plane")}</span><div><b>Live fares from top sites</b><small>Skyscanner, Google Flights &amp; more</small></div></li><li><span>${ic("tag")}</span><div><b>Best time to travel</b><small>Weather insights &amp; tips</small></div></li><li><span>${ic("shield")}</span><div><b>Trusted for the diaspora</b><small>Routes you care about, in one place</small></div></li></ul></div>`
    + `<div class="art" aria-hidden="true"><p class="sc" id="tcfly-sc">Closer<br>To Home</p><p class="pp">People · Places · Possibilities</p></div></section>`;
  h += `<form class="tcfly-bar" id="tcfly-qf"><label class="fd"><span class="lb">From (origin)</span><span class="in">${ic("plane")}<select id="tcfly-o" aria-label="From">`;
  for (const [cc, name] of Object.entries(CN)) {
    h += `<optgroup label="${esc(name)}">`;
    for (const x of orgs) if (x.cc === cc) h += `<option value="${esc(x.c)}">${esc(x.n)} (${esc(x.c)})</option>`;
    h += `</optgroup>`;
  }
  h += `</select></span></label><label class="fd"><span class="lb">To (destination)</span><span class="in">${ic("pin")}<select id="tcfly-qd" aria-label="To"><option value="">Any destination</option>`;
  for (const d of dests) h += `<option value="${esc(d.c)}">${esc(`${d.n}, ${d.k}`)}</option>`;
  h += `</select></span></label><label class="fd"><span class="lb">Travel month</span><span class="in">${ic("cal")}<select id="tcfly-qm" aria-label="Travel month"></select></span></label>`
    + `<div class="fd"><span class="lb">Trip type</span><span class="seg" id="tcfly-qt" role="group" aria-label="Trip type"><button type="button" data-rt="1" class="on" aria-pressed="true">Round trip</button><button type="button" data-rt="0" aria-pressed="false">One way</button></span></div>`
    + `<label class="fd" id="tcfly-bf"${lv ? "" : " hidden"}><span class="lb">Budget</span><span class="in">${ic("tag")}<select id="tcfly-qb" aria-label="Budget"><option value="0">Any budget</option></select></span></label>`
    + `<button type="submit" class="tcfly-go">${ic("search")}Search flights</button></form>`;
  h += `<p class="tcfly-note">${ic("info")}<span>Fares change often and depend on dates, availability and baggage. Always confirm the latest price on the provider’s site. <em id="tcfly-why"></em></span></p>`;
  h += `<section class="tcfly-sec" id="routes"><div class="tcfly-sh"><div><h2 id="tcfly-rt">Popular Routes to Africa</h2><p id="tcfly-rs">Check live fares, compare across top travel sites, and find the best time to fly.</p></div><a class="tcfly-ft" href="#when">${ic("chart")}See fare trends ${ic("arrow")}</a></div><div class="tcfly-routes" id="tcfly-routes"></div><p class="tcfly-empty" id="tcfly-none" hidden>No routes in that budget for this month. Try a higher budget or another month.</p></section>`;
  h += `<section class="tcfly-strip"><div>${ic("globe")}<p><b>Compare multiple sites</b><small>See fares on Skyscanner, Google Flights, Kayak &amp; Expedia</small></p></div><div>${ic("shield")}<p><b>Trusted by the diaspora</b><small>Routes, tips and insights for your journey home</small></p></div><div>${ic("ppl")}<p><b>Plan smarter</b><small>Know the best times to travel and save</small></p></div><div>${ic("plane")}<p><b>More than flights</b><small>Travel tips, seasons and community advice</small></p></div></section>`;
  h += `<section class="tcfly-sec" id="when"><div class="tcfly-sh"><div><h2>When to fly</h2><p>Fares follow the diaspora calendar. Weather decides when each city is at its best.</p></div></div><div class="tcfly-two">`;
  h += `<div class="tcfly-card tcfly-trend"><div class="hd"><h3 id="tcfly-tt">Fare seasons</h3><select id="tcfly-td" aria-label="Destination for price trend" hidden>`;
  for (const d of dests) h += `<option value="${esc(d.c)}">${esc(d.n)}</option>`;
  h += `</select></div><div id="tcfly-tb"></div></div>`;
  h += `<div class="tcfly-card tcfly-heat"><h3>Best time to visit</h3><div class="tcfly-hm" role="table" aria-label="Weather by month"><div class="r h" role="row"><span role="columnheader">City</span>${MN.map((m) => `<span role="columnheader">${m[0]}</span>`).join("")}</div>`;
  for (const d of dests) {
    h += `<div class="r" role="row"><span role="rowheader" title="${esc(d.t)}">${esc(`${d.f} ${d.n}`)}</span>`;
    for (let i = 0; i < 12; i++) {
      const v = d.s[i]!;
      h += `<i role="cell" class="${v}" data-m="${i}" title="${esc(`${d.n}, ${MN[i]}: ${v === "g" ? "great time to visit" : v === "o" ? "fine" : "rainy or very hot"}`)}"></i>`;
    }
    h += `</div>`;
  }
  h += `</div><p class="tcfly-key"><span><i class="g"></i>Great</span><span><i class="o"></i>Fine</span><span><i class="w"></i>Rainy or very hot</span></p></div></div></section>`;
  const tips: [string, string, string][] = [
    ["cal", "Book December early", "Christmas and New Year are the busiest weeks for trips home, and fares climb fast. Start looking 4 to 6 months ahead."],
    ["bell", "Track your route", "For other months, start watching 2 to 4 months before you fly. Tap Track route and we’ll let you know when the fare drops."],
    ["swap", "Be flexible on days and stops", "Mid-week flights are often cheaper. One-stop routes through hubs like Addis Ababa, Nairobi, Casablanca, Istanbul, Doha or Dubai can beat nonstop fares."],
    ["bag", "Check the bag allowance", "Many fares to Africa include two checked bags, but basic fares may include fewer. Check before you pack the provisions."],
    ["doc", "Passport, visa and vaccines", "Many countries want at least six months left on your passport. Apply for visas or e-visas only on official government sites. Many African countries ask to see a yellow fever certificate on arrival."],
    ["heart", "Health and insurance", "See a travel clinic 4 to 6 weeks before you go about malaria tablets and vaccines, and buy travel insurance that covers medical care."],
    ["cash", "Money on arrival", "Carry some cash in newer, undamaged notes, tell your bank you are travelling and have a backup card."],
    ["phone", "Stay connected", "An eSIM or local SIM is usually far cheaper than roaming. Keep digital and paper copies of your passport and tickets."],
  ];
  h += `<section class="tcfly-sec"><div class="tcfly-sh"><div><h2>Travel tips</h2><p>What seasoned travellers do before every trip home.</p></div></div><div class="tcfly-tips">`;
  for (const t of tips) h += `<article><span class="ic">${ic(t[0])}</span><b>${esc(t[1])}</b><p>${esc(t[2])}</p></article>`;
  h += `</div></section>`;
  h += `<section class="tcfly-cta"><div><h2>Travelling soon?</h2><p>Ask the community for airport tips, travel buddies and what to bring back.</p></div><span><a class="tcfly-btn gold" href="/community/#start">Ask the community</a><a class="tcfly-btn ghost" href="/resources/">More resources</a></span></section>`;
  const cr = Object.entries(PHOTOS).map(([k, x]) => {
    const nm = k === "HERO" ? "Banner" : (dests.find((d) => d.c === k)?.n ?? k);
    return `<a href="https://commons.wikimedia.org/wiki/File:${esc(x[3])}" target="_blank" rel="noopener">${esc(nm)}</a>: ${esc(x[1])} (${esc(x[2])})`;
  });
  h += `<p class="tcfly-src">Fares are found by our flight search partner and change often; the booking site has the final price. Price ranges show the lowest fare found for each month ahead. Weather and fare seasons are general guidance.</p><details class="tcfly-cred"><summary>Photo credits</summary><p>Photos via Wikimedia Commons. ${cr.join(" · ")}</p></details>`;
  h += `<script type="application/json" id="tcfly-data">${JSON.stringify(data).replace(/</g, "\\u003c")}</script></div>`;
  return h;
}

/* ---------- live fares ---------- */
const MONEY: Record<string, [string, string]> = { GB: ["gbp", "uk"], CA: ["cad", "ca"], AU: ["aud", "au"], US: ["usd", "us"] };
const API = "https://api.travelpayouts.com/aviasales/v3/";
type J = { success?: boolean; data?: unknown };
type Fare = { price: number; airline?: string; departure_at?: string; return_at?: string; transfers?: number; link?: string };

function link(path?: string) {
  if (!path) return "";
  const u = new URL(`https://www.aviasales.com${path}`);
  const mk = process.env.TRAVELPAYOUTS_MARKER;
  if (mk) u.searchParams.set("marker", mk);
  return u.toString();
}
async function tp(endpoint: string, q: Record<string, string | number>): Promise<J | null> {
  const token = process.env.TRAVELPAYOUTS_TOKEN!;
  const u = new URL(API + endpoint);
  for (const [k, v] of Object.entries(q)) u.searchParams.set(k, String(v));
  try {
    const r = await fetch(u, { headers: { "X-Access-Token": token }, signal: AbortSignal.timeout(15000), cache: "no-store" });
    const j = (await r.json()) as J;
    return j?.success ? j : null;
  } catch {
    return null;
  }
}
function months(j: J | null) {
  const m: Record<string, number> = {};
  if (!j || !j.data || typeof j.data !== "object") return m;
  for (const [k, x] of Object.entries(j.data as Record<string, Fare>)) {
    if (x?.price == null) continue;
    const mk = /^\d{4}-\d{2}$/.test(k) ? k : (x.departure_at ?? "").slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(mk)) continue;
    const p = Math.round(x.price);
    if (m[mk] === undefined || p < m[mk]!) m[mk] = p;
  }
  return Object.fromEntries(Object.entries(m).sort(([a], [b]) => a.localeCompare(b)));
}

async function cached<T>(key: string, ttlSec: number, fn: () => Promise<T | null>): Promise<T | null> {
  const rows = (await sql`select data from feed_cache where key = ${key} and updated_at > now() - make_interval(secs => ${ttlSec})`) as { data: T }[];
  if (rows[0]) return rows[0].data;
  const v = await fn();
  if (v) await sql`insert into feed_cache (key, data, updated_at) values (${key}, ${JSON.stringify(v)}::jsonb, now())
    on conflict (key) do update set data = excluded.data, updated_at = now()`;
  return v;
}

async function viaWordPress(path: string): Promise<Record<string, unknown> | null> {
  const origin = process.env.WP_ORIGIN;
  if (!origin) return null;
  try {
    const r = await fetch(`${origin}/wp-json/tc/v1/flights${path}`, { signal: AbortSignal.timeout(15000), cache: "no-store" });
    return r.ok ? ((await r.json()) as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export async function flyFares(code: string) {
  const org = flyOrigin(code);
  if (!org) return null;
  if (!process.env.TRAVELPAYOUTS_TOKEN) return cached(`fly:f:${code}`, 1800, () => viaWordPress(`?o=${code}`));
  return cached(`fly:f:${code}`, 6 * 3600, async () => {
    const [cur, mkt] = MONEY[org[2]] ?? ["usd", "us"];
    let ok = 0;
    const fares: Record<string, Record<string, unknown>> = {};
    await Promise.all(DESTS.map(async (d) => {
      const base = { origin: code, destination: d[0], currency: cur, market: mkt };
      const [p, g, w] = await Promise.all([
        tp("prices_for_dates", { ...base, sorting: "price", one_way: "false", limit: 3 }),
        tp("grouped_prices", { ...base, group_by: "month", min_trip_duration: 7, max_trip_duration: 28 }),
        tp("grouped_prices", { ...base, group_by: "month", one_way: "true" }),
      ]);
      const f: Record<string, unknown> = {};
      if (p) {
        ok++;
        const x = (p.data as Fare[] | undefined)?.[0];
        if (x) Object.assign(f, { p: Math.round(x.price), al: x.airline ?? "", dep: (x.departure_at ?? "").slice(0, 10), ret: (x.return_at ?? "").slice(0, 10), tr: x.transfers ?? 0, url: link(x.link) });
      }
      const m = months(g), ps = Object.values(m);
      if (ps.length) { f.lo = Math.min(...ps); f.hi = Math.max(...ps); f.m = m; if (!f.p) f.p = f.lo; }
      const om = months(w), ops = Object.values(om);
      if (ops.length) { f.om = om; f.ow = Math.min(...ops); }
      if (Object.keys(f).length) fares[d[0]] = f;
    }));
    return ok ? { live: true, cur: cur.toUpperCase(), at: Math.floor(Date.now() / 1000), fares } : null;
  });
}

export async function flyTrend(code: string, dest: string) {
  const org = flyOrigin(code);
  if (!org || !flyDest(dest)) return null;
  if (!process.env.TRAVELPAYOUTS_TOKEN) return cached(`fly:t:${code}${dest}`, 3600, () => viaWordPress(`/trend?o=${code}&d=${dest}`));
  return cached(`fly:t:${code}${dest}`, 12 * 3600, async () => {
    const [cur, mkt] = MONEY[org[2]] ?? ["usd", "us"];
    const j = await tp("grouped_prices", { origin: code, destination: dest, group_by: "month", currency: cur, market: mkt, min_trip_duration: 7, max_trip_duration: 28 });
    if (!j) return null;
    const m: Record<string, { p: number; url: string }> = {};
    for (const [k, f] of Object.entries((j.data ?? {}) as Record<string, Fare>)) {
      const mk = (f.departure_at ?? k).slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(mk) && (!m[mk] || f.price < m[mk]!.p)) m[mk] = { p: Math.round(f.price), url: link(f.link) };
    }
    return { live: true, cur: cur.toUpperCase(), months: Object.fromEntries(Object.entries(m).sort(([a], [b]) => a.localeCompare(b))) };
  });
}

export async function flyQuote(code: string, dest: string, dep: string, ret: string) {
  const org = flyOrigin(code);
  if (!org || !flyDest(dest) || !/^\d{4}-\d{2}-\d{2}$/.test(dep)) return null;
  if (ret && !/^\d{4}-\d{2}-\d{2}$/.test(ret)) ret = "";
  const key = `fly:q:${code}${dest}${dep}${ret}`;
  if (!process.env.TRAVELPAYOUTS_TOKEN) return cached(key, 1800, () => viaWordPress(`/quote?o=${code}&d=${dest}&dep=${dep}${ret ? `&ret=${ret}` : ""}`));
  return cached(key, 3 * 3600, async () => {
    const [cur, mkt] = MONEY[org[2]] ?? ["usd", "us"];
    const base = { origin: code, destination: dest, currency: cur, market: mkt, sorting: "price", limit: 1 };
    const tries: [string, Record<string, string>][] = [["exact", { departure_at: dep, one_way: ret ? "false" : "true", ...(ret ? { return_at: ret } : {}) }]];
    tries.push(["month", { departure_at: dep.slice(0, 7), one_way: ret ? "false" : "true", ...(ret ? { return_at: ret.slice(0, 7) } : {}) }]);
    if (ret) tries.push(["ow", { departure_at: dep.slice(0, 7), one_way: "true" }]);
    let out = { live: true, cur: cur.toUpperCase(), p: 0, url: "", tr: 0, m: "", dep: "", ret: "" }, any = false;
    for (const [m, q] of tries) {
      const j = await tp("prices_for_dates", { ...base, ...q });
      if (!j) continue;
      any = true;
      const f = (j.data as Fare[] | undefined)?.[0];
      if (f) { out = { live: true, cur: cur.toUpperCase(), p: Math.round(f.price), url: link(f.link), tr: f.transfers ?? 0, m, dep: (f.departure_at ?? "").slice(0, 10), ret: (f.return_at ?? "").slice(0, 10) }; break; }
    }
    return any ? out : null;
  });
}
