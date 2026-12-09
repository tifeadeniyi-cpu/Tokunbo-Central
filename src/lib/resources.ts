// Resources page (/resources/), ported from the WordPress snippet "TC: Resources page" (snippet 204, tcrs_*).
// The markup matches WordPress's tcrs_render(), so the copied CSS and script work unchanged.
import { sql } from "@/lib/db";

export const RES_CATS: Record<string, [string, string]> = {
  money: ["Money Transfers", "send"],
  calling: ["Calling Home", "phone"],
  banking: ["Banking & Finance", "bank"],
  homebank: ["Banks Back Home", "bank"],
  immigration: ["Immigration", "doc"],
  travel: ["Travel", "plane"],
  education: ["Education", "cap"],
  careers: ["Careers", "bag"],
  shopping: ["Shopping & Shipping", "box"],
  media: ["News & Entertainment", "play"],
  community: ["Community", "users"],
};
export const RES_WHERE: Record<string, string> = { US: "United States", UK: "United Kingdom", CA: "Canada", AU: "Australia", EU: "Europe" };

const ICONS: Record<string, string> = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  send: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h3"/><circle cx="16.5" cy="14.5" r="1.5"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  bank: '<path d="M3 10 12 4l9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18"/>',
  doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
  plane: '<path d="M21 4 3 11l7 2 2 7 3-5 4 3z"/><path d="m10 13 6-6"/>',
  cap: '<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5M22 9v5"/>',
  bag: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  box: '<path d="m3 7 9-4 9 4v10l-9 4-9-4z"/><path d="m3 7 9 4 9-4M12 11v10"/>',
  play: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14a6 6 0 0 1 3.5 6"/>',
  q: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  pin: '<path d="M12 21s-6-5.6-6-11a6 6 0 1 1 12 0c0 5.4-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  arr: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  mega: '<path d="M3 10v4h3l7 5V5L6 10z"/><path d="M16 9a3 3 0 0 1 0 6M19 6a7 7 0 0 1 0 12"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z"/>',
  star: '<path d="m12 3.5 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
};
const ic = (n: string) =>
  `<svg class="tcrs-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] ?? ""}</svg>`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
const decode = (s: string) => s.replace(/&#0?39;|&#8217;/g, "’").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#8211;/g, "–").replace(/&#8212;/g, "—");
const OWN = ["tokunbocentral.com", "tokunbo-central.vercel.app"];

type Row = { wp_id: string | null; id: string; name: string; description: string; url: string; cat: string; regions: string[]; featured: boolean; logo_url: string };

export async function resourcesHtml(qc: string, signedIn: boolean): Promise<string> {
  const rows = (await sql`select id, wp_id, name, description, url, cat, regions, featured, logo_url from resources
    where status = 'publish' order by menu_order, name limit 500`) as Row[];
  const items = rows.map((r, i) => {
    let host = "";
    try { host = r.url ? new URL(r.url).hostname.replace(/^www\./, "") : ""; } catch { host = ""; }
    const logo = r.logo_url || (host ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128` : "");
    return { name: decode(r.name), desc: r.description, url: r.url, host, cat: r.cat, where: r.regions ?? [], feat: r.featured, logo, own: !!host && OWN.some((h) => h.includes(host)), o: i };
  });
  const count: Record<string, number> = {};
  for (const it of items) count[it.cat] = (count[it.cat] ?? 0) + 1;
  if (!RES_CATS[qc]) qc = "";
  const hero = "/wp-content/uploads/2026/10/tokunbo-promote-story.jpg";
  let o = `<div id="tcrs" data-cat="${esc(qc)}">`;
  o += `<header class="tcrs-hero"><div class="tcrs-hi"><p class="tcrs-eye">Diaspora Resources</p><h1>Resources for Life Abroad</h1><p class="tcrs-sub">Discover useful apps, platforms and services for Africans around the world.</p>`;
  o += `<form class="tcrs-sf" role="search" onsubmit="return false"><label class="tcrs-q">${ic("q")}<span class="screen-reader-text">Search resources</span><input type="search" data-tcrs-q placeholder="Search apps, services or keywords…"></label>`;
  o += `<label class="tcrs-sel">${ic("pin")}<span class="screen-reader-text">Where you live</span><select data-tcrs-where><option value="">Where you live</option>`;
  for (const [k, l] of Object.entries(RES_WHERE)) o += `<option value="${esc(k)}">${esc(l)}</option>`;
  o += `</select>${ic("chev")}</label>`;
  o += `<label class="tcrs-sel">${ic("grid")}<span class="screen-reader-text">Category</span><select data-tcrs-catsel><option value="">Select Category</option>`;
  for (const [k, c] of Object.entries(RES_CATS)) o += `<option value="${esc(k)}"${qc === k ? ' selected="selected"' : ""}>${esc(c[0])}</option>`;
  o += `</select>${ic("chev")}</label>`;
  o += `<button type="submit" data-tcrs-go>Search</button></form></div><div class="tcrs-img" style="background-image:url(${hero})" aria-hidden="true"><span class="tcrs-script">Different Journeys,<br>One Community</span></div></header>`;
  o += `<nav class="tcrs-tiles" aria-label="Resource categories"><button type="button" data-tcrs-cat=""${qc ? "" : ' class="on" aria-pressed="true"'}>${ic("grid")}<span>All Resources</span></button>`;
  for (const [k, c] of Object.entries(RES_CATS)) {
    if (!count[k]) continue;
    o += `<button type="button" data-tcrs-cat="${esc(k)}"${qc === k ? ' class="on" aria-pressed="true"' : ""}>${ic(c[1])}<span>${esc(c[0])}</span></button>`;
  }
  o += `</nav><div class="tcrs-grid"><main class="tcrs-main"><div class="tcrs-hd"><div><h2>Explore Trusted Resources</h2><i></i></div><p>Listed for discovery; compare fees, rates and availability directly with each provider.</p><label class="tcrs-sel sm"><span class="screen-reader-text">Sort</span><select data-tcrs-sort><option value="rel">Most Relevant</option><option value="az">A–Z</option><option value="cat">By category</option></select>${ic("chev")}</label></div>`;
  o += `<p class="tcrs-count" aria-live="polite"></p><div class="tcrs-cards">`;
  for (const it of items) {
    const c = RES_CATS[it.cat] ?? ["Resource", "grid"];
    const wl = it.where.length ? it.where.map((w) => RES_WHERE[w] ?? w).join(", ") : "Available worldwide";
    o += `<article class="tcrs-card" data-cat="${esc(it.cat)}" data-where="${esc(it.where.join(","))}" data-name="${esc(it.name.toLowerCase())}" data-text="${esc(`${it.name} ${it.desc} ${c[0]} ${it.host}`.toLowerCase())}" data-o="${it.o}" data-f="${it.feat ? 1 : 0}">`;
    o += `<div class="tcrs-ch"><span class="tcrs-logo">${it.logo ? `<img src="${esc(it.logo)}" alt="" width="64" height="64" loading="lazy" referrerpolicy="no-referrer" data-tcrs-logo>` : ""}<b>${esc(it.name.slice(0, 1).toUpperCase())}</b></span><div><h3>${esc(it.name)}</h3><span class="tcrs-pill c-${esc(it.cat)}">${ic(c[1])}${esc(c[0])}</span></div></div>`;
    o += `<p class="tcrs-d">${esc(it.desc)}</p><p class="tcrs-w">${ic("pin")}${esc(wl)}</p>`;
    if (it.url) o += `<a class="tcrs-go" href="${esc(it.url)}"${it.own ? "" : ' target="_blank" rel="noopener nofollow"'} aria-label="Visit ${esc(it.name)}${it.own ? "" : " (opens in a new tab)"}">${it.own ? "Open" : "Visit Website"} ${ic("arr")}</a>`;
    o += `</article>`;
  }
  o += `</div><div class="tcrs-empty" hidden><h3>No resources match yet</h3><p>Try a different word or category, or suggest one below.</p><button type="button" data-tcrs-open="0">Suggest a Resource</button></div>`;
  o += `<p class="tcrs-fine">Tokunbo Central lists these services to help you discover options. We don’t provide these services ourselves, and inclusion isn’t an endorsement. Fees, rates and availability change, so always check with the provider before you sign up or send money.</p></main>`;
  o += `<aside class="tcrs-rail"><section class="tcrs-box g">${ic("mega")}<div><h2>Suggest a Resource</h2><p>Know a helpful app, platform or service that should be featured? Let us know!</p><button type="button" data-tcrs-open="0">Suggest a Resource ${ic("arr")}</button></div></section>`;
  o += `<section class="tcrs-box r">${ic("bank")}<div><h2>For Service Providers</h2><p>Are you a platform or service provider that serves the African diaspora? Get listed on our Resources page.</p><button type="button" data-tcrs-open="1">Submit Your Platform ${ic("arr")}</button></div></section>`;
  o += `<section class="tcrs-box y">${ic("users")}<div><h2>Community Support</h2><p>Have questions or need recommendations? Join the conversation on Tokunbo Central Community.</p><a href="/community/">Go to Community Forum ${ic("arr")}</a></div></section></aside></div>`;
  const copt = Object.entries(RES_CATS).map(([k, c]) => `<option value="${esc(k)}">${esc(c[0])}</option>`).join("");
  o += `<div class="tcrs-modal" id="tcrs-modal" hidden role="dialog" aria-modal="true" aria-labelledby="tcrs-mh"><form class="tcrs-mb" data-tcrs-form novalidate><button type="button" class="tcrs-x" aria-label="Close">×</button><h2 id="tcrs-mh">Suggest a Resource</h2><p class="tcrs-ms">Tell us about an app, platform or service that helps Africans abroad. Our team reviews every suggestion.</p>`
    + `<label>Name *<input name="name" required maxlength="80" placeholder="e.g. LemFi"></label><label>Website *<input name="url" type="url" required placeholder="https://"></label><label>Category *<select name="cat" required><option value="">Choose a category</option>${copt}</select></label>`
    + `<label>What does it do, and who is it for? *<textarea name="desc" rows="4" required maxlength="400"></textarea></label>${signedIn ? "" : '<label>Your email *<input name="email" type="email" required></label>'}`
    + `<label class="ck"><input type="checkbox" name="provider" value="1"> I work for or represent this company</label><input type="text" name="company_site" tabindex="-1" autocomplete="off" class="tcrs-hp" aria-hidden="true">`
    + `<button type="submit">Send suggestion</button><p class="tcrs-msg" role="status"></p></form></div>`;
  return o + `</div>`;
}
