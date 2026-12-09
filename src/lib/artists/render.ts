import "server-only";
import { sql } from "@/lib/db";
import { esc } from "@/lib/write/core";
import { allProfiles, desc, MIN_FEE, OPTS, releases, socials, sources, type Profile, type Rel, type ShowItem } from "@/lib/artists/data";

/* Public artist pages, ported from WordPress snippets 167 (All Artists + detail) and 171 (booking page).
   Same markup and class names as WordPress so the copied CSS and JS work unchanged. */

export function svg(k: string) {
  const p: Record<string, string> = {
    instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/>',
    tiktok: '<path d="M14 3v11.5a3.5 3.5 0 1 1-3-3.46"/><path d="M14 3c.5 2.6 2.3 4.3 5 4.5"/>',
    x: '<path d="M4 4l16 16M20 4L4 20"/>',
    facebook: '<path d="M15 3h-2.5A3.5 3.5 0 0 0 9 6.5V9H6.5v3.5H9V21h3.5v-8.5H15l.5-3.5h-3V7a1 1 0 0 1 1-1H15z"/>',
    website: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    youtube: '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10 9.5l5 2.5-5 2.5z" fill="currentColor"/>',
    spotify: '<circle cx="12" cy="12" r="9"/><path d="M7.5 9.5c3-1 6.5-.7 9 .8M8 12.5c2.5-.7 5.2-.4 7.3.8M8.5 15.3c2-.5 4-.3 5.6.6"/>',
    apple: '<path d="M15.5 12.7c0-2.2 1.8-3.2 1.9-3.3-1-1.5-2.6-1.7-3.2-1.7-1.4-.1-2.6.8-3.3.8-.7 0-1.7-.8-2.9-.8-1.5 0-2.9.9-3.7 2.2-1.6 2.7-.4 6.8 1.1 9 .8 1.1 1.6 2.3 2.8 2.2 1.1 0 1.5-.7 2.9-.7 1.3 0 1.7.7 2.9.7s2-1.1 2.7-2.2c.9-1.3 1.2-2.5 1.2-2.6 0 0-2.4-.9-2.4-3.6zM13.4 6.2c.6-.7 1-1.7.9-2.7-.9 0-1.9.6-2.6 1.3-.6.6-1.1 1.6-.9 2.6 1 .1 2-.5 2.6-1.2z" fill="currentColor" stroke="none"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    play: '<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
    pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    star: '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
    disc: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    share: '<path d="M7 17L17 7M9 7h8v8"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p[k] ?? ""}</svg>`;
}
export const crown = () => '<svg class="tcap-crown" viewBox="0 0 40 26" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" d="M3 22 1.5 6l9.5 8L20 2l9 12 9.5-8L37 22z"/></svg>';

const ucfirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const day = (d: string) => new Date(`${d}T12:00:00Z`);
const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleString("en-US", { timeZone: "UTC", ...o });
const trim48 = (s: string) => { const w = s.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean); return w.length > 48 ? w.slice(0, 48).join(" ") + "…" : w.join(" "); };
const today = () => new Date().toISOString().slice(0, 10);

/** Bios are written by artists' teams: keep simple formatting only, then add paragraphs like wpautop. */
export function safeBio(h: string) {
  let s = h.replace(/<(script|style|iframe|object)[\s\S]*?<\/\1>/gi, "");
  s = s.replace(/<(\/?)([a-z0-9]+)([^>]*)>/gi, (_m, close: string, tag: string, attrs: string) => {
    const t = tag.toLowerCase();
    if (!["p", "br", "strong", "b", "em", "i", "ul", "ol", "li", "a", "blockquote", "h3", "h4"].includes(t)) return "";
    if (t === "a" && !close) { const href = /href\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1] ?? ""; return /^https?:\/\//i.test(href) ? `<a href="${esc(href)}" target="_blank" rel="noopener nofollow">` : "<a>"; }
    return `<${close}${t}>`;
  });
  if (!/<p[\s>]/i.test(s)) s = s.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean).map((x) => `<p>${x.replace(/\n/g, "<br>")}</p>`).join("");
  return s;
}

/* ---------- spotlight (snippet 161's settings) ---------- */
export const AOTM = {
  artist: "Aremmic", tagline: "Faith. Inspiration. Impact.", photo: 4820,
  bio: "Nigerian-born and based in Dallas, Aremmic builds not just songs but altars: worship that fills hearts and makes faith feel near.",
  releases: [
    { t: "Ta Lo Tu", f: "feat. Tope Alabi", apple: "https://music.apple.com/us/album/taloto-single/6801232049", art: "https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/32/a0/83/32a0832a-5f6d-3881-77d1-6a81c25d6f5c/8721554112460.png/600x600bb.jpg" },
    { t: "So Good", f: "feat. Grace Idowu", apple: "https://music.apple.com/us/album/so-good-live-single/6817362458", art: "https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/b6/4e/66/b64e66e0-439b-189e-9a7a-1a8174c871d9/8721639090065.png/600x600bb.jpg" },
    { t: "Holy Vessel", f: "", apple: "https://music.apple.com/us/album/holy-vessel-single/6774577794", art: "https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/90/4d/18/904d181b-a820-a6db-6b4a-df737af32066/8721555086043.png/600x600bb.jpg" },
    { t: "Echoes of Love", f: "", apple: "https://music.apple.com/us/album/echoes-of-love-single/1743497083", art: "https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/7f/05/74/7f0574bc-edb7-9465-f914-accb0816d398/artwork.jpg/600x600bb.jpg" },
  ],
};

/* ---------- All Artists ---------- */
export async function archiveHtml() {
  const all = await allProfiles();
  let o = "";
  const [ph] = (await sql`select source_url from media where wp_id = ${AOTM.photo}`) as { source_url: string }[];
  const sp = all.find((p) => p.key === AOTM.artist || p.name === AOTM.artist);
  const photo = (ph?.source_url ?? "").replace(/^https?:\/\/(www\.)?tokunbocentral\.com/, "");
  o += `<section class="tcap-hero"><div class="tcap-w tcap-hin"><div class="tcap-htx"><p class="tcap-kick">${crown()} Artist Spotlight</p><h2 class="tcap-hn">${esc(AOTM.artist)}</h2><p class="tcap-ht">${esc(AOTM.tagline)}</p><p class="tcap-hb">${esc(AOTM.bio)}</p><a class="tcap-btn gold" href="${esc(sp?.url ?? "#")}">View Artist Profile ${svg("arrow")}</a></div>`;
  o += `<div class="tcap-hart"><div class="tcap-hph"><img src="${esc(photo)}" alt="${esc(AOTM.artist)}" width="600" height="600"><span class="tcap-sig" style="font-family:'Great Vibes',cursive!important">${esc(AOTM.artist)}</span></div>`;
  AOTM.releases.slice(0, 4).forEach((r, i) => { o += `<a class="tcap-bub b${i}" href="${esc(r.apple)}" target="_blank" rel="noopener" style="background-image:url(${esc(r.art)})"><span class="t">${esc(r.t)}${r.f ? `<small>${esc(r.f)}</small>` : ""}</span><span class="pb">${svg("play")}</span></a>`; });
  o += "</div></div></section>";
  const genres = new Map<string, number>();
  for (const p of all) genres.set(p.glabel, (genres.get(p.glabel) ?? 0) + 1);
  const gs = [...genres.entries()].sort((a, b) => b[1] - a[1]);
  o += `<section class="tcap-w tcap-dir"><div class="tcap-dh"><div><h1>Artists</h1><p>Discover and support African artists making an impact around the world.</p></div><label class="tcap-search">${svg("search")}<span class="screen-reader-text">Search artists</span><input type="search" id="tcap-q" placeholder="Search artists, genres or places…" autocomplete="off"></label></div>`;
  o += `<div class="tcap-fl"><div class="tcap-chips" role="group" aria-label="Filter by genre"><button type="button" class="on" data-g="">All Artists</button>`;
  for (const [g] of gs) o += `<button type="button" data-g="${esc(g.toLowerCase())}">${esc(g)}</button>`;
  o += `<button type="button" data-g="__em">Emerging</button><button type="button" data-g="__claimed">Verified</button></div><label class="tcap-sort">Sort by <select id="tcap-sort"><option value="feat">Featured</option><option value="new">Latest release</option><option value="az">A – Z</option></select></label></div>`;
  o += `<div class="tcap-grid" id="tcap-grid">`;
  all.forEach((p, i) => {
    const loc = p.base ? `Based in ${p.base}` : p.roots ? `${p.roots}-rooted` : "";
    const q = `${p.name} ${p.glabel} ${p.roots} ${p.base}`.toLowerCase();
    o += `<article class="tcap-card${p.feat ? " feat" : ""}" data-i="${i}" data-n="${esc(p.name.toLowerCase())}" data-g="${esc(p.glabel.toLowerCase())}" data-q="${esc(q)}" data-d="${esc(p.release?.date ?? "")}" data-em="${p.em ? 1 : 0}" data-c="${p.claimed ? 1 : 0}">`;
    o += `<a class="tcap-cph" href="${esc(p.url)}" aria-label="${esc(p.name)}"><img src="${esc(p.img)}" alt="" loading="lazy" width="300" height="300">${p.claimed ? `<span class="tcap-vb" title="Verified profile">${svg("check")}</span>` : ""}${p.feat ? `<span class="tcap-ftag">${crown()} Spotlight</span>` : ""}</a>`;
    o += `<div class="tcap-cb"><h3><a href="${esc(p.url)}">${esc(p.name)}</a>${p.claimed ? `<span class="tcap-vchip" title="Verified artist">${svg("check")}</span>` : ""}</h3><p class="g">${esc(p.glabel + (p.em ? " · Emerging" : ""))}</p>${loc ? `<p class="l">${svg("pin")}${esc(loc)}</p>` : '<p class="l">&nbsp;</p>'}<div class="tcap-cbtn"><a class="tcap-btn outline sm" href="${esc(p.url)}">View Profile</a>${p.claimed ? `<a class="tcap-btn wine sm" href="${esc(p.url)}book/">${svg("cal")} Book</a>` : `<a class="tcap-btn gold sm" href="${esc(p.url)}#claim">Claim profile</a>`}</div></div></article>`;
  });
  o += `</div><p class="tcap-none" hidden>No artists match your search yet. Know an artist we should feature? <a href="/promote-your-music/">Tell us</a>.</p><div class="tcap-more"><button type="button" id="tcap-more">Show more artists</button></div></section>`;
  o += `<section class="tcap-w"><div class="tcap-cta"><div class="tcap-ctai">${svg("music")}</div><div class="tcap-ctat"><h2>Are you an artist?</h2><p>Claim your profile for free, keep your bio and photos up to date, and receive booking requests from event organisers around the world.</p></div><div class="tcap-ctab"><button type="button" class="tcap-btn gold" id="tcap-findme">Find &amp; claim your profile ${svg("arrow")}</button><a class="tcap-btn ghost" href="/promote-your-music/">Not listed? Get your music listed</a></div></div></section>`;
  const rel = all.filter((p) => p.release?.art).sort((a, b) => b.release!.date.localeCompare(a.release!.date));
  if (rel.length) {
    o += `<section class="tcap-w tcap-rel"><div class="tcap-sh"><div><h2>New Releases</h2><p>The latest singles, EPs and albums from our artists.</p></div><a href="/music/">Browse music ${svg("arrow")}</a></div><div class="tcap-relg">`;
    for (const p of rel.slice(0, 5)) { const r = p.release!; o += `<a class="tcap-rc" href="${esc(r.apple || p.url)}" target="_blank" rel="noopener"><span class="im" style="background-image:url(${esc(r.art)})"><span class="pb">${svg("play")}</span></span><b>${esc(r.title)}</b><small>${esc(`${p.name} · ${r.type}`)}</small></a>`; }
    o += "</div></section>";
  }
  return o;
}

/* ---------- showcase cards (snippet 171) ---------- */
export function showCard(it: ShowItem) {
  if (it.type === "video" && it.yt) return `<figure class="tcap-v"><button type="button" class="tcap-vt" data-yt="${esc(it.yt)}" style="background-image:url(${esc(it.art)})" aria-label="Play ${esc(it.title)}"><span class="pb">${svg("play")}</span></button><figcaption><b>${esc(it.title)}</b><small>${esc(it.sub)}</small></figcaption></figure>`;
  return `<a class="tcab-song" href="${esc(it.url)}" target="_blank" rel="noopener"><span class="im" style="background-image:url(${esc(it.art)})"><span class="pb">${svg("play")}</span></span><b>${esc(it.title)}</b><small>${esc(ucfirst(it.src))}</small></a>`;
}

async function eventsFor(name: string) {
  return (await Promise.resolve(sql`select e.title, e.path, e.starts_at, coalesce(v.city, '') city, coalesce(v.state, '') region, coalesce(v.country, '') country
    from public_events e left join venues v on v.wp_id = e.venue_wp_id where e.title ilike ${"%" + name.replace(/[%_\\]/g, "") + "%"} and coalesce(e.ends_at, e.starts_at) >= now() order by e.starts_at limit 6`).catch(() => [])) as { title: string; path: string; starts_at: string; city: string; region: string; country: string }[];
}

/* ---------- Artist detail ---------- */
export async function singleHtml(p: Profile, viewer: { name: string; email: string } | null) {
  let rels: Rel[] = await releases(p.apple);
  if (!rels.length && p.release) rels = [{ title: p.release.title, type: p.release.type, date: p.release.date, art: p.release.art, url: p.release.apple, by: p.name }];
  const soc = socials(p);
  const tag = p.tagline || ucfirst(desc(p));
  const auto = `${p.name} is a ${desc(p)}.` + (rels.length ? ` Their latest release is "${rels[0]!.title}" (${fmt(day(rels[0]!.date), { month: "long", year: "numeric" })}).` : "");
  const short = p.bio ? trim48(p.bio) : auto;
  const [ev, all] = await Promise.all([eventsFor(p.name), allProfiles()]);
  const sim = all.filter((q) => q.id !== p.id && q.glabel === p.glabel).slice(0, 6);
  const follow = soc.spotify || soc.instagram || soc.youtube || "";
  const kick = [p.glabel, p.roots ? `${p.roots}-rooted` : "", p.base ? `Based in ${p.base}` : ""].filter(Boolean);
  const bookUrl = `${p.url}book/`;

  let o = `<div class="tcap-w tcap-bc"><a href="/">Home</a> <span>›</span> <a href="/artists/">Artists</a> <span>›</span> <b>${esc(p.name)}</b></div>`;
  o += `<section class="tcap-ah"><div class="tcap-w tcap-ahin"><div class="tcap-atx"><p class="tcap-kick">${crown()} ${esc(kick.join(" · "))}</p><h1>${esc(p.name)}${p.claimed ? `<span class="tcap-vb big" title="Verified profile">${svg("check")}</span>` : ""}</h1><p class="tcap-at">${esc(tag)}</p><p class="tcap-ab">${esc(short)}</p>`;
  if (Object.keys(soc).length) { o += '<p class="tcap-soc">'; for (const [k, u] of Object.entries(soc)) o += `<a href="${esc(u)}" target="_blank" rel="noopener" aria-label="${esc(ucfirst(k))}">${svg(k)}</a>`; o += "</p>"; }
  o += `<p class="tcap-acts">${p.claimed ? (p.book ? `<a class="tcap-btn wine" href="${esc(bookUrl)}">${svg("cal")} Book ${esc(p.name)}</a>` : "") : '<button type="button" class="tcap-btn wine" data-claim>Claim this profile</button>'}${follow ? `<a class="tcap-btn outline" href="${esc(follow)}" target="_blank" rel="noopener">Follow ${svg("heart")}</a>` : ""}<button type="button" class="tcap-btn outline" id="tcap-share" data-url="https://tokunbocentral.com${esc(p.url)}" data-title="${esc(p.name + " on Tokunbo Central")}">Share ${svg("share")}</button></p></div>`;
  o += `<div class="tcap-aph"><div class="tcap-ring"><img src="${esc(p.img)}" alt="${esc(p.name)}" width="600" height="600"><span class="tcap-sig" style="font-family:'Great Vibes',cursive!important">${esc(p.name)}</span></div></div>`;
  const facts: [string, string, string][] = [["music", p.glabel, "Genre"]];
  if (p.roots) facts.push(["globe", p.roots, "Heritage"]);
  if (p.base) facts.push(["pin", p.base, "Based in"]);
  if (rels.length) facts.push(["disc", rels[0]!.title, `Latest release · ${fmt(day(rels[0]!.date), { month: "short", year: "numeric" })}`]);
  o += '<aside class="tcap-facts">';
  for (const f of facts) o += `<div><span class="i">${svg(f[0])}</span><p><b>${esc(f[1])}</b><small>${esc(f[2])}</small></p></div>`;
  o += p.claimed ? `<p class="tcap-fv">${svg("check")} Verified profile</p>` : '<button type="button" class="tcap-fclaim" data-claim>Is this you? Claim this profile — free</button>';
  o += "</aside></div></section>";

  const tabs: [string, string][] = [["music", "Music"], ["about", "About"]];
  if (p.videos.length) tabs.push(["videos", "Videos"]);
  if (p.gallery.length) tabs.push(["photos", "Photos"]);
  if (ev.length) tabs.push(["events", "Events"]);
  tabs.push(["book", "Book"]);
  o += '<nav class="tcap-tabs"><div class="tcap-w" role="tablist">';
  tabs.forEach(([k, l], i) => { o += `<button type="button" role="tab" id="tt-${k}" aria-controls="tp-${k}" aria-selected="${i ? "false" : "true"}" tabindex="${i ? "-1" : "0"}" data-tab="${k}">${esc(l)}</button>`; });
  o += '</div></nav><div class="tcap-w tcap-panels">';

  const extra = p.showcase.length ? `<div class="tcap-sh"><h2>Featured by ${esc(p.name)}</h2></div><div class="tcab-sc">${p.showcase.map(showCard).join("")}</div>` : "";
  o += `<section class="tcap-p" id="tp-music" role="tabpanel" aria-labelledby="tt-music">${extra}<div class="tcap-sh"><h2>Latest Releases</h2>${p.links.apple ? `<a href="${esc(p.links.apple)}" target="_blank" rel="noopener">View all on Apple Music ${svg("arrow")}</a>` : ""}</div>`;
  if (rels.length) {
    o += '<div class="tcap-rg">';
    for (const r of rels.slice(0, 8)) {
      const qq = encodeURIComponent(`${p.name} ${r.title}`), up = day(r.date).getTime() > Date.now();
      o += `<article class="tcap-rl"><a class="im" href="${esc(r.url)}" target="_blank" rel="noopener" style="background-image:url(${esc(r.art)})"><span class="pb">${svg("play")}</span>${up ? `<span class="soon">Out ${esc(fmt(day(r.date), { month: "short", day: "numeric" }))}</span>` : ""}</a><div class="tx"><b>${esc(r.title)}</b><small>${esc(`${r.type} · ${fmt(day(r.date), { month: "short", day: "numeric", year: "numeric" })}`)}${r.by && r.by !== p.name ? ` · ${esc(r.by)}` : ""}</small></div><div class="pl"><a href="https://open.spotify.com/search/${qq}" target="_blank" rel="noopener">${svg("spotify")}<span>Spotify</span></a><a href="${esc(r.url)}" target="_blank" rel="noopener">${svg("apple")}<span>Apple Music</span></a><a href="https://www.youtube.com/results?search_query=${qq}" target="_blank" rel="noopener">${svg("youtube")}<span>YouTube</span></a><a href="https://music.amazon.com/search/${qq}" target="_blank" rel="noopener">${svg("music")}<span>Amazon</span></a></div></article>`;
    }
    o += "</div>";
  } else o += '<p class="tcap-empty">Releases will appear here soon.</p>';
  o += "</section>";

  o += `<section class="tcap-p" id="tp-about" role="tabpanel" aria-labelledby="tt-about" hidden><div class="tcap-about"><div class="tcap-bio"><h2>About ${esc(p.name)}</h2>${p.bio ? safeBio(p.bio) : `<p>${esc(auto)}</p>${p.claimed ? "" : `<p class="tcap-note">This profile is put together by Tokunbo Central from public sources. ${esc(p.name)} or their team can claim it for free to add a full biography, photos and booking details.</p>`}`}</div><div class="tcap-side">`;
  if (p.quote) o += `<blockquote class="tcap-quote"><span class="qm">“</span><p>${esc(p.quote)}</p><cite>— ${esc(p.name)}</cite></blockquote>`;
  if (!p.claimed) o += `<div class="tcap-claimbox"><h3>Is this your profile?</h3><p>Claim it for free to update your bio and photos, set booking preferences and accept or decline booking requests.</p><button type="button" class="tcap-btn green" data-claim>Claim this profile ${svg("arrow")}</button></div>`;
  o += "</div></div></section>";

  if (p.videos.length) {
    o += `<section class="tcap-p" id="tp-videos" role="tabpanel" aria-labelledby="tt-videos" hidden><div class="tcap-sh"><h2>Latest Videos</h2>${p.links.youtube ? `<a href="${esc(p.links.youtube)}" target="_blank" rel="noopener">YouTube channel ${svg("arrow")}</a>` : ""}</div><div class="tcap-vg">`;
    for (const v of p.videos.slice(0, 9)) o += `<figure class="tcap-v"><button type="button" class="tcap-vt" data-yt="${esc(v.id)}" style="background-image:url(https://i.ytimg.com/vi/${esc(v.id)}/hqdefault.jpg)" aria-label="Play ${esc(v.title)}"><span class="pb">${svg("play")}</span></button><figcaption><b>${esc(v.title)}</b>${v.t ? `<small>${esc(fmt(new Date(v.t * 1000), { month: "short", day: "numeric", year: "numeric" }))}</small>` : ""}</figcaption></figure>`;
    o += "</div></section>";
  }
  if (p.gallery.length) {
    o += '<section class="tcap-p" id="tp-photos" role="tabpanel" aria-labelledby="tt-photos" hidden><div class="tcap-sh"><h2>Photos</h2></div><div class="tcap-gal">';
    for (const g of p.gallery) o += `<a href="${esc(g)}" target="_blank" rel="noopener"><img src="${esc(g)}" alt="${esc(p.name)}" loading="lazy"></a>`;
    o += "</div></section>";
  }
  if (ev.length) {
    o += `<section class="tcap-p" id="tp-events" role="tabpanel" aria-labelledby="tt-events" hidden><div class="tcap-sh"><h2>Upcoming Events</h2><a href="/events/">All events ${svg("arrow")}</a></div><ul class="tcap-ev">`;
    for (const e of ev) { const s = new Date(e.starts_at), reg = e.region || e.country; o += `<li><span class="d"><small>${esc(fmt(s, { month: "short" }).toUpperCase())}</small><b>${esc(fmt(s, { day: "numeric" }))}</b></span><div><b>${esc(e.title)}</b><small>${esc((e.city + (e.city && reg ? ", " : "") + reg).trim())}</small></div><a class="tcap-btn outline sm" href="${esc(e.path)}">Details</a></li>`; }
    o += "</ul></section>";
  }
  o += `<section class="tcap-p" id="tp-book" role="tabpanel" aria-labelledby="tt-book" hidden>${bookGate(p)}</section></div>`;
  if (sim.length) {
    o += `<section class="tcap-w tcap-sim"><div class="tcap-sh"><h2>Similar Artists</h2><a href="/artists/">View all artists ${svg("arrow")}</a></div><div class="tcap-simg">`;
    for (const q of sim) o += `<a href="${esc(q.url)}"><span style="background-image:url(${esc(q.img)})"></span><b>${esc(q.name)}</b><small>${esc(q.base || q.glabel)}</small></a>`;
    o += "</div></section>";
  }
  if (!p.claimed) o += await claimDialog(p, viewer);
  return o + `<script>window.TCAP={ajax:"/api/artists/",artist:${p.id}};</script>`;
}

function bookGate(p: Profile) {
  if (!p.claimed) return `<div class="tcap-gate"><span class="i">${svg("cal")}</span><h2>Bookings open after verification</h2><p>To protect artists and organisers, booking requests are only accepted once ${esc(p.name)} or their team claims and verifies this profile.</p><p><button type="button" class="tcap-btn green" data-claim>Are you ${esc(p.name)}? Claim this profile — free</button></p><p class="tcap-gs">Organisers: want to reach this artist now? Email <a href="mailto:info@tokunbocentral.com">info@tokunbocentral.com</a> and we will try to connect you.</p></div>`;
  if (p.book) return `<div class="tcap-gate"><span class="i">${svg("cal")}</span><h2>Book ${esc(p.name)}</h2><p>Send a booking request with your event details, honorarium offer and travel arrangements. The artist's team reviews every request.</p><p><a class="tcap-btn wine" href="${esc(p.url)}book/">${svg("cal")} Start booking request</a></p></div>`;
  return `<div class="tcap-card-c"><h2>Bookings</h2><p>${esc(p.name)} is not taking booking requests through Tokunbo Central right now.</p></div>`;
}

/** Claim dialog. Claims are linked to a member account, so guests are asked to sign in or join first. */
export async function claimDialog(p: Profile, viewer: { name: string; email: string } | null) {
  const src = await sources(p);
  let o = `<dialog class="tcap-dlg" id="tcap-claim" aria-labelledby="tcap-claim-h"><form id="tcap-cform" novalidate><button type="button" class="x" data-close aria-label="Close">×</button><p class="tcap-kick">${crown()} Free · Verified</p><h2 id="tcap-claim-h">Claim ${esc(p.name)}</h2><p>Claiming is free. To protect artists, every claim is verified. Once verified, the profile gets a <b>Verified</b> badge and organisers can send booking requests.</p><div class="tcap-what"><p class="tcap-what-h">${svg("music")} What claiming your profile means</p><ul><li><b>It’s your page in our network.</b> Tokunbo Central lists African and diaspora artists so our community can discover them. Claiming lets you, or your team, look after what appears on yours.</li><li><b>More visibility with Africans around the world.</b> We use your profile to feature you across Tokunbo Central: on the Artists and Music pages, in new release, trending and event sections, in community posts, and to event organisers looking for artists to book.</li><li><b>It doesn’t replace anything you already use.</b> Your website, streaming and social pages, label, management and booking agents stay exactly as they are. Your profile links out to them, and we send fans there to listen, follow and buy.</li><li><b>You stay in control.</b> Keep your bio, photos and links up to date, choose whether to take booking requests, and accept or decline each one. Claiming is free.</li></ul></div>`;
  if (!viewer) {
    const back = encodeURIComponent(`${p.url}#claim`);
    o += `<p class="tcap-guide"><span>Claims are linked to your Tokunbo Central account, so you can manage the profile and booking requests afterwards. Please sign in or join free first.</span></p><p class="tcap-nav"><button type="button" class="tcap-btn outline" data-close>Cancel</button><a class="tcap-btn outline" href="/sign-up/?redirect_to=${back}">Join free</a><a class="tcap-btn green" href="/sign-in/?redirect_to=${back}">Sign in to claim</a></p></form></dialog>`;
    return o;
  }
  o += `<input type="text" name="website_url" class="tcap-hp" tabindex="-1" autocomplete="off" aria-hidden="true"><div class="tcap-g2">`;
  o += `<label class="tcap-fld"><span>Your name <i>*</i></span><input name="c[name]" required maxlength="100" value="${esc(viewer.name)}"></label>`;
  o += `<label class="tcap-fld"><span>Your role <i>*</i></span><select name="c[role]" required><option value="">Choose…</option><option>${OPTS.claim_role!.map(esc).join("</option><option>")}</option></select></label>`;
  o += `<label class="tcap-fld"><span>Your email <i>*</i></span><input type="email" name="c[email]" required value="${esc(viewer.email)}" readonly><small>Booking emails go to your account email.</small></label>`;
  o += '<label class="tcap-fld"><span>Phone</span><input type="tel" name="c[phone]"></label></div>';
  o += '<fieldset class="tcap-vm"><legend>How would you like to verify?</legend>';
  let first = true;
  const opt = (v: string, title: string, d: string, tag: string) => { const h = `<label class="tcap-vo"><input type="radio" name="c[method]" value="${v}"${first ? " checked" : ""}><span><b>${title}${tag ? ` <em>${tag}</em>` : ""}</b><small>${d}</small></span></label>`; first = false; return h; };
  if (src.youtube) o += opt("youtube", "Official YouTube channel", "Add a short code to the channel description and we check it automatically. Takes about 2 minutes.", "Instant");
  if (src.website) {
    o += opt("site_email", `Email at ${esc(src.website.host)}`, "We email a link to an address at the official website domain.", "Instant");
    o += opt("site_code", `Code on ${esc(src.website.host)}`, "Add a short code to the official website home page.", "Instant");
  }
  o += opt("manual", "Manual review", "Share a link that proves your connection, e.g. your distributor or label page (DistroKid, TuneCore, CD Baby, Spotify for Artists screenshot link) or the artist's official social account. Reviewed within 2 working days.", "");
  o += "</fieldset>";
  if (src.website) o += `<label class="tcap-fld c-se"><span>Email at ${esc(src.website.host)} <i>*</i></span><input type="email" name="c[site_email]" placeholder="you@${esc(src.website.host)}"></label>`;
  o += '<label class="tcap-fld c-man"><span>Proof link <i>*</i></span><input type="url" name="c[proof]" placeholder="https://"></label><label class="tcap-fld c-man"><span>Message</span><textarea name="c[message]" rows="2" maxlength="1000" placeholder="Anything that helps us verify you quickly"></textarea></label>';
  o += '<p class="tcap-msg" role="alert"></p><p class="tcap-nav"><button type="button" class="tcap-btn outline" data-close>Cancel</button><button type="submit" class="tcap-btn green">Continue</button></p></form>';
  o += `<div class="tcap-cstep" hidden><button type="button" class="x" data-close aria-label="Close">×</button><p class="tcap-kick">${crown()} Verify</p><h2>Almost there</h2><p class="tcap-cmsg"></p><div class="tcap-code" hidden><code></code><button type="button" class="tcap-btn outline sm" data-copy>Copy code</button></div><p class="tcap-where" hidden><a target="_blank" rel="noopener">Open the official page ${svg("share")}</a></p><p class="tcap-msg" role="alert"></p><p class="tcap-nav"><button type="button" class="tcap-btn outline" data-close>Close</button><button type="button" class="tcap-btn green" data-verify hidden>Verify now</button></p></div></dialog>`;
  return o;
}

/* ---------- booking page (/artists/{slug}/book/) ---------- */
function abIcon(k: string) {
  const p: Record<string, string> = {
    concert: '<path d="M14 4l6 6-9 9-6-6z"/><path d="M5 13l-2 8 8-2"/>',
    church: '<path d="M12 2v4M10 4h4M5 21V11l7-5 7 5v10"/><path d="M10 21v-5h4v5"/>',
    conference: '<circle cx="12" cy="7" r="2.5"/><circle cx="5" cy="9" r="2"/><circle cx="19" cy="9" r="2"/><path d="M7.5 16a4.5 4.5 0 0 1 9 0v2h-9zM2 18v-1.5A3 3 0 0 1 5 13.5M22 18v-1.5a3 3 0 0 0-3-3"/>',
    festival: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2"/>',
    corporate: '<rect x="4" y="3" width="10" height="18"/><path d="M14 9h6v12h-6M7 7h4M7 11h4M7 15h4"/>',
    workshop: '<rect x="3" y="4" width="18" height="12" rx="1"/><path d="M8 20h8M12 16v4M7 9h10M7 12h6"/>',
    media: '<rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="12" cy="13.5" r="3.5"/><path d="M8 7l2-3h4l2 3"/>',
    private: '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2 20a6 6 0 0 1 12 0M10 20a6 6 0 0 1 12 0"/>',
    virtual: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/><path d="M10 8l4 2-4 2z" fill="currentColor"/>',
    other: '<circle cx="12" cy="12" r="9"/><circle cx="8" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="16" cy="12" r="1" fill="currentColor"/>',
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p[k] ?? ""}</svg>`;
}
const TYPES: [string, string, string][] = [["concert", "Concert / live event", "Concerts"], ["church", "Church program", "Church Programs"], ["conference", "Conference", "Conference"], ["festival", "Festival", "Festivals"], ["corporate", "Corporate event", "Corporate Events"], ["workshop", "Workshop / panel", "Workshops & Panels"], ["media", "Media appearance", "Media Appearances"], ["private", "Private event / wedding", "Private Events"], ["virtual", "Virtual event", "Virtual Events"], ["other", "Other", "Other"]];
const sel = (n: string, opts: string[], req = true, ph = "Select…") => `<select name="b[${n}]"${req ? " required" : ""}><option value="">${esc(ph)}</option>${opts.map((v) => `<option>${esc(v)}</option>`).join("")}</select>`;
const fld = (label: string, control: string, req = false, cls = "", hint = "") => `<label class="tcap-fld ${cls}"><span>${esc(label)}${req ? " <i>*</i>" : ""}</span>${control}${hint ? `<small>${esc(hint)}</small>` : ""}</label>`;

function bookForm(p: Profile) {
  const name = esc(p.name);
  if (!p.claimed) return `<div class="tcab-card tcab-gate"><h2>Book ${name}</h2><p>Bookings open once ${name} or their team claims and verifies this profile. This protects artists and organisers.</p><p><button type="button" class="tcap-btn green" data-claim>Are you ${name}? Claim this profile</button></p><p class="tcab-small">Organisers: email <a href="mailto:info@tokunbocentral.com">info@tokunbocentral.com</a> and we will try to connect you.</p></div>`;
  if (!p.book) return `<div class="tcab-card tcab-gate"><h2>Book ${name}</h2><p>${name} is not taking booking requests through Tokunbo Central right now.</p></div>`;
  const O = OPTS as Record<string, string[]>;
  let o = `<div class="tcab-card"><h2>Book ${name}</h2><p class="tcab-small">Fill out the form below and ${name}'s team will review your request. Fields marked <i>*</i> are required.</p>`;
  o += `<form id="tcab-bform" class="tcab-form" novalidate data-mins="${esc(JSON.stringify(MIN_FEE))}"><input type="text" name="website_url" class="tcap-hp" tabindex="-1" autocomplete="off" aria-hidden="true">`;
  o += "<h3>Your details</h3>" + fld("Your name", '<input name="b[contact_name]" required autocomplete="name" placeholder="Enter your full name">', true) + fld("Email address", '<input type="email" name="b[email]" required autocomplete="email" placeholder="Enter your email address">', true) + fld("Phone number", '<input type="tel" name="b[phone]" required autocomplete="tel" placeholder="+1 (210) 555-0123">', true) + '<label class="tcap-fld tcap-chk"><input type="checkbox" name="b[whatsapp]" value="1"> <span>Reachable on WhatsApp</span></label>' + fld("Organisation / church / company", '<input name="b[org]" placeholder="Enter organisation name">') + fld("Your role", sel("role", O.role!, false));
  o += "<h3>Event</h3>" + fld("Event name", '<input name="b[event_name]" required maxlength="140" placeholder="e.g. Harvest Praise Night">', true) + fld("Event type", sel("event_type", TYPES.map((t) => t[1])), true) + '<div class="tcab-2">' + fld("Event date", `<input type="date" name="b[date]" required min="${today()}">`, true) + fld("Start time", '<input type="time" name="b[start_time]">') + "</div>" + fld("Performance length", sel("set_length", O.set_length!), true) + '<div class="tcab-2">' + fld("City", '<input name="b[city]" required placeholder="City">', true) + fld("Country", '<input name="b[country]" required placeholder="Country" list="tcab-cl"><datalist id="tcab-cl"><option>United States</option><option>United Kingdom</option><option>Canada</option><option>Australia</option><option>Ireland</option><option>Germany</option><option>Netherlands</option><option>Nigeria</option><option>Ghana</option><option>South Africa</option><option>Kenya</option></datalist>', true) + "</div>" + fld("Venue name & address", '<input name="b[venue_name]" placeholder="Venue (or online platform)">') + fld("Expected audience size", sel("attendance", O.attendance!), true) + fld("Is the event free or charged?", sel("admission", O.admission!), true) + fld("Ticket price", '<input name="b[ticket_price]" placeholder="e.g. $25 – $60">', true, "cond c-ticket") + fld("Event website or social link", '<input type="url" name="b[event_link]" placeholder="https://">');
  o += "<h3>Your offer</h3>" + fld("Type of offer", sel("fee_type", O.fee_type!), true) + `<div class="tcap-fld tcap-fee"><span>Proposed honorarium <i class="feereq">*</i></span><div class="tcap-money">${sel("currency", O.currency!, false, "USD")}<input name="b[fee_amount]" inputmode="decimal" placeholder="Enter the amount you are offering"></div></div><div class="tcab-note">${svg("star")}<p><b>Minimum honorarium: <span class="tcab-min">USD 1,000</span></b> (or local equivalent).<br>Please include the honorarium you are offering so we can be transparent. Your offer will be reviewed alongside the event details, travel requirements and other logistics.</p></div>` + fld("Deposit", sel("deposit", O.deposit!, false));
  o += "<h3>Travel, accommodation &amp; feeding</h3>" + fld("Flights", sel("flights", O.flights!), true) + '<div class="tcab-2 cond c-flight">' + fld("Class", sel("flight_class", O.flight_class!, false)) + fld("People to fly", '<input type="number" min="1" max="30" name="b[travellers]" placeholder="e.g. 3">') + "</div>" + fld("Accommodation", sel("accommodation", O.accommodation!), true) + '<div class="tcab-2 cond c-hotel">' + fld("Nights", '<input type="number" min="1" max="30" name="b[nights]" placeholder="e.g. 2">') + fld("Hotel standard", sel("hotel", O.hotel!, false)) + "</div>" + fld("Ground transport", sel("transport", O.transport!), true) + fld("Feeding", sel("feeding", O.feeding!), true) + fld("Per diem amount", '<input name="b[per_diem]" placeholder="e.g. $50 per person per day">', false, "cond c-perdiem") + fld("Sound & stage", sel("sound", O.sound!, false)) + fld("Travel details or special requests", '<input name="b[hospitality]" placeholder="Please share details or special requests">');
  if (p.book_notes) o += `<p class="tcap-guide">${svg("star")} <span><b>Artist requirements:</b> ${esc(p.book_notes).replace(/\n/g, "<br>")}</span></p>`;
  o += "<h3>Additional information</h3>" + fld("About your event", '<textarea name="b[description]" required rows="4" placeholder="Tell us about your event goals, expected program flow, and any special requirements."></textarea>', true) + `<label class="tcap-fld tcap-chk agree"><input type="checkbox" name="agree" value="1" required> <span>I agree that Tokunbo Central passes this request to the artist's team, and understand that submitting this form does not guarantee the artist's availability or confirm a booking. Contracts and payments are agreed directly with the artist. <i>*</i></span></label>`;
  o += `<p class="tcap-msg" role="alert"></p><button type="submit" class="tcap-btn wine tcab-submit">Submit booking request ${svg("arrow")}</button></form>`;
  o += `<div class="tcap-done" hidden><span class="ok">${svg("check")}</span><h3>Request sent!</h3><p>We emailed you a copy. ${name}'s team will review it and you will be emailed when they accept, decline or ask for more details.</p><p><a class="tcap-btn green" id="tcap-status" href="#">Check request status</a></p></div></div>`;
  return o;
}

export async function bookPageHtml(p: Profile, viewer: { name: string; email: string } | null) {
  const rels = await releases(p.apple);
  const sc = p.showcase;
  let songs = sc.filter((i) => i.type === "song");
  let vids = sc.filter((i) => i.type === "video");
  if (!songs.length) songs = rels.slice(0, 4).map((r) => ({ type: "song", title: r.title, sub: r.type, art: r.art, url: r.url, src: "apple", yt: "" }));
  if (!vids.length) vids = p.videos.slice(0, 4).map((v) => ({ type: "video", title: v.title, sub: v.t ? fmt(new Date(v.t * 1000), { month: "short", day: "numeric", year: "numeric" }) : "", art: `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`, url: `https://www.youtube.com/watch?v=${v.id}`, src: "youtube", yt: v.id }));
  const soc = socials(p);
  const name = esc(p.name);
  let o = `<section class="tcab-hero"><div class="tcap-w tcab-hin"><div class="tcab-htx"><p class="tcab-bc"><a href="/">Home</a> › <a href="/artists/">Artists</a> › <a href="${esc(p.url)}">${name}</a> › <b>Book ${name}</b></p>`;
  o += `<p class="tcap-kick">${crown()} Book an artist</p><h1>${name}${p.claimed ? `<span class="tcap-vb big" title="Verified artist">${svg("check")}</span>` : ""}</h1><p class="tcab-ht">Bring inspiring music to your event</p><p class="tcab-hb">Book ${name} for concerts, church programs, conferences, festivals, corporate events, workshops and more.</p>`;
  o += '<div class="tcab-ti">';
  for (const [k, v, l] of TYPES.slice(0, 8)) o += `<button type="button" class="tcab-tic" data-type="${esc(v)}"><span>${abIcon(k)}</span>${esc(l)}</button>`;
  o += `</div></div><div class="tcab-hph"><div class="tcab-frame"><img src="${esc(p.img)}" alt="${esc(p.name)}"><span class="tcap-sig" style="font-family:'Great Vibes',cursive!important">${name}</span></div><div class="tcab-facts">${p.tagline ? `<p class="tg">${esc(p.tagline)}</p>` : ""}`;
  const facts: [string, string, string][] = [["music", p.glabel, "Genre"]];
  if (p.roots) facts.push(["globe", p.roots, "Heritage"]);
  if (p.base) facts.push(["pin", p.base, "Based in"]);
  if (p.claimed) facts.push(["check", "Verified", "Profile"]);
  for (const f of facts) o += `<div><span class="i">${svg(f[0])}</span><p><b>${esc(f[1])}</b><small>${esc(f[2])}</small></p></div>`;
  if (Object.keys(soc).length) { o += '<p class="tcab-soc">'; for (const [k, u] of Object.entries(soc)) o += `<a href="${esc(u)}" target="_blank" rel="noopener" aria-label="${esc(ucfirst(k))}">${svg(k)}</a>`; o += "</p>"; }
  o += "</div></div></div></section>";
  o += '<div class="tcap-w tcab-grid"><div class="tcab-main">';
  o += `<section class="tcab-hon"><div><p class="tcap-kick">${svg("star")} Honorarium offer</p><h2>We value and support our artists</h2><p>Through Tokunbo Central, we believe in honouring the work of African artists. Every booking request includes an honorarium offer for the artist's time, talent and impact, so artists can review real offers quickly. A minimum honorarium of <b>USD 1,000</b> (or local equivalent) applies to every booking.</p>${p.fee_note ? `<p class="tcab-fee">${svg("star")} <b>Guidance from ${name}'s team:</b> ${esc(p.fee_note)}</p>` : ""}<a href="#faq" class="tcab-lnk">Learn more about artist booking ${svg("arrow")}</a></div><ul>`;
  for (const li of ["Fair and transparent process", "Respect for African talent", "Flexible for different event types", "Clear travel and hospitality details up front", "Professional and timely communication"]) o += `<li>${svg("check")}${esc(li)}</li>`;
  o += "</ul></section>";
  if (songs.length) o += `<section><div class="tcap-sh"><h2>${name}'s ${sc.length ? "Featured Music" : "Latest Releases"}</h2><a href="${esc(p.url)}">View artist profile ${svg("arrow")}</a></div><div class="tcab-songs">${songs.slice(0, 4).map(showCard).join("")}</div></section>`;
  o += `<section><div class="tcap-sh"><div><h2>Event Types</h2><p>Select the type of event you are planning.</p></div></div><div class="tcab-types">${TYPES.map(([k, v]) => `<button type="button" class="tcab-type" data-type="${esc(v)}"><span>${abIcon(k)}</span>${esc(v)}</button>`).join("")}</div></section>`;
  if (vids.length) o += `<section class="tcab-vids"><div class="tcap-sh"><div><h2>${svg("youtube")} Watch Performances &amp; Videos</h2><p>Experience ${name}'s music and ministry.</p></div>${p.links.youtube ? `<a href="${esc(p.links.youtube)}" target="_blank" rel="noopener">View more videos ${svg("arrow")}</a>` : ""}</div><div class="tcab-vg">${vids.slice(0, 4).map(showCard).join("")}</div></section>`;
  o += '<section><div class="tcap-sh"><h2>Booking Process</h2></div><ol class="tcab-steps">';
  [["Submit request", "Fill out the booking form with your event details and honorarium offer."], ["Review & discuss", "The artist's team reviews your request and may ask for more details."], ["Agreement", "Once accepted, you agree the honorarium, travel logistics and next steps directly with the artist."], ["Event day", "Enjoy an unforgettable experience with inspiring music."]].forEach((s, i) => { o += `<li><span class="n">${i + 1}</span><b>${esc(s[0]!)}</b><small>${esc(s[1]!)}</small></li>`; });
  o += "</ol></section>";
  const faq: [string, string][] = [
    ["What is the minimum honorarium?", `The minimum honorarium for artist bookings on Tokunbo Central is USD 1,000, or the local equivalent (GBP 800, EUR 1,000, CAD 1,500, AUD 1,600, NGN 1,500,000, GHS 15,000, ZAR 20,000, KES 150,000). This is for the performance only; flights, hotel, transport and feeding are listed separately. ${p.name}'s team reviews every offer alongside your event details.${p.fee_note ? ` Guidance from the artist's team: ${p.fee_note}` : ""}`],
    ["How far in advance should I book?", "As early as possible. We suggest at least 6–8 weeks for local events and 3 months or more when international travel is involved."],
    [`What types of events can I book ${p.name} for?`, "Concerts, church programs, conferences, festivals, corporate events, workshops and panels, media appearances, private celebrations and virtual events."],
    [`Can I book ${p.name} for a virtual event?`, 'Yes. Choose "Virtual event" as the event type and describe the format, platform and timing in the form.'],
    ["Do you handle travel and logistics?", "Tell us in the form what you will cover: flights, hotel, ground transport and feeding. Once the request is accepted, travel and logistics are agreed directly between you and the artist's team."],
    ["What happens after I submit the booking request?", "You get a confirmation email and a link to track your request. The artist's team will accept, decline or ask for more details, and you will be emailed at every step. Tokunbo Central does not take payments for bookings."],
  ];
  o += `<section id="faq"><div class="tcap-sh"><h2>Frequently Asked Questions</h2></div><div class="tcab-faq">${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div></section></div>`;
  o += `<aside class="tcab-side" id="book">${bookForm(p)}</aside></div>`;
  o += `<section class="tcap-w"><div class="tcab-diff"><div><h2>Looking for a different artist?</h2><p>Explore African artists for your next event.</p></div><a class="tcap-btn gold" href="/artists/">Browse all artists ${svg("arrow")}</a></div></section>`;
  if (!p.claimed) o += await claimDialog(p, viewer);
  return o + `<script>window.TCAP={ajax:"/api/artists/",artist:${p.id}};</script>`;
}
