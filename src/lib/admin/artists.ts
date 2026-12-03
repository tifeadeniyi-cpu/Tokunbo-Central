import "server-only";
import { sql } from "@/lib/db";
import type { Staff } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";

/**
 * Artists helpers. music_artists is the record the public /music/ page reads; artist_profiles is the admin overlay.
 * Publication, representative verification and placement are separate. "Spotlight live" is derived from approved
 * placements whose dates include now, never from payment or a flag.
 */
export const BASE = "/manage/artists/";
export const PUBLICATION = ["draft", "in_review", "changes_requested", "published", "archived"] as const;
export const PUB_LABEL: Record<string, [string, string]> = { draft: ["Draft", "muted"], in_review: ["In review", "warn"], changes_requested: ["Changes requested", "warn"], published: ["Published", "ok"], archived: ["Archived", "muted"] };
export const REL_LABEL: Record<string, string> = { self: "The artist", manager: "Manager", label: "Record label", agent: "Booking agent", publicist: "Publicist" };
export const CLAIM_LABEL: Record<string, [string, string]> = { submitted: ["Submitted", "warn"], needs_info: ["Evidence requested", "warn"], approved: ["Approved", "ok"], rejected: ["Rejected", "muted"], disputed: ["Disputed", "bad"], withdrawn: ["Withdrawn", "muted"] };
export const REVIEW_LABEL: Record<string, [string, string]> = { draft: ["Draft", "muted"], in_review: ["In review", "warn"], changes_requested: ["Changes requested", "warn"], approved: ["Approved", "ok"], rejected: ["Rejected", "muted"] };
export const RPUB_LABEL: Record<string, [string, string]> = { unpublished: ["Not published", "muted"], published: ["Published", "ok"], archived: ["Archived", "muted"] };
export const KIND_LABEL: Record<string, string> = { single: "Single", ep: "EP", album: "Album", video: "Video" };
export const SLOT_LABEL: Record<string, string> = { music_spotlight: "Music page spotlight", homepage_feature: "Homepage feature", newsletter: "Newsletter feature", social: "Social post" };
export const STAGE_LABEL: Record<string, [string, string]> = { new: ["New", "warn"], assigned: ["Assigned", ""], awaiting_response: ["Awaiting response", "warn"], discussing: ["Discussing details", ""], accepted: ["Accepted", "ok"], declined: ["Declined", "muted"], closed: ["Closed", "muted"] };
export const LINK_KEYS: [string, string][] = [["spotify", "Spotify"], ["apple_music", "Apple Music"], ["youtube", "YouTube"], ["audiomack", "Audiomack"], ["boomplay", "Boomplay"], ["instagram", "Instagram"], ["tiktok", "TikTok"], ["facebook", "Facebook"], ["x", "X"]];
export const RIGHTS: Record<string, string> = { unknown: "Unknown", artist: "Supplied by the artist or team", licensed: "Licensed", own: "Our own", press_kit: "Official press kit" };

export type Artist = {
  id: number; music_name: string | null; name: string; slug: string; bio: string; genres: string[]; roots: string[]; base_country: string; base_city: string; base_label: string;
  portrait_url: string; portrait_rights: string; website: string; links: Record<string, string>; booking_route: string; booking_public: string; rep_user_id: string | null;
  rep_name: string | null; rep_relationship: string; rep_verified_at: string | null; organization_wp_id: number | null; publication: string; publication_reason: string; source: string;
  merged_into: number | null; version: number; created_at: string; updated_at: string; feat: boolean; live_placement: string | null; next_placement: string | null;
};

export const ARTIST_COLS = sql`p.*, u.name rep_name, coalesce((m.data->>'feat') = '1', false) feat,
  (select l.slot from artist_placements l where l.artist_id = p.id and l.status = 'approved' and now() between l.starts_at and l.ends_at order by l.starts_at limit 1) live_placement,
  (select min(l.starts_at) from artist_placements l where l.artist_id = p.id and l.status in ('planned','approved') and l.starts_at > now()) next_placement`;
export const ARTIST_FROM = sql`artist_profiles p left join "user" u on u.id = p.rep_user_id left join music_artists m on m.name = p.music_name`;

export const basedIn = (a: Pick<Artist, "base_city" | "base_country" | "base_label">) => [a.base_city, a.base_country].filter(Boolean).join(", ") || a.base_label || "";

const idFrom = (url: string, re: RegExp) => re.exec(url)?.[1] ?? null;

/**
 * Writes the public fields of a profile into its music_artists row, keeping every other key the music feed uses
 * (pinned videos, flags). Only for profiles linked to the music page; others have nothing public to update yet.
 */
export async function syncToMusic(id: number) {
  const [a] = (await sql`select * from artist_profiles where id = ${id}`) as Artist[];
  if (!a?.music_name) return;
  const sp = a.links.spotify ? idFrom(a.links.spotify, /artist\/([A-Za-z0-9]+)/) : null;
  const apple = a.links.apple_music ? idFrom(a.links.apple_music, /\/(\d{5,})(?:\?|$)/) : null;
  const yt = a.links.youtube ? idFrom(a.links.youtube, /channel\/(UC[\w-]{10,})/) : null;
  const so = Object.fromEntries(Object.entries(a.links).filter(([k, v]) => ["instagram", "tiktok", "facebook", "x", "audiomack", "boomplay"].includes(k) && v));
  const patch: Record<string, unknown> = { n: a.name, img: a.portrait_url || null, roots: a.roots.join(", ") || null, base: basedIn(a) || null, gl: a.genres[0] ?? null, sp, apple: apple ? Number(apple) : null, so: Object.keys(so).length ? so : null };
  const set = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== null));
  const drop = Object.entries(patch).filter(([, v]) => v === null).map(([k]) => k);
  await sql`update music_artists set name = ${a.name}, data = (data - ${drop}::text[]) || ${JSON.stringify(set)}::jsonb
      || case when ${yt}::text is not null and not coalesce(data->'yt', '[]'::jsonb) ? ${yt ?? ""} then jsonb_build_object('yt', jsonb_build_array(${yt ?? ""}) || coalesce(data->'yt', '[]'::jsonb)) else '{}'::jsonb end
    where name = ${a.music_name}`;
}

export async function logArtist(staff: Staff, id: number | string, action: string, extra: { reason?: string; before?: unknown; after?: unknown } = {}) {
  await audit(staff, { action, type: "artist", id: String(id), ...extra });
}

/**
 * Claim decision, shared by Artists and the Approval Inbox. Approving sets the representative only if the
 * profile has none (or already has this person). Replacing a verified representative needs the separate
 * transfer workflow. Payment is never treated as evidence. The claim row is claimed conditionally, so two
 * reviewers can't both approve conflicting claims.
 */
export async function applyClaimDecision(staff: Staff, id: string, decision: string, reason: string, opts: { transfer?: boolean } = {}): Promise<{ ok: true; before: unknown; after: unknown; artist: number } | { ok: false; why: string }> {
  const [c] = (await sql`select c.*, p.rep_user_id, p.rep_verified_at, p.version pversion from artist_claims c join artist_profiles p on p.id = c.artist_id where c.id = ${id}`) as { id: number; artist_id: number; claimant_id: string; relationship: string; status: string; rep_user_id: string | null; rep_verified_at: string | null; pversion: number }[];
  if (!c) return { ok: false, why: "That claim no longer exists." };
  const before = { status: c.status, rep: c.rep_user_id ? "set" : "none" };
  const open = ["submitted", "needs_info", "disputed"];
  if (decision === "approve") {
    if (!open.includes(c.status)) return { ok: false, why: "Only open claims can be approved." };
    if (c.rep_user_id && c.rep_user_id !== c.claimant_id && !opts.transfer) return { ok: false, why: "This artist already has a verified representative. Use Transfer representation (with the current representative told) instead of approving over them." };
    const [won] = (await sql`update artist_claims set status = 'approved', decided_by = ${staff.id}, decided_at = now(), decision_reason = ${reason}, version = version + 1 where id = ${c.id} and status = any(${open}) returning id`) as { id: number }[];
    if (!won) return { ok: false, why: "Someone else decided this claim a moment ago. Reload to see the result." };
    const [set] = (await sql`update artist_profiles set rep_user_id = ${c.claimant_id}, rep_relationship = ${c.relationship}, rep_verified_at = now(), rep_verified_by = ${staff.id}, version = version + 1, updated_at = now()
      where id = ${c.artist_id} and version = ${c.pversion} returning id`) as { id: number }[];
    if (!set) {
      await sql`update artist_claims set status = ${c.status}, decided_by = null, decided_at = null where id = ${c.id}`;
      return { ok: false, why: "The profile changed while you were deciding. Reload and try again." };
    }
    // Other open claims on the same artist now conflict with a verified representative: mark them disputed for review.
    await sql`update artist_claims set status = 'disputed', decision_reason = 'Another claim was approved; review against the new representative' where artist_id = ${c.artist_id} and id <> ${c.id} and status in ('submitted','needs_info')`;
    return { ok: true, before, after: { status: "approved", rep: "claimant", transfer: Boolean(opts.transfer) }, artist: c.artist_id };
  }
  const status = { changes: "needs_info", reject: "rejected", escalate: "disputed", reopen: "submitted" }[decision];
  if (!status) return { ok: false, why: "Unknown decision." };
  if (decision === "reopen" ? open.includes(c.status) : !open.includes(c.status)) return { ok: false, why: decision === "reopen" ? "This claim is already open." : "This claim is already decided." };
  await sql`update artist_claims set status = ${status}, decided_by = ${staff.id}, decided_at = ${["rejected"].includes(status) ? new Date().toISOString() : null}, decision_reason = ${reason}, version = version + 1 where id = ${c.id}`;
  return { ok: true, before, after: { status }, artist: c.artist_id };
}

/** Editorial review of a release, shared with the Approval Inbox. Approval and publication are separate steps. */
export async function applyReleaseDecision(staff: Staff, id: string, decision: string, reason: string): Promise<{ ok: true; before: unknown; after: unknown } | { ok: false; why: string }> {
  const [r] = (await sql`select review, publication, rights_confirmed, links from artist_releases where id = ${id}`) as { review: string; publication: string; rights_confirmed: boolean; links: Record<string, string> }[];
  if (!r) return { ok: false, why: "That release no longer exists." };
  const review = { approve: "approved", changes: "changes_requested", reject: "rejected", reopen: "in_review" }[decision];
  if (!review) return { ok: false, why: "Unknown decision." };
  if (decision === "approve" && !r.rights_confirmed) return { ok: false, why: "Confirm the rights and authorization for this release before approving it." };
  if (decision === "approve" && !Object.values(r.links).some(Boolean)) return { ok: false, why: "Add at least one official streaming or watch link before approving." };
  await sql`update artist_releases set review = ${review}, review_reason = ${reason}, publication = case when ${review} = 'rejected' and publication = 'published' then 'unpublished' else publication end, version = version + 1, updated_at = now() where id = ${id}`;
  return { ok: true, before: { review: r.review }, after: { review } };
}
