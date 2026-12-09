import "server-only";
import { sql } from "@/lib/db";
import { readFeed } from "@/lib/feeds/media";

/* Artist profiles for the public pages, ported from WordPress snippet 166 (tcar_profile and friends).
   The admin portal's artist_profiles is the record; the music feed adds photos, releases, links and videos;
   artist_public holds what the artist's team edits from their dashboard. */

type Release = { title: string; type: string; date: string; art: string; apple: string };
type FeedArtist = { name: string; slug: string; roots: string; base: string; img: string; feat: boolean; em: boolean; genre: string; glabel: string; release: Release | null; links: Record<string, string>; social: Record<string, string> };
type FeedVideo = { id: string; title: string; artist: string; slug: string; t: number; pin?: number };
export type ShowItem = { type: "song" | "video"; title: string; sub: string; art: string; url: string; src: string; yt: string };

export type Profile = {
  id: number; slug: string; key: string; name: string; url: string; img: string; genre: string; glabel: string; roots: string; base: string;
  em: boolean; feat: boolean; release: Release | null; links: Record<string, string>; social: Record<string, string>; apple: string; videos: FeedVideo[];
  tagline: string; bio: string; quote: string; owner: string | null; claimed: boolean; book: boolean; fee_note: string; book_notes: string;
  gallery: string[]; showcase: ShowItem[]; rawRoots: string; rawBase: string;
};

export const ADMIN_EMAIL = "info@tokunbocentral.com";

type Row = {
  id: string; slug: string; name: string; music_name: string | null; bio: string; roots: string[]; base_label: string; portrait_url: string; genres: string[]; links: Record<string, string>;
  rep_user_id: string | null; tagline: string | null; quote: string | null; accepts_bookings: boolean | null; fee_note: string | null; book_notes: string | null;
  social: Record<string, string> | null; gallery: string[] | null; showcase: ShowItem[] | null; spot: boolean;
};

async function rows(where: { slug?: string; id?: number; owner?: string; all?: boolean }) {
  const slug = where.slug ?? null, id = where.id ?? null, owner = where.owner ?? null, all = Boolean(where.all);
  return (await sql`select p.id::text, p.slug, p.name, p.music_name, p.bio, p.roots, p.base_label, p.portrait_url, p.genres, p.links, p.rep_user_id,
      x.tagline, x.quote, x.accepts_bookings, x.fee_note, x.book_notes, x.social, x.gallery, x.showcase,
      exists (select 1 from artist_placements s where s.artist_id = p.id and s.slot = 'music_spotlight' and s.status <> 'cancelled' and now() between s.starts_at and s.ends_at) spot
    from artist_profiles p left join artist_public x on x.artist_id = p.id
    where p.merged_into is null and (p.publication = 'published' or ${all})
      and (${slug}::text is null or p.slug = ${slug}) and (${id}::bigint is null or p.id = ${id}) and (${owner}::text is null or p.rep_user_id = ${owner})
    order by p.name`) as Row[];
}

async function feed() {
  const f = await readFeed<{ artists?: FeedArtist[]; videos?: FeedVideo[] }>("music");
  return { artists: f?.artists ?? [], videos: f?.videos ?? [] };
}

function build(r: Row, f: { artists: FeedArtist[]; videos: FeedVideo[] }): Profile {
  const key = r.music_name ?? r.name;
  const fr = f.artists.find((a) => a.name === key) ?? { name: key, slug: r.slug, roots: "", base: "", img: "", release: null, links: {}, social: {}, genre: "gospel", glabel: "Gospel", em: false, feat: false };
  const links = { ...(fr.links ?? {}) };
  const social = Object.fromEntries(Object.entries({ ...(fr.social ?? {}), ...(r.social ?? {}) }).filter(([, v]) => v)) as Record<string, string>;
  const apple = /\/(\d+)$/.exec(links.apple ?? "")?.[1] ?? "";
  const rawRoots = (r.roots ?? []).join(", "), rawBase = r.base_label ?? "";
  return {
    id: Number(r.id), slug: r.slug, key, name: r.name, url: `/artists/${r.slug}/`, img: r.portrait_url || fr.img || "", genre: fr.genre, glabel: fr.glabel || "Gospel",
    roots: rawRoots || fr.roots || "", base: rawBase || fr.base || "", em: Boolean(fr.em), feat: Boolean(fr.feat) || r.spot, release: fr.release ?? null, links, social, apple,
    videos: f.videos.filter((v) => v.artist === key), tagline: r.tagline ?? "", bio: (r.bio ?? "").trim(), quote: r.quote ?? "", owner: r.rep_user_id, claimed: Boolean(r.rep_user_id),
    book: r.accepts_bookings !== false, fee_note: r.fee_note ?? "", book_notes: r.book_notes ?? "", gallery: r.gallery ?? [], showcase: r.showcase ?? [], rawRoots, rawBase,
  };
}

export async function profileBySlug(slug: string) {
  const [r] = await rows({ slug });
  return r ? build(r, await feed()) : null;
}
export async function profileById(id: number, all = false) {
  const [r] = await rows({ id, all });
  return r ? build(r, await feed()) : null;
}
export async function profilesOwnedBy(uid: string, staff = false) {
  const f = await feed();
  return (await rows(staff ? { all: false } : { owner: uid })).map((r) => build(r, f));
}

/** Everyone with a photo: spotlighted first, then verified, then newest release (tcap_all_profiles + snippet 206 ordering). */
export async function allProfiles() {
  const f = await feed();
  const out = (await rows({})).map((r) => build(r, f)).filter((p) => p.img);
  out.sort((a, b) => a.feat !== b.feat ? (a.feat ? -1 : 1) : a.claimed !== b.claimed ? (a.claimed ? -1 : 1) : (b.release?.date ?? "").localeCompare(a.release?.date ?? ""));
  return out;
}

export function desc(p: Profile) {
  return (p.roots ? `${p.roots}-rooted ${p.glabel.toLowerCase()}` : p.glabel) + " artist" + (p.base ? ` based in ${p.base}` : "");
}

export type Rel = { title: string; type: string; date: string; art: string; url: string; by: string };

/** Up to 12 recent releases from Apple Music, cached 12 hours (1 hour when the lookup fails). */
export async function releases(apple: string): Promise<Rel[]> {
  if (!apple) return [];
  const k = `itunes:rel:${apple}`;
  const [c] = (await sql`select data, extract(epoch from now() - updated_at)::int age from feed_cache where key = ${k}`) as { data: Rel[]; age: number }[];
  if (c && c.age < (c.data.length ? 12 * 3600 : 3600)) return c.data;
  let out: Rel[] = [];
  try {
    const r = await fetch(`https://itunes.apple.com/lookup?id=${encodeURIComponent(apple)}&entity=album&limit=20&sort=recent&country=us`, { signal: AbortSignal.timeout(10000) });
    const j = r.ok ? ((await r.json()) as { results?: { collectionName?: string; releaseDate: string; artworkUrl100: string; collectionViewUrl: string; artistName: string }[] }) : null;
    const list = (j?.results ?? []).slice(1).filter((x) => x.collectionName).map((x) => {
      const t = x.collectionName!;
      return { title: t.replace(/ - (Single|EP)$/, ""), type: t.includes(" - Single") ? "Single" : t.includes(" - EP") ? "EP" : "Album", date: x.releaseDate.slice(0, 10), art: x.artworkUrl100.replace("100x100bb", "600x600bb"), url: x.collectionViewUrl.split("?")[0]!, by: x.artistName };
    }).sort((a, b) => b.date.localeCompare(a.date));
    const seen = new Set<string>();
    out = list.filter((o) => { const s = o.title.toLowerCase(); if (seen.has(s)) return false; seen.add(s); return true; }).slice(0, 12);
  } catch { if (c) return c.data; }
  await sql`insert into feed_cache (key, data, updated_at) values (${k}, ${JSON.stringify(out)}::jsonb, now()) on conflict (key) do update set data = excluded.data, updated_at = now()`;
  return out;
}

/** Trusted verification sources come only from Tokunbo's own data (the music feed), never from the claimant. */
export async function sources(p: Profile) {
  const s: { youtube?: { id: string; url: string }; website?: { url: string; host: string } } = {};
  const m = /\/channel\/(UC[\w-]{22})/.exec(p.links.youtube ?? "");
  if (m) s.youtube = { id: m[1]!, url: `https://www.youtube.com/channel/${m[1]}` };
  const f = await feed();
  const site = f.artists.find((a) => a.name === p.key)?.social?.website;
  if (site) { try { const host = new URL(site).hostname.toLowerCase().replace(/^www\./, ""); if (host) s.website = { url: site, host }; } catch { /* bad link */ } }
  return s;
}

/** Social links in the order the pages show them (tcap_socials). */
export function socials(p: Profile) {
  const l: Record<string, string> = {};
  for (const k of ["instagram", "youtube", "tiktok", "x", "facebook", "website"]) {
    const u = p.social[k] || (k === "youtube" ? p.links.youtube : "");
    if (u) l[k] = u;
  }
  if (p.links.spotify && !p.links.spotify.includes("/search/")) l.spotify = p.links.spotify;
  if (p.links.apple) l.apple = p.links.apple;
  return l;
}

/* ---------- booking field definitions (tcar_opts / tcar_fields) ---------- */
export const OPTS: Record<string, string[]> = {
  event_type: ["Concert / live event", "Church program", "Conference", "Festival", "Corporate event", "Workshop / panel", "Media appearance", "Private event / wedding", "Virtual event", "Fundraiser / charity", "Other"],
  set_length: ["15 minutes", "30 minutes", "45 minutes", "60 minutes", "90 minutes", "2 hours or more", "Not sure yet"],
  setting: ["Indoor", "Outdoor", "Both"],
  attendance: ["Under 100", "100 – 500", "500 – 1,000", "1,000 – 5,000", "5,000+"],
  admission: ["Free to attend", "Ticketed (paid)", "Invite only", "Donation / offering"],
  currency: ["USD", "GBP", "CAD", "AUD", "EUR", "NGN", "GHS", "ZAR", "KES"],
  fee_type: ["Fixed fee", "Fee is negotiable", "Honorarium"],
  deposit: ["25% upfront", "50% upfront", "100% upfront", "Paid on the day", "Not sure yet"],
  flights: ["Yes, fully covered", "Partly covered", "No", "Not needed (local)"],
  flight_class: ["Economy", "Premium economy", "Business"],
  accommodation: ["Yes, covered", "No", "Not needed (local)"],
  hotel: ["3-star", "4-star", "5-star", "Host home / apartment"],
  transport: ["Yes, airport & venue transport covered", "Partly covered", "No"],
  feeding: ["Meals provided", "Per diem (daily allowance)", "Meals + per diem", "Not covered"],
  sound: ["Professional sound & stage provided", "Basic sound provided", "Artist to arrange"],
  band: ["Artist brings own band", "House band available", "Backing tracks are fine", "Not sure yet"],
  role: ["Event organiser", "Church / ministry", "Promoter", "Booking agent", "Company / brand", "Private individual", "Other"],
  heard: ["Tokunbo Central", "Instagram / TikTok", "Friend / church", "Search engine", "Other"],
  claim_role: ["I am the artist", "Manager", "Record label", "Booking agent", "Team member"],
};

export const FIELDS: Record<string, Record<string, string>> = {
  "Event details": {
    event_name: "Event name", event_type: "Type of event", date: "Event date", alt_date: "Alternative date", start_time: "Start time", set_length: "Performance length",
    venue_name: "Venue", venue_address: "Venue address", city: "City", country: "Country", setting: "Indoor / outdoor", attendance: "Expected attendance",
    admission: "Admission", ticket_price: "Ticket price", other_artists: "Other artists on the bill", event_link: "Event link", description: "About the event",
  },
  "Offer & logistics": {
    fee_type: "Fee type", fee_amount: "Fee offered", currency: "Currency", deposit: "Deposit", payment_timing: "Payment timing",
    flights: "Flights", flight_class: "Flight class", travellers: "Tickets for (people)", accommodation: "Accommodation", nights: "Nights", hotel: "Hotel standard",
    transport: "Ground transport", feeding: "Feeding", per_diem: "Per diem amount", sound: "Sound & stage", band: "Band / music", hospitality: "Hospitality notes",
  },
  Contact: { contact_name: "Name", org: "Organisation / church", role: "Role", email: "Email", phone: "Phone", whatsapp: "WhatsApp on this number", heard: "Heard about us via", notes: "Anything else" },
};

/** Minimum honorarium per booking: USD 1,000 or a high round local equivalent. */
export const MIN_FEE: Record<string, number> = { USD: 1000, GBP: 800, EUR: 1000, CAD: 1500, AUD: 1600, NGN: 1500000, GHS: 15000, ZAR: 20000, KES: 150000 };

export function feeLine(d: Record<string, string>) {
  const ft = d.fee_type ?? "";
  if (d.fee_amount) return `${(d.currency ?? "")} ${Math.round(Number(d.fee_amount)).toLocaleString("en-US")}`.trim() + (ft ? ` · ${ft}` : "");
  return ft || "—";
}

/* Public status names. The portal's stages map onto the four the artist and organiser see. */
export const STAGE_OF: Record<string, string> = { pending: "new", info: "discussing", accepted: "accepted", declined: "declined" };
export function publicStatus(stage: string) {
  return stage === "accepted" ? "accepted" : stage === "declined" ? "declined" : stage === "closed" ? "cancelled" : ["awaiting_response", "discussing"].includes(stage) ? "info" : "pending";
}
export function statusLabel(s: string) {
  return ({ pending: "Awaiting response", info: "More info requested", accepted: "Accepted", declined: "Declined", cancelled: "Cancelled" } as Record<string, string>)[s] ?? s.charAt(0).toUpperCase() + s.slice(1);
}

export function summaryText(d: Record<string, string>, name: string) {
  const lines: string[] = [];
  for (const [sec, fs] of Object.entries(FIELDS)) {
    if (sec === "Contact") continue;
    lines.push(sec.toUpperCase());
    for (const [k, l] of Object.entries(fs)) if (d[k]) lines.push(`${l}: ${k === "fee_amount" ? feeLine(d) : d[k]}`);
    lines.push("");
  }
  return `Artist: ${name}\n\n${lines.join("\n")}`;
}
