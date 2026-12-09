// Travel hub, Visa and Passport pages (WordPress snippet 232, tctv_*). The markup matches WordPress's shortcodes so
// the copied CSS and script work unchanged. Country data (WordPress option tctv_data) lives in feed_cache 'travel';
// until WordPress is retired, the first visit copies it from the live passport page, where WordPress publishes it.
import { sql } from "@/lib/db";

export type Mission = { name: string; city: string; url: string | null; passports: boolean | null };
export type Country = {
  name: string; iso: string;
  visa?: { summary?: string; types?: string[]; requirements?: string[]; official_site?: string; official_visa_page?: string; notes?: string };
  passport?: { authority?: string; official_page?: string; summary?: string; requirements?: string[]; missions?: Record<string, Mission[]>; missions_note?: string };
  sources?: string[];
};
export type TravelData = { countries: Country[]; checked: string };

const ICONS: Record<string, string> = {
  plane: '<path d="M21 4 3 11l7 2 2 7 3-5 4 3z"/><path d="m10 13 6-6"/>',
  visa: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="10" r="3.2"/><path d="M8 17h8"/>',
  pass: '<path d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6z"/><circle cx="12.5" cy="10" r="3.5"/><path d="M9 10h7M12.5 6.5c1 1 1.5 2.2 1.5 3.5s-.5 2.5-1.5 3.5M12.5 6.5c-1 1-1.5 2.2-1.5 3.5s.5 2.5 1.5 3.5M9.5 17h6"/>',
  arr: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  chk: '<path d="m5 12 4 4 10-10"/>',
  pin: '<path d="M12 21s-6-5.6-6-11a6 6 0 1 1 12 0c0 5.4-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>',
  q: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
};
const ic = (k: string) =>
  `<svg class="tctv-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k] ?? ""}</svg>`;
const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
const flag = (iso: string) => { const i = iso.replace(/[^A-Za-z]/g, "").toLowerCase(); return i ? `<img class="tctv-flag" src="https://flagcdn.com/w80/${i}.png" alt="" width="40" height="28" loading="lazy">` : ""; };
const okUrl = (u?: string | null) => { const s = (u ?? "").trim(); return /^https?:\/\//i.test(s) ? s : ""; };
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
const trimWords = (s: string, n: number) => { const w = s.trim().split(/\s+/); return w.length > n ? w.slice(0, n).join(" ") + "…" : s.trim(); };

async function seed(): Promise<TravelData | null> {
  const origin = process.env.WP_ORIGIN;
  if (!origin) return null;
  try {
    const r = await fetch(`${origin}/travel/passport/`, { signal: AbortSignal.timeout(10000), cache: "no-store" });
    if (!r.ok) return null;
    const h = await r.text();
    const m = h.match(/<script type="application\/json" id="tctv-json">([\s\S]*?)<\/script>/);
    if (!m) return null;
    const j = JSON.parse(m[1]!) as { c: Country[] };
    if (!Array.isArray(j.c) || !j.c.length) return null;
    const checked = h.match(/embassy websites in ([A-Z][a-z]+ \d{4})/)?.[1] ?? "";
    return { countries: j.c, checked };
  } catch {
    return null;
  }
}

export async function travelData(): Promise<TravelData> {
  const rows = (await sql`select data from feed_cache where key = 'travel'`) as { data: TravelData }[];
  if (rows[0]?.data?.countries?.length) return rows[0].data;
  const d = await seed();
  if (d) {
    await sql`insert into feed_cache (key, data, updated_at) values ('travel', ${JSON.stringify(d)}::jsonb, now())
      on conflict (key) do update set data = excluded.data, updated_at = now()`;
    return d;
  }
  return { countries: [], checked: "" };
}

const page = (slug: string) => `/travel/${slug}/`;
const hero = (eye: string, h1: string, sub: string) =>
  `<header class="tctv-hero"><div class="tctv-hi"><p class="tctv-eye">${esc(eye)}</p><h1>${esc(h1)}</h1><p class="tctv-sub">${esc(sub)}</p></div><div class="tctv-img" style="background-image:url(/wp-content/uploads/2026/10/tokunbo-promote-story.jpg)" aria-hidden="true"></div></header>`;
function tabs(on: string) {
  const t: [string, string, string][] = [["flights", "Flights", "plane"], ["visa", "Visa", "visa"], ["passport", "Passport", "pass"]];
  let o = `<nav class="tctv-tabs" aria-label="Travel sections"><a href="/travel/"${on === "hub" ? ' class="on" aria-current="page"' : ""}>${ic("globe")}Travel home</a>`;
  for (const [k, l, i] of t) o += `<a href="${page(k)}"${on === k ? ' class="on" aria-current="page"' : ""}>${ic(i)}${esc(l)}</a>`;
  return o + "</nav>";
}
const disclaimer = (d: TravelData) =>
  `<p class="tctv-fine">${ic("info")}<span>Information gathered from official government and embassy websites${d.checked ? ` in ${esc(d.checked)}` : ""}. Rules, fees and processing times change often, so always confirm on the official site before you book or apply. Tokunbo Central is not a visa or passport agent.</span></p>`;
const search = (ph: string) =>
  `<label class="tctv-q">${ic("q")}<span class="screen-reader-text">Find a country</span><input type="search" data-tctv-q autocomplete="off" name="tctv_find" placeholder="${esc(ph)}"></label>`;

export function hubHtml(d: TravelData) {
  const n = d.countries.length;
  const cards: [string, string, string, string, string][] = [
    ["flights", "plane", "Flights", "Compare flights home from the UK, US, Canada and Australia to major African cities, with live search links and the best times to book.", "Find flights"],
    ["visa", "visa", "Visa", `Visiting on a US, UK, Canadian or Australian passport? See what you need for ${n} African countries, with links to each official visa portal.`, "Check visa rules"],
    ["passport", "pass", "Passport", "Renew or replace your African passport from abroad: official portals, what to bring, and embassies and consulates where you live.", "Renew a passport"],
  ];
  let o = `<div id="tctv" class="tctv-hub">${hero("Travel", "Travel Home with Confidence", "Flights, visas and passports for Africans abroad, all in one place, linked to official sources.")}${tabs("hub")}<div class="tctv-w"><div class="tctv-hubg">`;
  for (const c of cards) o += `<a class="tctv-hc" href="${page(c[0])}"><span class="ic">${ic(c[1])}</span><h2>${esc(c[2])}</h2><p>${esc(c[3])}</p><span class="go">${esc(c[4])} ${ic("arr")}</span></a>`;
  o += `</div><section class="tctv-more"><div><h2>More travel tools</h2><p>Airlines, booking sites and travel eSIMs we’ve gathered for the diaspora.</p></div><a class="tctv-btn ghost" href="/resources/?cat=travel">Travel resources ${ic("arr")}</a></section>${disclaimer(d)}</div></div>`;
  return o;
}

export function visaHtml(d: TravelData) {
  let o = `<div id="tctv" class="tctv-visa">${hero("Travel · Visa", "Visa Requirements for Visiting Africa", "For diaspora members travelling on a US, UK, Canadian or Australian passport. Pick a country to see what you need and where to apply officially.")}${tabs("visa")}<div class="tctv-w"><div class="tctv-bar">${search("Find a country, e.g. Ghana")}<p class="tctv-cnt" aria-live="polite">${d.countries.length} countries</p></div><div class="tctv-grid">`;
  for (const c of d.countries) {
    const v = c.visa ?? {}, req = v.requirements ?? [];
    const apply = okUrl(v.official_visa_page), site = okUrl(v.official_site);
    o += `<article class="tctv-card" data-name="${esc(c.name.toLowerCase())}" id="visa-${esc(c.iso.toLowerCase())}"><div class="tctv-ch">${flag(c.iso)}<h2>${esc(c.name)}</h2></div>`;
    if (v.types?.length) o += `<p class="tctv-chips">${v.types.slice(0, 3).map((t) => `<span>${esc(t.replace(/\s*\(.*\)$/, ""))}</span>`).join("")}</p>`;
    o += `<p class="tctv-sum">${esc(v.summary ?? "")}</p>`;
    if (req.length) o += `<details class="tctv-req"${req.length <= 4 ? " open" : ""}><summary>What you’ll typically need</summary><ul>${req.map((x) => `<li>${ic("chk")}<span>${esc(x)}</span></li>`).join("")}</ul></details>`;
    if (v.notes) o += `<p class="tctv-note">${esc(v.notes)}</p>`;
    o += `<div class="tctv-acts">${apply ? `<a class="tctv-btn" href="${esc(apply)}" target="_blank" rel="noopener nofollow">Official visa page ${ic("ext")}</a>` : ""}${site && site !== apply ? `<a class="tctv-btn ghost" href="${esc(site)}" target="_blank" rel="noopener nofollow">${esc(host(site))} ${ic("ext")}</a>` : ""}</div>`;
    o += `<p class="tctv-psl"><a href="${page("passport")}#${esc(c.iso.toLowerCase())}">${esc(c.name)} passport renewal ${ic("arr")}</a></p></article>`;
  }
  return o + `</div><p class="tctv-empty" hidden>No country matches that search.</p>${disclaimer(d)}</div></div>`;
}

export function passportHtml(d: TravelData, home: string) {
  let o = `<div id="tctv" class="tctv-pass">${hero("Travel · Passport", "Renew Your African Passport Abroad", "Official portals, what to bring, and the embassies and consulates that handle passports in the US, UK, Canada and Australia.")}${tabs("passport")}<div class="tctv-w"><div class="tctv-bar">${search("Find your country, e.g. Nigeria")}<p class="tctv-cnt" aria-live="polite">${d.countries.length} countries · tap a card for renewal locations</p></div><div class="tctv-grid pp">`;
  d.countries.forEach((c, i) => {
    const p = c.passport ?? {};
    const n = ["US", "UK", "CA", "AU"].reduce((a, k) => a + (p.missions?.[k]?.length ?? 0), 0);
    o += `<button type="button" class="tctv-card tctv-pc" data-name="${esc(c.name.toLowerCase())}" data-i="${i}" id="pp-${esc(c.iso.toLowerCase())}"><span class="tctv-ch">${flag(c.iso)}<span><b>${esc(c.name)}</b><small>${esc(p.authority ?? "")}</small></span></span><span class="tctv-sum">${esc(trimWords(p.summary ?? "", 26))}</span><span class="tctv-meta">${ic("pin")}${n} renewal location${n === 1 ? "" : "s"} in the US, UK, Canada &amp; Australia</span><span class="tctv-btn">View details ${ic("arr")}</span></button>`;
  });
  o += `</div><p class="tctv-empty" hidden>No country matches that search.</p>${disclaimer(d)}</div>`;
  const json = JSON.stringify({ c: d.countries, home, visa: page("visa") }).replace(/</g, "\\u003c");
  return o + `<dialog class="tctv-dlg" id="tctv-dlg" aria-labelledby="tctv-dh"><div class="tctv-db"></div></dialog><script type="application/json" id="tctv-json">${json}</script></div>`;
}
