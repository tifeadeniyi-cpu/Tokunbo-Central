import "server-only";
import { sql } from "@/lib/db";
import { esc } from "@/lib/write/core";
import { FIELDS, feeLine, profilesOwnedBy, publicStatus, statusLabel, type Profile } from "@/lib/artists/data";

/* Artist dashboard (/artist-dashboard/) and the organiser's status page, ported from WordPress snippet 166. */

export type Booking = { id: number; artist_id: number; artist: string; artist_slug: string; stage: string; details: Record<string, string>; reply: string; counter_offer: string; history: { t: number; s: string; by: string; m: string }[]; created_at: string };

const fmtDay = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00Z`).toLocaleString("en-US", { timeZone: "UTC", ...o });
const nl2br = (s: string) => esc(s).replace(/\n/g, "<br>");

export function detailsHtml(d: Record<string, string>) {
  let o = "";
  for (const [sec, fs] of Object.entries(FIELDS)) {
    let rows = "";
    for (const [k, l] of Object.entries(fs)) {
      if (!d[k]) continue;
      const v = k === "fee_amount" ? esc(feeLine(d)) : k === "event_link" ? `<a href="${esc(d[k])}" target="_blank" rel="noopener">${esc(d[k])}</a>` : k === "email" ? `<a href="mailto:${esc(d[k])}">${esc(d[k])}</a>` : nl2br(d[k]!);
      rows += `<tr><th>${esc(l)}</th><td>${v}</td></tr>`;
    }
    if (rows) o += `<h4>${esc(sec)}</h4><table class="tcar-dt">${rows}</table>`;
  }
  return o;
}

export function decisionHtml(b: Booking) {
  const s = publicStatus(b.stage);
  let o = `<div class="tcar-dec" data-b="${b.id}"><p class="tcar-st">Status: <span class="tcar-pill s-${esc(s)}">${esc(statusLabel(s))}</span></p>`;
  o += '<label>Message to the organiser <small>(sent by email with your decision)</small><textarea rows="3" class="tcar-m" placeholder="e.g. Thank you! Please send the contract to our manager…"></textarea></label>';
  o += '<label>Counter offer <small>(optional)</small><input type="text" class="tcar-counter" placeholder="e.g. USD 3,500 + 2 economy tickets + 2 nights hotel"></label>';
  o += '<div class="tcar-btns"><button type="button" class="tcar-b ok" data-d="accepted">Accept</button><button type="button" class="tcar-b info" data-d="info">Ask for more info</button><button type="button" class="tcar-b no" data-d="declined">Decline</button></div><p class="tcar-out" aria-live="polite"></p>';
  if (b.history.length > 1) {
    o += '<details><summary>History</summary><ul class="tcar-hist">';
    for (const e of [...b.history].reverse()) o += `<li><b>${esc(statusLabel(e.s))}</b> · ${esc(new Date(e.t * 1000).toLocaleString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).replace(" AM", "am").replace(" PM", "pm"))} · ${esc(e.by)}${e.m ? `<br>${nl2br(e.m)}` : ""}</li>`;
    o += "</ul></details>";
  }
  return o + "</div>";
}

export async function bookingsFor(ids: number[], staff: boolean) {
  return (await sql`select i.id::int, i.artist_id::int, p.name artist, p.slug artist_slug, i.stage, i.details, i.reply, i.counter_offer, i.history, i.created_at
    from artist_inquiries i join artist_profiles p on p.id = i.artist_id
    where i.source = 'public' and (${staff} or i.artist_id = any(${ids}::bigint[])) order by i.created_at desc limit 100`) as Booking[];
}

export async function dashboardHtml(uid: string | null, staff: boolean, saved: boolean, err: string) {
  if (!uid) return `<div class="tcad"><div class="tcad-card tcad-c"><h2>Artist dashboard</h2><p>Sign in to manage your artist profile and booking requests.</p><p><a class="tcad-btn" href="/sign-in/?redirect_to=%2Fartist-dashboard%2F">Sign in</a></p><p class="tcad-s">Not on Tokunbo Central yet? Find your profile on the <a href="/artists/">Artists page</a> and claim it for free.</p></div></div>`;
  const mine = await profilesOwnedBy(uid, staff);
  let o = '<div class="tcad">';
  if (!mine.length) return o + `<div class="tcad-card tcad-c"><h2>No artist profiles yet</h2><p>Find your profile on the <a href="/artists/">Artists page</a> and click <strong>Claim this profile</strong>. Claiming is free; we verify every claim before giving access.</p></div></div>`;
  if (saved) o += '<p class="tcad-ok">Profile saved.</p>';
  if (err) o += `<p class="tcad-ok" style="background:#fde2e2;color:#9b1c1c">${esc(err)}</p>`;
  const books = await bookingsFor(mine.map((p) => p.id), staff);
  const cnt: Record<string, number> = { all: books.length, pending: 0, info: 0, accepted: 0, declined: 0 };
  for (const b of books) { const s = publicStatus(b.stage); if (s in cnt) cnt[s]!++; }
  o += '<div class="tcad-hd"><div><p class="tcad-k">Artist dashboard</p><h2>Booking requests</h2></div><div class="tcad-f" role="tablist">';
  for (const [k, l] of [["pending", "New"], ["info", "Info requested"], ["accepted", "Accepted"], ["declined", "Declined"], ["all", "All"]] as const) o += `<button type="button" data-f="${k}"${k === "pending" ? ' class="on"' : ""}>${esc(l)} <span>${cnt[k] ?? 0}</span></button>`;
  o += '</div></div><div class="tcad-list">';
  if (!books.length) o += '<div class="tcad-card tcad-empty">No booking requests yet. When an organiser books you from your profile, it will appear here and you will get an email.</div>';
  for (const b of books) {
    const d = b.details, s = publicStatus(b.stage);
    const chips = [d.date ? fmtDay(d.date, { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : "", [d.city, d.country].filter(Boolean).join(", "), d.attendance ? `${d.attendance} people` : "", d.admission ?? ""].filter(Boolean);
    const cover: string[] = [];
    for (const [k, l] of [["flights", "Flights"], ["accommodation", "Hotel"], ["transport", "Transport"], ["feeding", "Feeding"]] as const) if (d[k]) { const yes = !/^(No|Not covered)/.test(d[k]!); cover.push(`<span class="${yes ? "y" : "n"}">${yes ? "✓" : "✕"} ${esc(l)}</span>`); }
    o += `<article class="tcad-card tcad-b" data-status="${esc(s)}"><div class="tcad-bh"><div><p class="tcad-k">${esc(b.artist)} · ${esc(d.event_type ?? "")}</p><h3>${esc(d.event_name ?? "Booking request")}</h3><p class="tcad-chips">${chips.map((c) => `<span>${esc(c)}</span>`).join("")}</p></div><div class="tcad-offer"><small>Offer</small><b>${esc(feeLine(d))}</b></div></div>`;
    o += `<p class="tcad-cover">${cover.join("")}</p><details><summary>View full request</summary>${detailsHtml(d)}</details>${decisionHtml(b)}</article>`;
  }
  o += '</div><div class="tcad-hd"><div><p class="tcad-k">Your profiles</p><h2>Edit profile</h2></div></div>';
  for (const p of mine) o += editorHtml(p);
  return o + "</div>";
}

function editorHtml(p: Profile) {
  let o = `<form id="p${p.id}" class="tcad-card tcad-pf" method="post" enctype="multipart/form-data" action="/api/artists/"><input type="hidden" name="action" value="tcar_save"><input type="hidden" name="artist" value="${p.id}">`;
  o += `<div class="tcad-pfh"><span class="tcad-av" style="background-image:url(${esc(p.img)})"></span><div><h3>${esc(p.name)}</h3><a href="${esc(p.url)}" target="_blank">View public profile →</a></div></div>`;
  o += `<div class="tcad-grid"><label>Tagline<input name="tagline" maxlength="90" value="${esc(p.tagline)}" placeholder="e.g. A voice of hope, worship and inspiration"></label><label>Heritage (country)<input name="roots" value="${esc(p.rawRoots)}" placeholder="${esc(p.roots || "e.g. Nigeria")}"></label><label>Based in<input name="base" value="${esc(p.rawBase)}" placeholder="${esc(p.base || "e.g. London, UK")}"></label></div>`;
  o += `<label>Biography<textarea name="bio" rows="6" placeholder="Tell fans your story…">${esc(p.bio)}</textarea></label><label>Quote <small>(optional, shown on your profile in your own words)</small><textarea name="quote" rows="2">${esc(p.quote)}</textarea></label>`;
  o += '<div class="tcad-grid">';
  for (const [k, l] of [["instagram", "Instagram"], ["tiktok", "TikTok"], ["x", "X / Twitter"], ["facebook", "Facebook"], ["youtube", "YouTube"], ["website", "Website"]]) o += `<label>${l}<input type="url" name="soc[${k}]" value="${esc(p.social[k!] ?? "")}" placeholder="https://"></label>`;
  o += `</div><fieldset><legend>Bookings</legend><label class="tcad-chk"><input type="checkbox" name="book" value="1"${p.book ? " checked" : ""}> Accept booking requests through Tokunbo Central</label><label>Fee guidance shown to organisers <small>(optional)</small><input name="fee_note" value="${esc(p.fee_note)}" placeholder="e.g. Fees from USD 2,500 plus travel for 3"></label><label>Requirements / rider notes <small>(optional)</small><textarea name="book_notes" rows="3" placeholder="e.g. Travelling party of 4; 2 hotel rooms; sound engineer access">${esc(p.book_notes)}</textarea></label></fieldset>`;
  o += `<fieldset class="tcsc" data-aid="${p.id}" data-items="${esc(JSON.stringify(p.showcase))}"><legend>Showcase: songs &amp; videos</legend><p class="tcsc-h">Pick up to 8 songs or videos to feature on your profile and booking page. Search Apple Music or YouTube, or paste a link from Spotify, YouTube, Apple Music, SoundCloud, Audiomack or Boomplay. If you leave this empty we show your latest releases automatically.</p>`;
  o += '<div class="tcsc-bar"><div class="tcsc-src" role="group"><button type="button" class="on" data-src="apple">Apple Music</button><button type="button" data-src="youtube">YouTube</button></div><input type="search" class="tcsc-q" placeholder="Search your songs, e.g. song title"><button type="button" class="tcad-btn tcsc-go">Search</button></div>';
  o += '<div class="tcsc-link"><input type="url" class="tcsc-u" placeholder="…or paste a link: https://open.spotify.com/track/…"><button type="button" class="tcsc-add">Add link</button></div><p class="tcsc-msg" aria-live="polite"></p><div class="tcsc-res"></div><h4>Your showcase <span class="tcsc-n"></span></h4><ol class="tcsc-list"></ol><p><button type="button" class="tcad-btn tcsc-save">Save showcase</button></p></fieldset>';
  o += '<fieldset><legend>Photos</legend><label>Main profile photo <small>(JPG, PNG or WebP, max 8MB)</small><input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label><label>Add gallery photos <small>(up to 8 in total)</small><input type="file" name="gallery[]" accept="image/jpeg,image/png,image/webp" multiple></label>';
  if (p.gallery.length) { o += '<div class="tcad-gal">'; p.gallery.forEach((g, i) => { o += `<label><img src="${esc(g)}" alt=""><span><input type="checkbox" name="gal_remove[]" value="${i}"> Remove</span></label>`; }); o += "</div>"; }
  return o + '</fieldset><p><button class="tcad-btn" type="submit">Save profile</button></p></form>';
}

/** The organiser's status page, reached from the link in their emails. */
export async function statusHtml(id: number, token: string) {
  const [b] = (await sql`select i.id::int, i.artist_id::int, p.name artist, p.slug artist_slug, i.stage, i.details, i.reply, i.counter_offer, i.history, i.created_at
    from artist_inquiries i join artist_profiles p on p.id = i.artist_id where i.id = ${id} and i.token = ${token} and i.token is not null`) as Booking[];
  if (!b) return null;
  const d = b.details, s = publicStatus(b.stage);
  let o = `<div class="tcad" style="padding:2rem 16px 3rem"><div class="tcad-card" style="max-width:760px;margin:0 auto"><p class="tcad-k">Booking request</p><h2>${esc(d.event_name ?? "")}</h2><p>Artist: <a href="/artists/${esc(b.artist_slug)}/">${esc(b.artist)}</a> · ${esc(d.date ? fmtDay(d.date, { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : "")} · ${esc([d.city, d.country].filter(Boolean).join(", "))}</p><p class="tcar-st">Status: <span class="tcar-pill s-${esc(s)}">${esc(statusLabel(s))}</span></p>`;
  if (b.reply) o += `<blockquote style="border-left:3px solid #B8893E;padding:.4rem 1rem;margin:1rem 0">${nl2br(b.reply)}</blockquote>`;
  if (b.counter_offer) o += `<p><strong>Counter offer:</strong> ${esc(b.counter_offer)}</p>`;
  o += `<details><summary>Your request</summary>${detailsHtml(d)}</details><p class="tcad-s">Questions? Email <a href="mailto:info@tokunbocentral.com">info@tokunbocentral.com</a>. Contracts, deposits and payments are agreed directly between you and the artist.</p></div></div>`;
  return o;
}
