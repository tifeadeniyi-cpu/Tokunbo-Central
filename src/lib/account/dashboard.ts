import { sql } from "@/lib/db";
import { esc, trimWords, avatarSrc } from "@/lib/write/core";
import { wallet, rules } from "@/lib/rewards/engine";
import { strength, cleanCand } from "@/lib/candidate";
import { employerJobs, employerApps, candidateApps, jobState, STATUS } from "@/lib/emp-dash";
import { pendingCount } from "@/lib/members/core";

// The member dashboard at /my-account/ (WordPress page 2591): snippet 88 (layout), 175 (role workspaces),
// 210 (rewards card). Same markup and class names as WordPress so the copied styles apply unchanged.

const DB_I: Record<string, string> = {
"home": "<path d=\"M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z\"/>",
"chat": "<path d=\"M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z\"/><path d=\"M8.5 12h.01M12 12h.01M15.5 12h.01\" stroke-width=\"2.6\"/>",
"doc": "<path d=\"M7 3h7l5 5v13H7z\"/><path d=\"M14 3v5h5M10 12h6M10 16h6\"/>",
"store": "<path d=\"M4 9l1.5-5h13L20 9M4 9h16v11H4zM4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0\"/><path d=\"M10 20v-5h4v5\"/>",
"mail": "<rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\"/><path d=\"M3 7l9 6 9-6\"/>",
"clip": "<rect x=\"5\" y=\"4\" width=\"14\" height=\"17\" rx=\"2\"/><path d=\"M9 4V3h6v1M9 10h6M9 14h6M9 18h3\"/>",
"bag": "<rect x=\"3\" y=\"7\" width=\"18\" height=\"13\" rx=\"2\"/><path d=\"M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18\"/>",
"apply": "<path d=\"M7 3h7l5 5v13H7z\"/><path d=\"M14 3v5h5\"/><path d=\"M10 14l2 2 3.5-4\"/>",
"save": "<path d=\"M6 3h12v18l-6-4.5L6 21z\"/>",
"cv": "<rect x=\"4\" y=\"3\" width=\"16\" height=\"18\" rx=\"2\"/><circle cx=\"12\" cy=\"9\" r=\"2.5\"/><path d=\"M8 16c.6-2 2.1-3 4-3s3.4 1 4 3\"/>",
"cal": "<rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"M3 10h18M8 3v4M16 3v4\"/>",
"gear": "<circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z\"/>",
"music": "<path d=\"M9 18V5l11-2v13\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/><circle cx=\"17\" cy=\"16\" r=\"3\"/>",
"faith": "<path d=\"M12 2v4M10 4h4M6 21V11l6-4 6 4v10M3 21h18M10 21v-4a2 2 0 0 1 4 0v4\"/>",
"bell": "<path d=\"M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9\"/><path d=\"M10.3 21a1.94 1.94 0 0 0 3.4 0\"/>",
"dm": "<path d=\"M21 11.5a8.4 8.4 0 0 1-12.6 7.3L3 20.5l1.7-5.1A8.4 8.4 0 1 1 21 11.5z\"/><path d=\"M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01\" stroke-width=\"2.6\"/>",
"dl": "<path d=\"M12 4v11M7 10l5 5 5-5M4 20h16\"/>",
"trash": "<path d=\"M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6\"/>",
"user": "<circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21c0-4 4-7 8-7s8 3 8 7\"/>",
"lock": "<rect x=\"5\" y=\"11\" width=\"14\" height=\"10\" rx=\"2\"/><path d=\"M8 11V7a4 4 0 0 1 8 0v4\"/><circle cx=\"12\" cy=\"16\" r=\"1.2\"/>",
"pin": "<path d=\"M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z\"/><circle cx=\"12\" cy=\"9.5\" r=\"2.5\"/>",
"edit": "<path d=\"M4 20h4L19 9l-4-4L4 16z\"/><path d=\"M13.5 6.5l4 4\"/>",
"arrow": "<path d=\"M5 12h14M13 6l6 6-6 6\"/>",
"ppl": "<circle cx=\"9\" cy=\"8\" r=\"3\"/><path d=\"M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6\"/><circle cx=\"17\" cy=\"9\" r=\"2.4\"/><path d=\"M15.5 14.2c3 .2 5.5 2.6 5.5 5.8\"/>",
"bolt": "<path d=\"M13 2L4 14h7l-1 8 9-12h-7z\" fill=\"currentColor\" stroke=\"none\"/>",
"help": "<path d=\"M4 15v-3a8 8 0 0 1 16 0v3\"/><rect x=\"2.5\" y=\"14\" width=\"4\" height=\"6\" rx=\"1.5\"/><rect x=\"17.5\" y=\"14\" width=\"4\" height=\"6\" rx=\"1.5\"/>",
"out": "<path d=\"M15 4h4v16h-4M10 17l5-5-5-5M15 12H3\"/>",
"ok": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M8 12.5l2.7 2.7L16 10\"/>"
};
const RW_I: Record<string, string> = {
"home": "<path d=\"M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z\"/>",
"music": "<path d=\"M9 18V5l11-2v13\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/><circle cx=\"17\" cy=\"16\" r=\"3\"/>",
"faith": "<path d=\"M12 2v4M10 4h4M6 21V11l6-4 6 4v10M3 21h18M10 21v-4a2 2 0 0 1 4 0v4\"/>",
"store": "<path d=\"M4 9l1.5-5h13L20 9M4 9h16v11H4zM4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0\"/><path d=\"M10 20v-5h4v5\"/>",
"brief": "<rect x=\"3\" y=\"7\" width=\"18\" height=\"13\" rx=\"2\"/><path d=\"M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18\"/>",
"cv": "<rect x=\"4\" y=\"3\" width=\"16\" height=\"18\" rx=\"2\"/><circle cx=\"12\" cy=\"9\" r=\"2.5\"/><path d=\"M8 16c.6-2 2.1-3 4-3s3.4 1 4 3\"/>",
"plus": "<path d=\"M12 5v14M5 12h14\"/>",
"check": "<path d=\"M5 12.5l4.5 4.5L19 7.5\"/>",
"arrow": "<path d=\"M5 12h14M13 6l6 6-6 6\"/>",
"cal": "<rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"M3 10h18M8 3v4M16 3v4\"/>",
"mail": "<rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\"/><path d=\"M3 7l9 6 9-6\"/>",
"chat": "<path d=\"M21 11.5a8.4 8.4 0 0 1-12.6 7.3L3 20.5l1.7-5.1A8.4 8.4 0 1 1 21 11.5z\"/>",
"heart": "<path d=\"M12 20s-7-4.4-9-9a4.8 4.8 0 0 1 9-3 4.8 4.8 0 0 1 9 3c-2 4.6-9 9-9 9z\"/>",
"eye": "<path d=\"M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>",
"edit": "<path d=\"M4 20h4L19 9l-4-4L4 16z\"/><path d=\"M13.5 6.5l4 4\"/>",
"share": "<circle cx=\"18\" cy=\"5\" r=\"3\"/><circle cx=\"6\" cy=\"12\" r=\"3\"/><circle cx=\"18\" cy=\"19\" r=\"3\"/><path d=\"M8.6 13.5l6.8 4M15.4 6.5l-6.8 4\"/>",
"star": "<path d=\"M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z\"/>",
"bolt": "<path d=\"M13 2L4 14h7l-1 8 9-12h-7z\"/>",
"ppl": "<circle cx=\"9\" cy=\"8\" r=\"3.5\"/><path d=\"M2.5 20c.6-3.5 3.3-5.5 6.5-5.5s5.9 2 6.5 5.5\"/><path d=\"M16 4.5a3.5 3.5 0 0 1 0 7M18 14.6c2 .7 3.2 2.6 3.5 5.4\"/>",
"flag": "<path d=\"M5 21V4M5 4h11l-2 4 2 4H5\"/>",
"clock": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7v5l3 2\"/>",
"gear": "<circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1\"/>"
};

const svg = (d: string, c = "tcdb-svg") => `<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ic = (k: string) => svg(DB_I[k] ?? '<circle cx="12" cy="12" r="3"/>');
const ri = (k: string) => `<svg class="tcrw-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${RW_I[k] ?? ""}</svg>`;
const DR_I: Record<string, string> = {
  gift: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8c-1.5-3-5-3.5-5-1s3 1 5 1zM12 8c1.5-3 5-3.5 5-1s-3 1-5 1z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', hrt: '<path d="M12 20s-7.5-4.6-9.2-9.4C1.6 7 3.8 4 7 4c2 0 3.6 1.2 5 3 1.4-1.8 3-3 5-3 3.2 0 5.4 3 4.2 6.6C19.5 15.4 12 20 12 20z"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>', bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/>',
};
const di = (k: string) => svg(DR_I[k] ?? "", "tcdb-svg tcdr-i");
const n0 = (n: number) => Math.round(Number(n) || 0).toLocaleString("en-US");
const UP = "/wp-content/uploads/2026/10/";
const IMG: Record<number, string> = { 3646: "tokunbo-dash-hero.jpg", 3652: "tokunbo-dash-community-768x512.jpg", 3654: "tokunbo-dash-business-768x1152.jpg", 3657: "tokunbo-dash-messages-768x512.jpg",
  3660: "tokunbo-dash-requests-768x512.jpg", 3664: "tokunbo-dash-jobs-768x512.jpg", 3666: "tokunbo-dash-applications-768x512.jpg", 3668: "tokunbo-dash-resume-768x512.jpg", 3670: "tokunbo-dash-explore-683x1024.jpg" };
const img = (id: number) => UP + (IMG[id] ?? "");
const ago = (d: string | Date) => {
  const s = Math.max(1, (Date.now() - new Date(d).getTime()) / 1000);
  const u: [number, string][] = [[3600, "min"], [86400, "hour"], [604800, "day"], [2629800, "week"], [31557600, "month"], [Infinity, "year"]];
  let p = 60; for (const [lim, w] of u) { if (s < lim) { const v = Math.max(1, Math.floor(s / p)); return `${v} ${w}${v > 1 ? "s" : ""}`; } p = lim; } return "";
};
const fdate = (d: string | Date, o: Intl.DateTimeFormatOptions) => new Date(d).toLocaleDateString("en-US", { timeZone: "America/New_York", ...o });

export const DASH = "/my-account/";
export type Q = Record<string, string | undefined>;
const dash = (a: Record<string, string | number> = {}) => { const p = new URLSearchParams(Object.entries(a).map(([k, v]) => [k, String(v)])).toString(); return DASH + (p ? `?${p}` : ""); };
export const ROLE_KEYS = ["artist", "faith", "business", "employer", "candidate"] as const;
type RK = (typeof ROLE_KEYS)[number];
const DEFS: Record<RK, [string, string, string, string]> = {
  artist: ["Artist", "music", "Artist workspace", "Bookings, your song showcase and your artist profile."],
  faith: ["Church / Mosque", "faith", "Ministry workspace", "Your listing, service times, events and messages from the community."],
  business: ["Business", "store", "Business workspace", "Your listing, customer inquiries, feedback and upgrades."],
  employer: ["Employer", "brief", "Hiring workspace", "Your job posts, applicants and candidate messages."],
  candidate: ["Job seeker", "cv", "Career workspace", "Your career profile, resume, applications and job matches."],
};

export type Viewer = { id: string; name: string; image: string | null; email: string; created: string; wpUserId: number | null; slug: string };
type Listing = { id: string; name: string; path: string; directory: string; status: string; tier: string | null; verified_at: string | null; recommendations: number | null; blurb: string | null; phone: string | null; meta: Record<string, unknown> | null; content_raw: string | null; featured_media_wp: string | null };
type Artist = { id: string; name: string; slug: string; bio: string | null; portrait_url: string | null; links: unknown; booking_public: string | null; rep_verified_at: string | null };
type Inq = { id: string; artist_id: string; stage: string; requested_at: string | null; location: string | null; budget_minor: number | null; currency: string | null; event_type: string | null };
type Data = {
  goals: RK[]; goalsSet: boolean;
  artist?: { items: Artist[]; inq: Inq[] };
  faith?: { items: Listing[] }; business?: { items: Listing[] };
  employer?: { jobs: Awaited<ReturnType<typeof employerJobs>>; apps: Awaited<ReturnType<typeof employerApps>> };
  candidate?: { apps: Awaited<ReturnType<typeof candidateApps>>; cv: boolean; hasProfile: boolean; cand: ReturnType<typeof cleanCand>; visible: boolean; views: number };
};

const cache = new Map<string, Promise<Data>>();
async function loadData(v: Viewer): Promise<Data> {
  const [g, arts, lst, jobs, eapps, capps, cp, cv] = await Promise.all([
    sql`select goals from member_goals where user_id = ${v.id}` as unknown as Promise<{ goals: string[] }[]>,
    sql`select id::text, coalesce(nullif(music_name, ''), name) name, slug, bio, portrait_url, links, booking_public, rep_verified_at from artist_profiles where rep_user_id = ${v.id} and merged_into is null order by id limit 20` as unknown as Promise<Artist[]>,
    v.wpUserId ? (sql`select wp_id::text id, name, path, directory::text directory, status, tier, verified_at, recommendations, blurb, phone, meta, content_raw, featured_media_wp::text
      from listings where owner_wp_user = ${v.wpUserId} and status in ('publish', 'pending') order by name limit 50` as unknown as Promise<Listing[]>) : Promise.resolve([] as Listing[]),
    employerJobs(v.id), employerApps(v.id), candidateApps(v.id),
    sql`select profile, contact, discoverable, coalesce(views, 0)::int views from candidate_profiles where user_id = ${v.id}` as unknown as Promise<{ profile: unknown; contact: unknown; discoverable: boolean; views: number }[]>,
    sql`select 1 from candidate_resumes where user_id = ${v.id} and coalesce(html, '') <> ''` as unknown as Promise<unknown[]>,
  ]);
  const d: Data = { goals: (g[0]?.goals ?? []).filter((x): x is RK => (ROLE_KEYS as readonly string[]).includes(x)), goalsSet: g.length > 0 };
  if (arts.length) {
    const inq = (await sql`select id::text, artist_id::text, stage, requested_at, location, budget_minor, currency, event_type from artist_inquiries where artist_id = any(${arts.map((a) => a.id)}::bigint[]) order by created_at desc limit 300`) as Inq[];
    d.artist = { items: arts, inq };
  }
  const fa = lst.filter((l) => l.directory !== "business"), bz = lst.filter((l) => l.directory === "business");
  if (fa.length) d.faith = { items: fa };
  if (bz.length) d.business = { items: bz };
  if (jobs.length) d.employer = { jobs, apps: eapps };
  const p = cp[0];
  const hasProfile = Boolean(p && p.profile && JSON.stringify(p.profile) !== "{}" && JSON.stringify(p.profile) !== "[]");
  if (capps.length || cv.length || hasProfile) {
    const cand = cleanCand({ ...((p?.contact as object) ?? {}), ...((p?.profile as object) ?? {}) });
    d.candidate = { apps: capps, cv: cv.length > 0, hasProfile, cand, visible: Boolean(p?.discoverable), views: p?.views ?? 0 };
  }
  return d;
}
const data = (v: Viewer) => { let p = cache.get(v.id); if (!p) { p = loadData(v); cache.set(v.id, p); setTimeout(() => cache.delete(v.id), 2000); } return p; };

const active = (d: Data) => ROLE_KEYS.filter((k) => d[k]);
const roles = (d: Data) => ROLE_KEYS.filter((k) => d[k] || d.goals.includes(k));
const current = (d: Data, q: Q) => { const w = (q.ws ?? "home").toLowerCase(); return (roles(d) as string[]).includes(w) ? (w as RK) : "home"; };
function pick<T extends { id: string }>(items: T[], want?: string) { return items.find((i) => i.id === want) ?? items[0]!; }
const meta = (l: Listing) => (k: string) => String((l.meta ?? {})[k] ?? "").trim();
const nounOf = (l: Listing) => (l.directory === "church" ? "church" : l.directory === "mosque" ? "mosque" : "business");

type Step = [string, boolean, string];
type Role = { k: RK; live: boolean; name: string; sub: string; label?: string; id?: string; kpi: [string, number | string, string, string][]; att: [string, string, string, string, string][];
  steps: Step[]; acts: [string, string, string, string?][]; badge: number; pick: string; empty: string; setup?: [string, string, [string, string, string][], string[]] };

function role(d: Data, k: RK, q: Q): Role {
  const o: Role = { k, live: Boolean(d[k]), name: "", sub: "", kpi: [], att: [], steps: [], acts: [], badge: 0, pick: "", empty: "" };
  if (k === "artist" && d.artist) {
    const x = d.artist, a = pick(x.items, q.a); o.id = a.id; o.name = a.name;
    o.sub = a.rep_verified_at ? "Verified artist profile" : "Claimed artist profile";
    const mine = x.inq.filter((b) => b.artist_id === a.id);
    const pend = mine.filter((b) => ["new", "pending", "received"].includes(b.stage));
    const acc = mine.filter((b) => ["accepted", "confirmed", "booked"].includes(b.stage));
    const up = acc.filter((b) => b.requested_at && new Date(b.requested_at) >= new Date(new Date().toDateString())).length;
    const links = a.links && typeof a.links === "object" ? Object.values(a.links as Record<string, unknown>).filter(Boolean) : [];
    o.badge = pend.length;
    o.kpi = [["bolt", pend.length, "Waiting for your reply", "r"], ["cal", up, "Confirmed upcoming", "g"], ["mail", mine.length, "Booking requests", "y"], ["music", links.length, "Music links", "p"]];
    for (const b of pend.slice(0, 4)) {
      const fee = b.budget_minor ? `${b.currency ? b.currency + " " : ""}${n0(b.budget_minor / 100)}` : "";
      o.att.push(["cal", b.event_type || "Booking request", [b.requested_at ? fdate(b.requested_at, { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : "", b.location ?? "", fee ? `Offer ${fee}` : ""].filter(Boolean).join(" · "), "/artist-dashboard/", "Review"]);
    }
    o.empty = "No booking requests waiting. Share your booking page so organisers can reach you.";
    const ad = "/artist-dashboard/", pub = `/artists/${a.slug}/`;
    o.steps = [["Claim and verify your profile", true, ad], ["Write your bio", (a.bio ?? "").replace(/<[^>]*>/g, "").length >= 80, ad], ["Add a photo", Boolean(a.portrait_url), ad],
      ["Link your music and socials", links.length > 0, ad], ["Add booking notes for organisers", Boolean((a.booking_public ?? "").trim()), ad], ["Receive your first booking request", mine.length > 0, pub], ["Confirm your first booking", acc.length > 0, ad]];
    o.acts = [["gear", "Artist dashboard", ad], ["eye", "View my profile", pub], ["share", "Share my profile", pub, "copy"], ["star", "Promote my music", "/promote-your-music/"]];
    if (x.items.length > 1) o.pick = x.items.map((it) => `<a href="${esc(dash({ ws: "artist", a: it.id }))}"${it.id === a.id ? ' class="on"' : ""}>${esc(it.name)}</a>`).join("");
  }
  if ((k === "faith" || k === "business") && d[k]) {
    const x = d[k]!, l = pick(x.items, q.l); o.id = l.id; o.name = l.name; const url = l.path;
    const noun = nounOf(l); const m = meta(l);
    o.label = noun === "business" ? "My Business" : noun === "church" ? "My Church" : "My Mosque";
    const tier = m("tc_premium") ? "Premium" : (l.tier ?? m("tc_tier")) === "enhanced" ? "Enhanced" : "Free";
    const verified = Boolean((l.verified_at ?? "").trim() || m("tc_verified_at"));
    o.sub = `${noun[0]!.toUpperCase() + noun.slice(1)} listing · ${verified ? "Verified" : "Claimed"}${noun === "business" ? ` · ${tier} plan` : ""}${l.status === "pending" ? " · Awaiting approval" : ""}`;
    const ninq = 0, fb = 0;
    let evs = 0; for (const ln of m("tc_events").split(/\r?\n/)) { const t = Date.parse((ln.split("|")[0] ?? "").trim()); if (t && t >= new Date(new Date().toDateString()).getTime()) evs++; }
    const recs = Number(l.recommendations ?? m("tc_recs")) || 0;
    o.kpi = noun === "business"
      ? [["mail", ninq, "Customer inquiries", "g"], ["chat", fb, "Private feedback", "y"], ["heart", recs, "Recommendations", "r"], ["star", tier, "Current plan", "p"]]
      : [["mail", ninq, "Messages", "g"], ["chat", fb, "Private feedback", "y"], ["cal", evs, "Upcoming events", "r"], ["heart", recs, "Recommendations", "p"]];
    o.empty = "Nothing waiting right now. Keep your details current so people can find and visit you.";
    const ed = (anchor = "") => dash({ ws: k, l: l.id, edit: 1 }) + (anchor ? `#${anchor}` : "#tcrw-edit");
    const photos = Boolean(l.featured_media_wp) || /wp:image|<img/.test(l.content_raw ?? "");
    const contact = Boolean((l.phone ?? "").trim() || m("tc_phone") || m("tc_email"));
    const desc = Boolean(m("tc_tagline") || (l.blurb ?? "").trim() || m("tc_blurb"));
    const up = `/community/services/upgrade/?listing=${l.id}`;
    if (noun === "business") {
      o.steps = [["Claim your listing", true, url], ["Get verified", verified, `${url}#claim`], ["Add a tagline and description", desc, ed("f-desc")], ["Add phone or email", contact, ed("f-contact")], ["Add your website", Boolean(m("tc_website")), ed("f-contact")],
        ["Add photos", photos, "/contact/"], ["Upgrade to Enhanced to respond to requests", tier !== "Free", up], ["Get your first inquiry", ninq > 0, url]];
      o.acts = [["edit", "Edit listing details", ed()], ["eye", "View my listing", url], ["star", tier === "Free" ? "Upgrade listing" : "Manage plan", up], ["bolt", "Service requests", "/community/services/requests/"], ["brief", "Post a job", "/community/jobs/post/"], ["share", "Share listing", url, "copy"]];
    } else {
      const mq = noun === "mosque";
      o.steps = [["Claim your listing (free)", true, url], ["Get verified", verified, `${url}#claim`], ["Add a short welcome / description", desc, ed("f-desc")], [mq ? "Add prayer and Jumu'ah times" : "Add service times", Boolean(m("tc_service_times")), ed("f-times")],
        [mq ? "Name your imam or leadership" : "Name your pastor or leadership", Boolean(m("tc_leader")), ed("f-about")], ["Add phone or email", contact, ed("f-contact")], ["Add your website", Boolean(m("tc_website")), ed("f-contact")],
        [mq ? "List your programmes" : "List your ministries", Boolean(m("tc_ministries")), ed("f-mins")], ["Share an upcoming event", evs > 0, ed("f-events")], ["Add photos", photos, "/contact/"]];
      o.acts = [["edit", "Edit listing details", ed()], ["clock", mq ? "Update prayer times" : "Update service times", ed("f-times")], ["cal", "Add an event", ed("f-events")], ["chat", "Read feedback", `${url}#feedback`], ["eye", "View my listing", url], ["share", "Share listing", url, "copy"]];
    }
    if (x.items.length > 1) o.pick = x.items.map((it) => `<a href="${esc(dash({ ws: k, l: it.id }))}"${it.id === l.id ? ' class="on"' : ""}>${esc(it.name)}</a>`).join("");
  }
  if (k === "employer" && d.employer) {
    const { jobs, apps } = d.employer; let live = 0, filled = 0; const soon: typeof jobs = [];
    for (const j of jobs) { const st = jobState(j)[0]; if (st === "live" || st === "soon") live++; if (st === "soon") soon.push(j); if (st === "filled") filled++; }
    const nw = apps.filter((a) => a.st === "new"); const rev = apps.length - nw.length; const unread = apps.reduce((s, a) => s + (a.emp_unread || 0), 0);
    o.name = `${jobs.length} job post${jobs.length === 1 ? "" : "s"}`; o.sub = `${live} active · ${apps.length} applicant${apps.length === 1 ? "" : "s"}`;
    o.badge = nw.length + unread;
    o.kpi = [["brief", live, "Active jobs", "g"], ["bolt", nw.length, "New applicants", "r"], ["chat", unread, "Unread messages", "y"], ["ppl", apps.length, "Total applicants", "p"]];
    for (const a of nw.slice(0, 4)) { const nm = [a.profile.first, a.profile.last].filter(Boolean).join(" ") || a.contact.first || "New applicant"; o.att.push(["cv", `${nm} applied`, `${a.job_title} · ${ago(a.submitted_at)} ago`, `/community/jobs/dashboard/?view=candidate&app=${a.id}`, "Review"]); }
    if (unread) o.att.push(["chat", `${unread} unread message${unread === 1 ? "" : "s"} from candidates`, "Reply quickly to keep good candidates interested.", "/community/jobs/dashboard/?view=messages", "Open"]);
    for (const j of soon.slice(0, 2)) o.att.push(["clock", `${j.title} expires soon`, "Renew it to keep receiving applicants.", "/community/jobs/dashboard/?view=jobs", "Renew"]);
    o.empty = "No new applicants yet. Share your job posts in your network to reach more people.";
    o.steps = [["Post your first job", true, "/community/jobs/post/"], ["Receive your first applicant", apps.length > 0, "/community/jobs/dashboard/"], ["Review an applicant", rev > 0, "/community/jobs/dashboard/"], ["Fill a role", filled > 0, "/community/jobs/dashboard/"]];
    o.acts = [["plus", "Post a job", "/community/jobs/post/"], ["gear", "Employer dashboard", "/community/jobs/dashboard/"], ["ppl", "Find candidates", "/community/jobs/candidates/"], ["chat", "Candidate messages", "/community/jobs/dashboard/?view=messages"], ["star", "Hiring plans", "/community/jobs/dashboard/?view=billing"], ["eye", "View job board", "/community/jobs/"]];
  }
  if (k === "candidate" && d.candidate) {
    const c = d.candidate; const s = strength(c.cand); const vis = c.visible; const apps = c.apps;
    const prog = apps.filter((a) => ["reviewed", "shortlisted", "interview", "hired"].includes(a.st));
    o.name = c.cand.headline || "Career profile"; o.sub = `${s[0]}% profile strength · ${vis ? "Visible to employers" : "Hidden from employers"}`;
    o.kpi = [["cv", `${s[0]}%`, "Profile strength", "g"], ["brief", apps.length, "Applications", "y"], ["bolt", prog.length, "Moving forward", "r"], ["eye", c.views, "Employer views", "p"]];
    for (const a of apps.slice(0, 4)) o.att.push(["brief", a.job_title, `Status: ${a.st === "new" ? "Sent" : STATUS[a.st] ?? "Sent"} · applied ${ago(a.submitted_at)} ago`, `/community/jobs/applications/?app=${a.id}#tcmy-${a.id}`, "View"]);
    if (!vis) o.att.push(["eye", "Employers can't find you yet", "Turn on visibility so employers searching the candidate pool can contact you.", "/community/jobs/profile/", "Turn on"]);
    for (const tip of s[1].slice(0, 1)) o.att.push(["bolt", "Tip to get noticed", tip, "/community/jobs/profile/", "Improve"]);
    o.empty = "No applications yet. Browse jobs and apply in a few taps with your saved resume.";
    o.steps = [["Create your career profile", c.hasProfile, "/community/jobs/profile/"], ["Build your resume", c.cv, "/community/jobs/resume/"], ["Reach 80% profile strength", s[0] >= 80, "/community/jobs/profile/"], ["Be visible to employers", vis, "/community/jobs/profile/"], ["Apply to your first job", apps.length > 0, "/community/jobs/"]];
    o.acts = [["brief", "Find jobs", "/community/jobs/"], ["edit", "Edit career profile", "/community/jobs/profile/"], ["cv", "Resume builder", "/community/jobs/resume/"], ["flag", "My applications", "/community/jobs/applications/"], ["ppl", "Career hub", "/community/jobs/job-seekers/"]];
  }
  if (!d[k]) {
    const setup: Record<RK, NonNullable<Role["setup"]>> = {
      artist: ["Find your artist profile and claim it", "Claiming is free. We verify you through your music platforms, then organisers can send you booking requests.", [["music", "Find my artist profile", "/artists/"], ["star", "Promote my music", "/promote-your-music/"]], ["Find your profile on the Artists page", "Claim it and verify (free)", "Choose your showcase songs", "Start receiving booking requests"]],
      faith: ["Claim your church or mosque listing", "Claiming a church or mosque is free. Update service times, share events and hear from the community.", [["faith", "Find my church", "/directory/churches/"], ["faith", "Find my mosque", "/directory/mosques/"], ["plus", "Add it if it's missing", "/list-your-business/"]], ["Find your church or mosque in the directory", "Claim it free and get verified", "Add service or prayer times", "Share events with the community"]],
      business: ["Get your business in front of the diaspora", "Add your business or claim an existing listing, then upgrade when you are ready to respond to service requests.", [["plus", "List my business", "/list-your-business/"], ["store", "Find and claim it", "/directory/"]], ["Add or claim your listing", "Get verified", "Add photos, hours and contact details", "Answer inquiries and service requests"]],
      employer: ["Hire from the diaspora community", "Post a job in minutes. It goes live after payment and matching candidates are alerted.", [["plus", "Post a job", "/community/jobs/post/"], ["ppl", "Browse candidates", "/community/jobs/candidates/"]], ["Post your first job", "Review applicants in your dashboard", "Message and interview candidates", "Mark the role filled"]],
      candidate: ["Get found by employers", "Create your career profile and resume once, then apply to jobs in a few taps.", [["cv", "Create my career profile", "/community/jobs/profile/"], ["edit", "Build my resume", "/community/jobs/resume/"], ["brief", "Browse jobs", "/community/jobs/"]], ["Create your career profile", "Build your resume", "Turn on visibility to employers", "Apply to jobs"]],
    };
    o.setup = setup[k];
  }
  return o;
}
function stage(steps: Step[]): [number, number, number, string] {
  const t = steps.length, dn = steps.filter((s) => s[1]).length, p = t ? Math.round((dn / t) * 100) : 0;
  return [dn, t, p, p === 100 ? "All set" : p >= 75 ? "Established" : p >= 40 ? "Growing" : "Getting started"];
}

const API = "/api/account/";
function switcher(d: Data, q: Q) {
  const ws = current(d, q);
  let o = `<nav class="tcrw-sw" aria-label="Your workspaces"><a href="${DASH}"${ws === "home" ? ' class="on" aria-current="page"' : ""}>${ri("home")}Home</a>`;
  for (const k of roles(d)) { const r = role(d, k, q); o += `<a href="${esc(dash({ ws: k }))}"${ws === k ? ' class="on" aria-current="page"' : ""}>${ri(DEFS[k][1])}${esc(r.label || DEFS[k][0])}${r.live ? "" : "<em>Set up</em>"}${r.badge ? `<b class="tcdb-bdg">${r.badge}</b>` : ""}</a>`; }
  return o + `<a class="add" href="${esc(dash({ goals: 1 }))}#tcrw-goals">${ri("plus")}Add a role</a></nav>`;
}
function badges(d: Data) {
  let o = "";
  if (d.artist) o += `<span>${ri("music")}Artist</span>`;
  if (d.faith) o += `<span>${ri("faith")}${d.faith.items.some((l) => l.directory === "mosque") ? "Mosque leader" : "Church leader"}</span>`;
  if (d.business) o += `<span>${ri("store")}Business owner</span>`;
  if (d.employer) o += `<span>${ri("brief")}Employer</span>`;
  if (d.candidate) o += `<span>${ri("cv")}Open to work</span>`;
  return o ? `<p class="tcrw-badges">${o}</p>` : "";
}
function goalsForm(d: Data, open: boolean) {
  const act = active(d);
  const opts: Record<RK, [string, string, string]> = { artist: ["music", "I'm an artist", "Get booked and showcase my music"], faith: ["faith", "I lead a church or mosque", "Manage our listing and events"], business: ["store", "I own a business", "Reach customers in the diaspora"], employer: ["brief", "I'm hiring", "Post jobs and find candidates"], candidate: ["cv", "I'm looking for work", "Get found and apply to jobs"] };
  let o = `<section class="tcrw-goals${open ? " open" : ""}" id="tcrw-goals"><div class="tcrw-gh"><h2>What brings you to Tokunbo Central?</h2><p>Pick everything that fits. Your dashboard shows the tools for each one, and grows with you as you use them.</p></div><form method="post" action="${API}"><input type="hidden" name="action" value="tcrw_goals"><div class="tcrw-gg">`;
  for (const k of ROLE_KEYS) { const v = opts[k]; const lock = act.includes(k); const on = lock || d.goals.includes(k); o += `<label class="tcrw-go${lock ? " lock" : ""}"><input type="checkbox" name="g[]" value="${k}"${on ? " checked" : ""}${lock ? " disabled" : ""}><span class="ic">${ri(v[0])}</span><span><b>${esc(v[1])}</b><small>${esc(lock ? "Active on your account" : v[2])}</small></span><i>${ri("check")}</i></label>`; }
  o += `<label class="tcrw-go plain"><span class="ic">${ri("ppl")}</span><span><b>I'm here for the community</b><small>Conversations, stories, events and people. Always on.</small></span></label>`;
  return o + `</div><p class="tcrw-gs"><button type="submit" class="tcrw-btn green">Save and personalise my dashboard ${ri("arrow")}</button></p></form></section>`;
}
function home(d: Data, q: Q) {
  const rs = roles(d); let o = "";
  if (q.goals_saved !== undefined) o += '<div class="tcdb-note">Saved. Your dashboard now shows the tools for what you picked.</div>';
  if ((!d.goalsSet && !active(d).length) || q.goals !== undefined) o += goalsForm(d, true);
  if (rs.length) {
    o += `<section class="tcrw-home"><div class="tcrw-hh"><h2>Your workspaces</h2><a href="${esc(dash({ goals: 1 }))}#tcrw-goals">Personalise ${ri("arrow")}</a></div><div class="tcrw-wc">`;
    for (const k of rs) {
      const r = role(d, k, q); const st = r.live ? stage(r.steps) : [0, 1, 0, "Not started"] as const;
      const next = r.live ? r.steps.find((s) => !s[1])?.[0] ?? "" : "";
      const line = r.live ? (r.badge ? `<b class="hot">${r.badge} waiting for you</b>` : next ? `Next: ${esc(next)}` : "Everything is set up") : esc(r.setup![0]);
      o += `<a class="tcrw-w" href="${esc(dash({ ws: k }))}"><span class="ic">${ri(DEFS[k][1])}</span><span class="tx"><small>${esc(r.label || DEFS[k][0])}</small><b>${esc(r.live ? r.name : "Get started")}</b><span class="ln">${line}</span>${r.live ? `<span class="pg"><i style="width:${st[2]}%"></i></span><span class="sg">${esc(st[3])} · ${st[0]} of ${st[1]} steps</span>` : ""}</span>${ri("arrow")}</a>`;
    }
    o += "</div></section>";
  }
  const sug: Record<RK, [string, string, string, string]> = { artist: ["music", "Are you an artist?", "Claim your profile free and get booked.", "/artists/"], faith: ["faith", "Lead a church or mosque?", "Claim your listing free and share service times.", "/directory/churches/"], business: ["store", "Own a business?", "Get found by Africans near you.", "/list-your-business/"], employer: ["brief", "Hiring?", "Post a job to the diaspora community.", "/community/jobs/post/"], candidate: ["cv", "Looking for work?", "Build your career profile and get found.", "/community/jobs/profile/"] };
  const left = ROLE_KEYS.filter((k) => !rs.includes(k));
  if (left.length && (rs.length || d.goalsSet)) o += `<section class="tcrw-grow"><h3>Do more on Tokunbo Central</h3><div>${left.slice(0, 3).map((k) => { const s = sug[k]; return `<a href="${esc(s[3])}">${ri(s[0])}<span><b>${esc(s[1])}</b><small>${esc(s[2])}</small></span></a>`; }).join("")}</div></section>`;
  return o;
}

export const FIELDS = (noun: string) => {
  const f: Record<string, [string, Record<string, [string, string, string]>]> = {
    "f-desc": ["About", { tc_tagline: ["Tagline", "text", 'A short line people see first, e.g. "A family church in the heart of Peckham"'], tc_blurb: ["Short description", "area", "Two or three sentences about who you are and who you serve."] }],
    "f-contact": ["Contact", { tc_phone: ["Phone", "text", ""], tc_email: ["Email", "email", ""], tc_website: ["Website", "url", "https://"], tc_address: ["Street address", "text", "Shown to signed-in members only"], tc_city: ["City", "text", ""] }],
  };
  if (noun !== "business") {
    const m = noun === "mosque";
    f["f-times"] = [m ? "Prayer & Jumu'ah times" : "Service times", { tc_service_times: ["One per line: Day | Time", "area", m ? "Jumu'ah | 1:15pm khutbah, 1:45pm salah\nDaily prayers | Fajr 6am, Maghrib at sunset" : "Sunday | 9am and 11am\nWednesday | 7pm Bible study"] }];
    f["f-about"] = [m ? "Imam & community" : "Leadership & worship", { tc_leader: [m ? "Imam / leadership" : "Pastor / leadership", "text", ""], tc_worship_type: [m ? "Tradition" : "Denomination / worship style", "text", ""], tc_service_lang: ["Languages", "text", "e.g. English, Yoruba, Twi"], tc_congregation: ["Community size", "text", "e.g. About 200 people"], tc_founded: ["Founded", "text", "e.g. 2008"] }];
    f["f-mins"] = [m ? "Programmes" : "Ministries", { tc_ministries: ["One per line: Name | Short description", "area", m ? "Weekend madrasa | Qur'an classes for children\nSisters' circle | Monthly gathering" : "Youth church | Fridays 6pm\nWomen's fellowship | First Saturday monthly"] }];
    f["f-events"] = ["Upcoming events", { tc_events: ["One per line: Date | Event | Time | Place", "area", "2026-12-24 | Carol service | 6pm | Main hall"] }];
  }
  return f;
};
function editor(d: Data, k: RK, id: string) {
  const l = (d[k as "faith" | "business"]?.items ?? []).find((x) => x.id === id);
  if (!l) return '<p class="tcrw-mt">You can only edit listings you manage.</p>';
  const m = meta(l); const F = FIELDS(nounOf(l));
  const val = (key: string) => key === "tc_phone" ? m(key) || (l.phone ?? "") : key === "tc_blurb" ? m(key) || (l.blurb ?? "") : m(key);
  let o = `<form class="tcrw-ed" id="tcrw-edit" method="post" action="${API}"><input type="hidden" name="action" value="tcrw_listing"><input type="hidden" name="l" value="${esc(l.id)}"><input type="hidden" name="ws" value="${k}">`;
  o += `<div class="tcrw-edh"><h3>${ri("edit")}Edit ${esc(l.name)}</h3><a href="${esc(dash({ ws: k, l: l.id }))}">Cancel</a></div><nav class="tcrw-edn">${Object.entries(F).map(([fid, g]) => `<a href="#${fid}">${esc(g[0])}</a>`).join("")}</nav>`;
  for (const [fid, g] of Object.entries(F)) {
    o += `<fieldset id="${fid}"><legend>${esc(g[0])}</legend>`;
    for (const [key, fd] of Object.entries(g[1])) { const v = val(key); o += `<label><span>${esc(fd[0])}</span>${fd[1] === "area" ? `<textarea name="f[${key}]" rows="${key === "tc_blurb" ? 3 : 4}" placeholder="${esc(fd[2])}">${esc(v)}</textarea>` : `<input type="${esc(fd[1])}" name="f[${key}]" value="${esc(v)}" placeholder="${esc(fd[2])}">`}</label>`; }
    o += "</fieldset>";
  }
  return o + `<p class="tcrw-fine">Photos, the listing name or category: <a href="/contact/">send them to our team</a> and we will update them for you.</p><p class="tcrw-eds"><button type="submit" class="tcrw-btn green">${ri("check")}Save changes</button> <a class="tcrw-btn line" href="${esc(l.path)}" target="_blank" rel="noopener">${ri("eye")}View listing</a></p></form>`;
}
function panel(d: Data, k: RK, q: Q) {
  const r = role(d, k, q); const df = DEFS[k];
  let o = '<section class="tcrw-p" id="top">';
  if (!r.live) {
    const s = r.setup!;
    o += `<header class="tcrw-ph"><span class="ic">${ri(df[1])}</span><div><small>${esc(df[2])}</small><h2>${esc(s[0])}</h2><p>${esc(s[1])}</p></div></header><div class="tcrw-setup"><ol>${s[3].map((st, i) => `<li><b>${i + 1}</b>${esc(st)}</li>`).join("")}</ol><div class="tcrw-acts">`;
    o += s[2].map((a, i) => `<a class="tcrw-btn ${i === 0 ? "green" : "line"}" href="${esc(a[2])}">${ri(a[0])}${esc(a[1])}</a>`).join("");
    return o + `</div><p class="tcrw-fine">Picked this by mistake? <a href="${esc(dash({ goals: 1 }))}#tcrw-goals">Change what you see</a>.</p></div></section>`;
  }
  const st = stage(r.steps);
  o += `<header class="tcrw-ph"><span class="ic">${ri(df[1])}</span><div><small>${esc(df[2])}</small><h2>${esc(r.name)}</h2><p>${esc(r.sub)}</p></div><div class="tcrw-stg"><span class="lv">${esc(st[3])}</span><span class="pg"><i style="width:${st[2]}%"></i></span><small>${st[0]} of ${st[1]} growth steps done</small></div></header>`;
  if (r.pick) o += `<nav class="tcrw-pick" aria-label="Choose">${r.pick}</nav>`;
  if (q.saved !== undefined) o += '<div class="tcdb-note">Saved. Your listing is updated.</div>';
  if ((k === "faith" || k === "business") && q.edit !== undefined) return o + editor(d, k, r.id!) + "</section>";
  o += `<div class="tcrw-kpi">${r.kpi.map((x) => `<div class="${esc(x[3])}"><span class="ic">${ri(x[0])}</span><b>${typeof x[1] === "number" ? n0(x[1]) : esc(x[1])}</b><small>${esc(x[2])}</small></div>`).join("")}</div>`;
  o += `<div class="tcrw-cols"><div class="tcrw-box"><h3>${ri("bolt")}Needs your attention</h3>`;
  o += r.att.length ? `<ul class="tcrw-att">${r.att.map((a) => `<li><span class="ic">${ri(a[0])}</span><span class="tx"><b>${esc(a[1])}</b><small>${esc(a[2])}</small></span><a class="tcrw-btn sm line" href="${esc(a[3])}">${esc(a[4])}</a></li>`).join("")}</ul>` : `<p class="tcrw-mt">${esc(r.empty)}</p>`;
  o += `<h3 class="mt">${ri("gear")}Quick actions</h3><div class="tcrw-qa">${r.acts.map((a) => `<a href="${esc(a[2])}"${a[3] === "copy" ? ` data-tcrw-copy="${esc(a[2])}"` : ""}>${ri(a[0])}<span>${esc(a[1])}</span></a>`).join("")}</div></div>`;
  o += `<div class="tcrw-box"><h3>${ri("flag")}Growth steps</h3><p class="tcrw-mt sm">${st[2] === 100 ? "Every step is done. Keep your details fresh and respond quickly." : "Each step makes you easier to find and trust."}</p><ul class="tcrw-steps">`;
  o += r.steps.map((s) => `<li${s[1] ? ' class="done"' : ""}><a href="${esc(s[2])}"><i>${s[1] ? ri("check") : ""}</i>${esc(s[0])}${s[1] ? "" : ri("arrow")}</a></li>`).join("");
  return o + "</ul></div></div></section>";
}

async function rewardsCard(uid: string) {
  const [w, R] = await Promise.all([wallet(uid), rules()]);
  const amt = (k: string) => (R[k] && R[k]!.enabled ? R[k]!.amount : 0);
  const { bal, life, rank, status: st } = w; const rw = "/rewards/";
  const pct = st.nextAt ? Math.min(100, Math.max(0, Math.floor((100 * (life - st.min)) / Math.max(1, st.nextAt - st.min)))) : 100;
  const coin = '<img class="tcdr-coin tc-token" src="/wp-content/uploads/2026/10/tokunbo-central-token.webp" alt="" width="200" height="200" loading="lazy" decoding="async" style="object-fit:contain">';
  let h = '<section class="tcdr" aria-label="Tokunbo Rewards">';
  h += `<a class="tcdr-tok" href="${rw}">${coin}<span><small>Your Tokens</small><b>${n0(bal)}</b><em>${n0(life)} earned in total${rank ? ` · Leaderboard #${n0(rank)}` : ""}</em></span></a>`;
  h += `<div class="tcdr-st"><div class="hd"><h2>Tokunbo Rewards</h2><span class="tcdr-pill" style="background:${esc(st.color)}">${esc(st.name)}</span></div>`
    + `<div class="tcdr-pb" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>`
    + `<p>${st.next ? `<b>${n0(st.nextAt - life)} tokens</b> to ${esc(st.next)} <span>(${n0(life)} / ${n0(st.nextAt)})</span>` : "You’ve reached the top status. Thank you!"}</p>`
    + `<p class="tcdr-tip">Earn ${amt("discussion")} for a discussion, ${amt("reply")} for a reply and ${amt("invite")} for each friend who joins.</p></div>`;
  const perks: [string, string, number, string][] = [["hrt", "Recognise a member", amt("recognise"), `${rw}#recognise`], ["star", "Spotlight nomination", amt("spotlight"), "/nominate/#tctk-nom"], ["bolt", "Guaranteed Share", amt("share"), `${rw}#spend`]];
  h += `<div class="tcdr-pk"><div class="tcdr-ph"><h3>Spend your tokens</h3><div class="tcdr-bt"><a class="tcdr-btn" href="${rw}">View My Rewards ${di("arrow")}</a><a class="tcdr-btn ln" href="${rw}#refer">${di("share")}Invite friends</a></div></div><ul>`;
  for (const p of perks) { const ok = bal >= p[2]; h += `<li><a href="${esc(p[3])}">${di(p[0])}<span>${esc(p[1])}<small>${ok ? "Available now" : `${n0(p[2] - bal)} more needed`}</small></span><em class="${ok ? "ok" : ""}">${n0(p[2])}</em></a></li>`; }
  return { html: h + "</ul></div></section>", bal };
}

export async function dashboardHtml(v: Viewer, q: Q): Promise<string> {
  const uid = v.id;
  const [d, [p], [cnt], conn, creq, [dm], [nt], nl, evs, reqs, rc] = await Promise.all([
    data(v),
    sql`select coalesce(p.bio, '') bio, coalesce(s.location, '') loc, coalesce(p.slug, '') slug from "user" u left join member_profiles p on p.user_id = u.id left join member_settings s on s.user_id = u.id where u.id = ${uid}` as unknown as Promise<{ bio: string; loc: string; slug: string }[]>,
    sql`select (select count(*)::int from forum_topics where user_id = ${uid} and status = 'publish') ntop,
      (select count(*)::int from forum_posts where user_id = ${uid} and status = 'publish' and not is_first) nrep,
      (select count(*)::int from posts where author_user_id = ${uid} and status = 'publish') nstory` as unknown as Promise<{ ntop: number; nrep: number; nstory: number }[]>,
    sql`select count(*)::int n from member_connections where status = 'accepted' and (ua = ${uid} or ub = ${uid})` as unknown as Promise<{ n: number }[]>,
    pendingCount(uid),
    sql`select count(*)::int n from dm_conversations where
      (ua = ${uid} and last_by <> ${uid} and last_by is not null and (ra is null or ra < last_at) and (ha is null or last_at > ha))
      or (ub = ${uid} and last_by <> ${uid} and last_by is not null and (rb is null or rb < last_at) and (hb is null or last_at > hb))` as unknown as Promise<{ n: number }[]>,
    sql`select count(*)::int n from notifications where user_id = ${uid} and not is_read` as unknown as Promise<{ n: number }[]>,
    sql`select type, title, url, is_read, created_at from notifications where user_id = ${uid} order by id desc limit 5` as unknown as Promise<{ type: string; title: string; url: string | null; is_read: boolean; created_at: string }[]>,
    Promise.resolve(sql`select e.title, e.path, e.starts_at, coalesce(v.city, '') city, coalesce(v.name, '') venue from public_events e left join venues v on v.wp_id = e.venue_wp_id
      where e.status = 'publish' and e.starts_at >= now() - interval '6 hours' order by e.starts_at limit 40`).catch(() => []) as unknown as Promise<{ title: string; path: string; starts_at: string; city: string; venue: string }[]>,
    sql`select id::text, title, open, replies from service_requests where user_id = ${uid} order by created_at desc limit 20` as unknown as Promise<{ id: string; title: string; open: boolean; replies: number }[]>,
    rewardsCard(uid),
  ]);
  const purl = p?.slug ? `/participant/${p.slug}/` : "/community/", acc = `${purl}account/`;
  const about = (p?.bio ?? "").replace(/<[^>]*>/g, "").trim(); const loc = (p?.loc ?? "").trim();
  const ntop = cnt?.ntop ?? 0, nrep = cnt?.nrep ?? 0, nstory = cnt?.nstory ?? 0, xConn = conn[0]?.n ?? 0, xDm = dm?.n ?? 0, xNt = nt?.n ?? 0, xCreq = Number(creq) || 0;
  const ap = d.candidate?.apps.length ?? (await candidateApps(uid)).length, sv = 0;
  const cs = d.candidate ? strength(d.candidate.cand) : [0, []] as [number, string[]];
  const rs = roles(d); const has = (k: RK) => rs.includes(k);
  let chk: Step[] = [["Add a profile photo", Boolean(v.image), acc], ["Write a short bio", about !== "", acc], ["Set your location", loc !== "", acc], ["Build your resume", Boolean(d.candidate?.cv), "/community/jobs/resume/"], ["Start your first discussion", ntop > 0, "/community/"]];
  if (!has("candidate")) chk = chk.filter((c) => c[0] !== "Build your resume");
  const done = chk.filter((c) => c[1]).length, pct = Math.round((done / chk.length) * 100);
  const badge = (num: number) => (num ? `<b class="tcdb-bdg" aria-label="${num} new">${num > 99 ? "99+" : num}</b>` : "");
  const city = loc.split(",")[0]!.trim().toLowerCase();
  const ev = [...evs].sort((a, b) => { if (city) { const pa = a.city.toLowerCase() === city ? 0 : 1, pb = b.city.toLowerCase() === city ? 0 : 1; if (pa !== pb) return pa - pb; } return +new Date(a.starts_at) - +new Date(b.starts_at); }).slice(0, 4);
  const hs = ([[xConn, xConn === 1 ? "Connection" : "Connections"], [ntop, "Discussions"], [nrep, "Replies"], [nstory, "Stories"]] as [number, string][]).map((x) => `<li><b>${n0(x[0])}</b><span>${esc(x[1])}</span></li>`).join("")
    + `<li class="tcdr-hs"><a href="/rewards/"><b>${n0(rc.bal)}</b><span>Tokens</span></a></li>`;
  const since = fdate(v.created, { month: "short", year: "numeric" });

  let o = '<div class="tcdb">';
  o += `<section class="tcdb-hero" style="--hi:url(${img(3646)})"><div class="tcdb-ht"><img class="tcdb-av" src="${esc(avatarSrc(v.name, v.image))}" alt="" width="150" height="150"><div><p class="tcdb-wb">Welcome back,</p><div class="tcdb-nm"><h1>${esc(v.name)}</h1><a class="tcdb-ep" href="${esc(acc)}">${ic("edit")}Edit Profile</a></div><p class="tcdb-hm"><span>Member since ${esc(since)}</span>${loc ? `<span>${ic("pin")}${esc(loc)}</span>` : ""}</p>${badges(d)}<p class="tcdb-bio">${about ? esc(trimWords(about, 24)) : `<a href="${esc(acc)}">Add a short bio</a> so people know who you are.`}</p><ul class="tcdb-hs" aria-label="Your activity">${hs}</ul></div></div><div class="tcdb-hq"><p class="tcdb-script">Real People.<br>Real Stories.<br>Real Opportunities.</p><a class="tcdb-pub" href="${esc(purl)}">View Public Profile ${ic("arrow")}</a></div></section>`;
  o += switcher(d, q);
  if (q.priv) o += `<div class="tcdb-note">${q.priv === "sent" ? "Check your email: we sent you a link to confirm your request." : q.priv === "confirmed" ? "Thank you. Your request is confirmed and our team will take care of it, usually within a few days." : q.priv === "bad" ? "That confirmation link has expired or was already used." : "You already have a request in progress. Check your email for the confirmation link."}</div>`;
  if (q.closed !== undefined) o += '<div class="tcdb-note">Your service request is closed.</div>';
  o += '<div class="tcdb-g">';

  const ws = current(d, q);
  const nav: [string, string, string, number?][] = [["home", "Overview", DASH], ["dm", "Messages", "/messages/", xDm], ["bell", "Notifications", "/notifications/", xNt], ["ppl", "People", "/people/?tab=connections", xCreq], ["chat", "Community Activity", `${DASH}#community`], ["doc", "My Stories & Posts", purl]];
  if (rs.length) { nav.push(["", "Your workspaces", ""]); for (const k of rs) { const r = role(d, k, q); const i = DEFS[k][1]; nav.push([i === "brief" ? "bag" : i, DEFS[k][0], dash({ ws: k }), r.badge]); } }
  nav.push(["", "More", ""], ["cal", "Events", "/events/"], ["apply", "My Tickets", "/my-tickets/"], ["store", "Host an Event", "/sell-tickets/"], ["clip", "Service Requests", `${DASH}#requests`], ["save", "Saved Content", purl], ["gear", "Account Settings", `${DASH}#settings`]);
  o += '<aside class="tcdb-nav"><nav aria-label="Dashboard">';
  nav.forEach((n, i) => {
    if (n[2] === "") { o += `<small>${esc(n[1])}</small>`; return; }
    o += `<a href="${esc(n[2])}"${i === 0 && ws === "home" ? ' class="on"' : ""}>${ic(n[0])}${esc(n[1])}${n[3] !== undefined ? badge(n[3]) : ""}</a>`;
    if (i === 0) o += `<a href="/rewards/" class="tcdr-nav">${di("gift")}My Rewards<span class="tcdr-nb">${n0(rc.bal)}</span></a>`;
  });
  o += `<small>Privacy &amp; Data</small><a href="#settings">${ic("dl")}Download My Data</a><a href="#settings" class="red">${ic("trash")}Delete My Account</a><a href="/sign-out/" data-tc-signout>${ic("out")}Sign Out</a></nav></aside>`;

  if (ws !== "home") o += `<main class="tcdb-main tcrw-main">${panel(d, ws, q)}</main>`;
  else {
    const stats: [string, number, string, string, string, string][] = [["chat", ntop, "Discussions", "Start a Post", "/community/#start", "g"], ["ppl", xConn, "Connections", "Find people", "/people/", "y"]];
    if (d.artist) stats.push(["music", role(d, "artist", q).badge, "Booking requests waiting", "Open artist workspace", dash({ ws: "artist" }), "r"]);
    if (d.employer) stats.push(["bag", role(d, "employer", q).badge, "New applicants & messages", "Open hiring workspace", dash({ ws: "employer" }), "r"]);
    if (d.faith || d.business) { const k = d.faith ? "faith" : "business"; stats.push(["mail", Number(role(d, k, q).kpi[0]![1]) || 0, k === "faith" ? "Messages to your listing" : "Customer inquiries", "Open workspace", dash({ ws: k }), "o"]); }
    if (d.candidate || d.goals.includes("candidate")) stats.push(["apply", ap, "Job Applications", "Find opportunities", "/community/jobs/", "r"]);
    stats.push(["doc", nstory, "Stories", "Share your story", "/share-your-story/", "y"], ["save", sv, "Saved Jobs", "Browse jobs", "/community/jobs/", "o"]);
    o += `<div class="tcdb-stats" id="top">${stats.slice(0, 4).map((s) => `<a class="tcdb-st ${s[5]}" href="${esc(s[4])}"><span class="ic">${ic(s[0])}</span><div><b>${n0(s[1])}</b><span>${esc(s[2])}</span><em>${esc(s[3])} ${ic("arrow")}</em></div></a>`).join("")}</div>`;
    const { gigsBlock, calendarPanel } = await import("@/lib/gigs/dash");
    const gigsHtml = (await gigsBlock(v.id, true).catch(() => "")) + (await calendarPanel(v.id, String(q.gcm ?? "").replace(/[^a-z]/g, "")).catch(() => ""));
    o += `<main class="tcdb-main">${rc.html}${gigsHtml}${home(d, q)}<div class="tcdb-cards">`;
    const card = (id: string, im: number, title: string, mt: string, body: string, acts: string) => `<section class="tcdb-card" id="${id}"><span class="tcdb-ci" style="background-image:url(${img(im)})"></span><div class="tcdb-cb"><h2>${esc(title)}</h2><p class="tcdb-meta">${mt}</p>${body}<div class="tcdb-acts">${acts}</div></div></section>`;
    const btn = (label: string, url: string, cls = "b1") => `<a class="tcdb-${cls}" href="${esc(url)}">${esc(label)} ${ic("arrow")}</a>`;
    o += card("community", 3652, "Community Activity", `${ntop} discussions · ${nrep} replies`, `<p>${ntop ? "Keep the conversation going and connect with people in the diaspora." : "Join the conversation, share your experiences and connect with people in the diaspora."}</p>`, btn("Go to the Community", "/community/", "b1 red"));
    const biz = d.business?.items ?? [];
    if (biz.length || has("business")) {
      const bl = biz.slice(0, 3).map((b) => { const enh = (b.tier ?? "") === "enhanced"; return `<li><a href="${esc(b.path)}">${esc(b.name)}</a><small>${enh ? "Enhanced" : "Free"} · 0 inquiries</small>${enh ? "" : `<a class="tcdb-mini" href="/community/services/upgrade/?listing=${esc(b.id)}">Upgrade</a>`}</li>`; }).join("");
      o += card("business", 3654, "My Business Profiles", biz.length ? `${biz.length} ${biz.length === 1 ? "business" : "businesses"}` : "No businesses yet.", biz.length ? `<ul class="tcdb-ls">${bl}</ul>` : "<p>List your business or claim an existing listing.</p>", btn("List a Business", "/list-your-business/", "b2") + '<a class="tcdb-ul" href="/directory/">Claim an Existing Business</a>');
      o += card("messages", 3657, "Messages & Inquiries", "No messages yet.", "<p>Receive and manage inquiries from customers, collaborators and community members.</p>", biz.length ? btn("View Businesses", "/directory/", "b2") : btn("List a Business", "/list-your-business/", "b2"));
    }
    const rl = reqs.slice(0, 3).map((r) => `<li><b>${esc(r.title)}</b><small>${r.replies ?? 0} replies · ${r.open ? "Open" : "Closed"}</small>${r.open ? `<form method="post" action="${API}"><input type="hidden" name="action" value="tc_sr_close"><input type="hidden" name="r" value="${esc(r.id)}"><button type="submit">Close</button></form>` : ""}</li>`).join("");
    o += card("requests", 3660, "My Service Requests", reqs.length ? `${reqs.length} ${reqs.length === 1 ? "request" : "requests"}` : "None yet.", rl ? `<ul class="tcdb-ls">${rl}</ul>` : "<p>Request a service, find a professional or ask a question in the community.</p>", btn("Post a Request", "/community/services/requests/", "b2"));
    const jl = d.employer?.jobs.length ?? 0;
    if (jl || has("employer")) o += card("jobs", 3664, "My Job Listings", `${jl} job ${jl === 1 ? "post" : "posts"}`, "<p>Hire talented professionals from our community.</p>", btn("Post a Job", "/community/jobs/post/", "b1 red") + '<a class="tcdb-ul" href="/community/jobs/dashboard/">Employer Dashboard</a>');
    if (ap || sv || has("candidate")) o += card("applications", 3666, "My Applications & Saved Jobs", `${ap} ${ap === 1 ? "application" : "applications"} · ${sv} saved`, "<p>Track your applications and keep jobs you&rsquo;re interested in.</p>", btn("View All Jobs", "/community/jobs/applications/", "b2"));
    if (d.candidate?.cv || has("candidate")) {
      const c = d.candidate; const vis = Boolean(c?.visible);
      o += `<section class="tcdb-card wide" id="resume"><span class="tcdb-ci" style="background-image:url(${img(3668)})"></span><div class="tcdb-cb"><h2>Resume &amp; Career Profile</h2><p class="tcdb-meta">Profile strength ${cs[0]}% · ${vis ? "Visible to employers" : "Hidden"}</p><p>${c?.views ?? 0} profile views · Resume ${c?.cv ? "ready" : "not started"}</p><div class="tcdb-acts">`
        + `<a class="tcdb-b3" href="/community/jobs/profile/">Edit Profile</a><a class="tcdb-b3" href="/community/jobs/resume/">Resume Builder</a><a class="tcdb-b3" href="/community/jobs/candidates/">Find Candidates</a></div></div></section>`;
    }
    const TL: Record<string, string> = { messages: "Messages", connections: "Connections", community: "Community", business: "Business", jobs: "Jobs", news: "Announcement", account: "Account" };
    let tbl = `<section class="tcdb-tbl" id="recent"><div class="tcdb-bh"><h2>Recent Notifications</h2><a href="/notifications/">View all ${ic("arrow")}</a></div>`;
    tbl += nl.length
      ? `<table><thead><tr><th>Date</th><th>What happened</th><th>Type</th><th>Status</th><th><span class="screen-reader-text">Open</span></th></tr></thead><tbody>${nl.map((n) => `<tr><td>${esc(fdate(n.created_at, { month: "short", day: "numeric", year: "numeric" }))}</td><td>${esc(n.title)}</td><td>${esc(TL[n.type] ?? "Update")}</td><td><span class="tcdb-pill ${n.is_read ? "rd" : "nw"}">${n.is_read ? "Seen" : "New"}</span></td><td><a href="${esc(n.url || "/notifications/")}">View ${ic("arrow")}</a></td></tr>`).join("")}</tbody></table>`
      : '<p class="tcdb-mt">Nothing yet. Replies, messages, connection requests and updates about your listings and jobs will show up here.</p>';
    o += `</div>${tbl}</section></main>`;
  }

  o += `<aside class="tcdb-r"><div class="tcdb-box tcdb-pc"><h3>Profile Completion</h3><div class="tcdb-ring"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.9" fill="none" stroke="#ebe6da" stroke-width="3"/><circle cx="18" cy="18" r="15.9" fill="none" stroke="#1f4a33" stroke-width="3" stroke-linecap="round" stroke-dasharray="${pct} 100" transform="rotate(-90 18 18)"/></svg><b>${pct}%</b></div>`
    + `<h4>${pct === 100 ? "Your profile is complete" : "Complete Your Profile"}</h4><p>${pct === 100 ? "Nice work. People can find and trust you more easily." : "Add a few details to improve your visibility and get more opportunities."}</p><ul class="tcdb-todo">`;
  o += chk.map((c) => `<li${c[1] ? ' class="done"' : ""}><a href="${esc(c[2])}"><i>${c[1] ? svg('<path d="M6 12.5l4 4 8-9"/>') : ""}</i>${esc(c[0])}</a></li>`).join("");
  o += `</ul>${pct === 100 ? "" : `<a class="tcdb-b1 full" href="${esc(acc)}">Complete Profile ${ic("arrow")}</a>`}</div>`;
  o += `<a class="tcdb-exp" href="/community/jobs/" style="--hi:url(${img(3670)})"><h3>Explore Opportunities</h3><p>Jobs. Services. Business. Connections. All in one place.</p><span>Browse Opportunities ${ic("arrow")}</span></a>`;
  o += `<div class="tcdb-box tcdb-evb"><div class="tcdb-bh"><h3>Upcoming Events</h3><a href="/events/">View all ${ic("arrow")}</a></div>`;
  o += ev.length ? `<ul class="tcdb-ev">${ev.map((e) => `<li><a href="${esc(e.path)}"><span class="dt"><small>${esc(fdate(e.starts_at, { month: "short" }))}</small><b>${esc(fdate(e.starts_at, { day: "numeric" }))}</b></span><span class="tx"><b>${esc(e.title)}</b><small>${esc([e.venue, e.city].filter(Boolean).join(", "))}</small></span></a></li>`).join("")}</ul>` : '<p class="tcdb-mt">No upcoming events right now. <a href="/events/">Browse events</a></p>';
  o += "</div>";
  const qa: [string, string, string, string, number][] = [["dm", "Messages", "/messages/", "g", xDm], ["bell", "Notifications", "/notifications/", "y", xNt], ["ppl", "Find People", "/people/", "p", xCreq], ["chat", "Start a Discussion", "/community/#start", "g", 0]];
  const add: Record<RK, [string, string, string, string]> = { artist: ["music", "Artist Dashboard", "/artist-dashboard/", "r"], faith: ["faith", "My Listing", dash({ ws: "faith" }), "r"], business: ["store", "My Business", dash({ ws: "business" }), "p"], employer: ["bag", "Post a Job", "/community/jobs/post/", "r"], candidate: ["apply", "Find Jobs", "/community/jobs/", "y"] };
  for (const k of rs) qa.push([...add[k], 0]);
  qa.push(["edit", "Share a Story", "/share-your-story/", "y", 0], ["cal", "Find an Event", "/events/", "y", 0]);
  if (qa.length < 9) qa.push(["user", "Update Profile", acc, "g", 0]);
  o += `<div class="tcdb-box"><h3 class="qa">${ic("bolt")}Quick Actions</h3><ul class="tcdb-qa tcdb-qg">${qa.slice(0, 9).map((a) => `<li><a href="${esc(a[2])}"><span class="${a[3]}">${ic(a[0])}${badge(a[4])}</span>${esc(a[1])}</a></li>`).join("")}</ul></div></aside></div>`;

  const pf = (t: string, label: string, cls: string) => `<form method="post" action="${API}"${t === "remove" ? ' onsubmit="return confirm(\'Request deletion of your account and data? We will email you a link to confirm.\')"' : ""}><input type="hidden" name="action" value="tc_privacy_req"><input type="hidden" name="type" value="${t}"><button type="submit" class="tcdb-b3 ${cls}">${esc(label)} ${ic("arrow")}</button></form>`;
  o += `<section class="tcdb-set" id="settings"><div class="tcdb-seth"><span>${ic("gear")}</span><div><h2>Account Settings &amp; Privacy</h2><p>Manage your personal information, privacy preferences and account data.</p></div></div><div class="tcdb-setg" id="tc-privacy">`
    + `<div><h3><span class="g">${ic("user")}</span>Edit Profile</h3><p>Update your name, photo and public profile.</p><a class="tcdb-b3" href="${esc(acc)}">Edit Profile ${ic("arrow")}</a></div>`
    + `<div><h3><span class="r">${ic("lock")}</span>Location &amp; Privacy</h3><p>Manage your location, visibility and data preferences.</p><a class="tcdb-b3" href="/community/#tc-cx-me">Manage Settings ${ic("arrow")}</a></div>`
    + `<div><h3><span class="g">${ic("dl")}</span>Download My Data</h3><p>Request a copy of your data (profile, posts, applications and more).</p>${pf("export", "Download Data", "")}</div>`
    + `<div><h3><span class="r">${ic("trash")}</span>Delete My Account</h3><p>Ask us to permanently delete your account and associated data. We email you to confirm first.</p>${pf("remove", "Delete Account", "red")}</div></div></section>`;
  o += `<section class="tcdb-help"><span class="ic">${ic("help")}</span><div><h2>Need Help?</h2><p>If you have any questions about your account, listings, job postings or community features, our team is here to help.</p></div><a href="/contact/">Contact Us ${ic("arrow")}</a></section>`;
  return o + "</div>";
}
