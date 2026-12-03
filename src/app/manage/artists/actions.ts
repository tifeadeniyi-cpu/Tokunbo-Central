"use server";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { assertCap } from "@/lib/admin/permissions";
import { addNote } from "@/lib/admin/audit";
import { queueMessage } from "@/lib/admin/outbox";
import { slugify } from "@/lib/admin/content";
import { done, text } from "@/lib/admin/work";
import { zonedToUtc, isZone } from "@/lib/admin/tz";
import { BASE, LINK_KEYS, RIGHTS, syncToMusic, logArtist, applyClaimDecision, applyReleaseDecision } from "@/lib/admin/artists";

const touch = () => { revalidatePath(BASE); revalidatePath("/music/"); };
const num = (v: FormDataEntryValue | null) => (v === null || String(v).trim() === "" ? null : Number(v));
const isHttps = (u: string) => /^https:\/\/[^\s/$.?#].[^\s]*$/i.test(u);
const list = (v: string) => [...new Set(v.split(",").map((x) => x.trim()).filter(Boolean))].slice(0, 8);
const LINK_HOSTS: Record<string, RegExp> = {
  spotify: /^https:\/\/open\.spotify\.com\//, apple_music: /^https:\/\/music\.apple\.com\//, youtube: /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//, audiomack: /^https:\/\/audiomack\.com\//,
  boomplay: /^https:\/\/(www\.)?boomplay\.com\//, instagram: /^https:\/\/(www\.)?instagram\.com\//, tiktok: /^https:\/\/(www\.)?tiktok\.com\//, facebook: /^https:\/\/(www\.|m\.)?facebook\.com\//, x: /^https:\/\/(www\.)?(x|twitter)\.com\//,
};
const idOf = (form: FormData, key = "artist") => { const v = String(form.get(key) ?? ""); return /^\d{1,12}$/.test(v) ? Number(v) : null; };

/** Reads and validates the link fields. Each destination must be https and on that service's own domain. */
function readLinks(form: FormData, errs: string[]) {
  const links: Record<string, string> = {};
  for (const [k, label] of LINK_KEYS) {
    const v = text(form, `link_${k}`, 300);
    if (!v) continue;
    if (!LINK_HOSTS[k]!.test(v)) errs.push(`a ${label} link on ${label}'s own site (https://…)`);
    else links[k] = v;
  }
  return links;
}

// ---------- Profiles ----------

export async function saveArtist(form: FormData) {
  const staff = await assertCap("artists.edit");
  const id = idOf(form);
  const [cur] = id ? ((await sql`select id, version, music_name, publication from artist_profiles where id = ${id}`) as { id: number; version: number; music_name: string | null; publication: string }[]) : [];
  if (id && !cur) done(form, BASE, "That artist no longer exists.", "err");
  if (cur && Number(form.get("version")) !== cur.version) done(form, BASE, "Someone else changed this profile since you opened it. Reload and try again.", "err");
  const errs: string[] = [];
  const name = text(form, "name", 120);
  const f = {
    bio: text(form, "bio", 6000), genres: list(text(form, "genres", 300)), roots: list(text(form, "roots", 200)), base_country: text(form, "base_country", 80), base_city: text(form, "base_city", 80),
    portrait_url: text(form, "portrait_url", 500), portrait_rights: String(form.get("portrait_rights") ?? "unknown"), website: text(form, "website", 300),
    booking_route: String(form.get("booking_route") ?? "none"), booking_public: text(form, "booking_public", 300), organization_wp_id: num(form.get("organization")),
  };
  if (name.length < 2) errs.push("the artist or stage name");
  if (f.portrait_url && !isHttps(f.portrait_url)) errs.push("a portrait link starting with https://");
  if (f.website && !isHttps(f.website)) errs.push("an official website starting with https://");
  if (!RIGHTS[f.portrait_rights]) errs.push("portrait rights");
  if (!["none", "inquiry", "website", "public_email"].includes(f.booking_route)) errs.push("a booking route");
  if (f.booking_route === "public_email" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.booking_public)) errs.push("a public booking email (shown on the site)");
  if (f.booking_route === "website" && !isHttps(f.booking_public)) errs.push("a public booking page starting with https://");
  const links = readLinks(form, errs);
  if (errs.length) done(form, BASE, `Add ${errs.join(", ")}.`, "err");
  const pub = f.booking_route === "inquiry" || f.booking_route === "none" ? "" : f.booking_public;
  if (!cur) {
    let slug = slugify(name);
    if (((await sql`select 1 from artist_profiles where slug = ${slug}`) as unknown[]).length) slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    const [a] = (await sql`insert into artist_profiles (name, slug, bio, genres, roots, base_country, base_city, portrait_url, portrait_rights, website, links, booking_route, booking_public, organization_wp_id, publication, source, updated_by)
      values (${name}, ${slug}, ${f.bio}, ${f.genres}, ${f.roots}, ${f.base_country}, ${f.base_city}, ${f.portrait_url}, ${f.portrait_rights}, ${f.website}, ${JSON.stringify(links)}, ${f.booking_route}, ${pub}, ${f.organization_wp_id}, 'draft', 'admin', ${staff.id}) returning id`) as { id: number }[];
    await logArtist(staff, a!.id, "artist.create", { after: { name } });
    touch();
    form.set("return", `${BASE}?open=${a!.id}`);
    done(form, BASE, `Artist #${a!.id} created as a draft. Publish it to add it to the music page.`);
  }
  if (cur!.music_name && cur!.music_name !== name && ((await sql`select 1 from music_artists where name = ${name}`) as unknown[]).length) done(form, BASE, "Another music-page artist already uses that name. Merge the two profiles instead.", "err");
  await sql`update artist_profiles set name = ${name}, bio = ${f.bio}, genres = ${f.genres}, roots = ${f.roots}, base_country = ${f.base_country}, base_city = ${f.base_city}, portrait_url = ${f.portrait_url},
      portrait_rights = ${f.portrait_rights}, website = ${f.website}, links = ${JSON.stringify(links)}, booking_route = ${f.booking_route}, booking_public = ${pub}, organization_wp_id = ${f.organization_wp_id},
      version = version + 1, updated_by = ${staff.id}, updated_at = now() where id = ${cur!.id}`;
  await syncToMusic(cur!.id);
  await logArtist(staff, cur!.id, "artist.edit", { after: { name, links: Object.keys(links), genres: f.genres } });
  touch();
  form.set("return", `${BASE}?open=${cur!.id}`);
  done(form, BASE, cur!.music_name ? "Saved. The music page shows the new details." : "Saved.");
}

/** Submit, publish, request changes, archive, restore. Publishing an admin-created profile adds it to the music page record. */
export async function setArtistPublication(form: FormData) {
  const op = String(form.get("op") ?? "");
  const staff = await assertCap(op === "submit" ? "artists.edit" : "artists.publish");
  const id = idOf(form);
  const reason = text(form, "reason", 1000);
  const [a] = (await sql`select id, name, publication, music_name, merged_into from artist_profiles where id = ${id}`) as { id: number; name: string; publication: string; music_name: string | null; merged_into: number | null }[];
  if (!a) done(form, BASE, "Unknown artist.", "err");
  if (a.merged_into) done(form, BASE, `This profile was merged into #${a.merged_into}.`, "err");
  const to = { submit: "in_review", publish: "published", changes: "changes_requested", archive: "archived", restore: "in_review" }[op];
  if (!to) done(form, BASE, "Unknown action.", "err");
  if (["changes", "archive"].includes(op) && reason.length < 3) done(form, BASE, "Give a reason.", "err");
  if (op === "publish" && !a.music_name) {
    if (((await sql`select 1 from music_artists where name = ${a.name}`) as unknown[]).length) done(form, BASE, "A music-page artist with this name already exists. Merge the profiles instead of publishing a duplicate.", "err");
    await sql`insert into music_artists (name, sort, data) values (${a.name}, (select coalesce(max(sort), 0) + 1 from music_artists), ${JSON.stringify({ n: a.name })})`;
    await sql`update artist_profiles set music_name = ${a.name} where id = ${a.id}`;
  }
  await sql`update artist_profiles set publication = ${to}, publication_reason = ${reason}, version = version + 1, updated_by = ${staff.id}, updated_at = now() where id = ${a.id}`;
  if (op === "publish") await syncToMusic(a.id);
  await logArtist(staff, a.id, `artist.${op}`, { reason, before: { publication: a.publication }, after: { publication: to } });
  touch();
  done(form, BASE, op === "publish" ? "Published. The profile is on the music page record." : op === "archive" ? "Archived. Nothing was deleted; releases, claims and history are kept." : "Status updated.");
}

/**
 * Controlled merge: moves releases, placements, claims and inquiries from the duplicate to the profile kept, fills
 * links the kept profile lacks, and archives the duplicate with a pointer. Refused when both have different
 * verified representatives, so a merge can't replace representation.
 */
export async function mergeArtists(form: FormData) {
  const staff = await assertCap("artists.publish");
  const from = idOf(form, "from"); const into = idOf(form, "into");
  const reason = text(form, "reason", 500);
  if (!from || !into || from === into) done(form, BASE, "Choose two different profiles.", "err");
  if (form.get("confirm") !== "on" || reason.length < 5) done(form, BASE, "Confirm that these are the same artist and say how you checked (same official links, management confirmed, …).", "err");
  const rows = (await sql`select id, name, rep_user_id, links, merged_into from artist_profiles where id in (${from}, ${into})`) as { id: number; name: string; rep_user_id: string | null; links: Record<string, string>; merged_into: number | null }[];
  const a = rows.find((r) => r.id === from); const b = rows.find((r) => r.id === into);
  if (!a || !b) done(form, BASE, "Unknown profile.", "err");
  if (a.merged_into || b.merged_into) done(form, BASE, "One of these profiles was already merged.", "err");
  if (a.rep_user_id && b.rep_user_id && a.rep_user_id !== b.rep_user_id) done(form, BASE, "Both profiles have different verified representatives. Resolve representation first.", "err");
  await sql`insert into artist_release_artists (release_id, artist_id, role) select release_id, ${into}, role from artist_release_artists where artist_id = ${from} on conflict do nothing`;
  await sql`delete from artist_release_artists where artist_id = ${from}`;
  await sql`update artist_placements set artist_id = ${into} where artist_id = ${from}`;
  await sql`update artist_claims set artist_id = ${into} where artist_id = ${from} and not exists (select 1 from artist_claims x where x.artist_id = ${into} and x.claimant_id = artist_claims.claimant_id and x.status in ('submitted','needs_info','disputed'))`;
  await sql`update artist_inquiries set artist_id = ${into} where artist_id = ${from}`;
  await sql`update artist_profiles set links = ${JSON.stringify(a.links)}::jsonb || links, rep_user_id = coalesce(rep_user_id, ${a.rep_user_id}), version = version + 1, updated_at = now() where id = ${into}`;
  await sql`update artist_profiles set publication = 'archived', merged_into = ${into}, publication_reason = ${`Merged into #${into}: ${reason}`}, version = version + 1, updated_at = now() where id = ${from}`;
  await syncToMusic(into);
  await logArtist(staff, from, "artist.merged", { reason, after: { into } });
  await logArtist(staff, into, "artist.merge_received", { reason, after: { from, from_name: a.name } });
  touch();
  form.set("return", `${BASE}?open=${into}`);
  done(form, BASE, `Merged #${from} into #${into}. The duplicate is archived with a pointer; its history is kept.`);
}

export async function artistNote(form: FormData) {
  const staff = await assertCap("artists.view");
  const id = String(form.get("id") ?? "");
  const body = text(form, "body", 4000);
  if (!/^\d{1,12}$/.test(id) || body.length < 2) done(form, BASE, "Write a note.", "err");
  await addNote(staff, "artist", id, body);
  done(form, BASE, "Note added (internal, never shown to artists or representatives).");
}

// ---------- Ownership claims ----------

async function tellClaimant(staff: Parameters<typeof queueMessage>[0], claim: number, subject: string, body: string) {
  const [u] = (await sql`select u.id, u.email from artist_claims c join "user" u on u.id = c.claimant_id where c.id = ${claim}`) as { id: string; email: string }[];
  if (u?.email) await queueMessage(staff, { toUserId: u.id, toAddress: u.email, subject, body, objectType: "artist_claim", objectId: String(claim), key: `artist-claim:${claim}:${subject}` });
}

/** Staff record a claim received by email or phone. Claims from the public site arrive the same way once that form exists. */
export async function createClaim(form: FormData) {
  const staff = await assertCap("artists.claims");
  const artist = idOf(form);
  const login = text(form, "member", 120);
  const rel = String(form.get("relationship") ?? "");
  const evidence = text(form, "evidence", 4000);
  const [u] = (await sql`select id from "user" where lower(email) = lower(${login}) or lower(username) = lower(${login}) limit 1`) as { id: string }[];
  if (!u) done(form, BASE, "The claimant needs a member account. No member matches that email or username.", "err");
  if (!["self", "manager", "label", "agent", "publicist"].includes(rel)) done(form, BASE, "Choose the claimed relationship.", "err");
  if (evidence.length < 10) done(form, BASE, "Describe the evidence (for example, a message from the artist's verified account or a management contract).", "err");
  try {
    const [c] = (await sql`insert into artist_claims (artist_id, claimant_id, relationship, evidence, payment_ref, due_at) values (${artist}, ${u.id}, ${rel}, ${evidence}, ${text(form, "payment_ref", 120)}, admin_due(now(), 72)) returning id`) as { id: number }[];
    await logArtist(staff, artist!, "artist.claim_created", { after: { claim: c!.id, relationship: rel } });
  } catch { done(form, BASE, "This member already has an open claim on this artist.", "err"); }
  touch();
  done(form, BASE, "Claim recorded. It's in the claims queue and the Approval Inbox.");
}

export async function decideClaim(form: FormData) {
  const staff = await assertCap("artists.claims");
  const id = String(form.get("claim") ?? "");
  const decision = String(form.get("decision") ?? "");
  const reason = text(form, "reason", 1000);
  if (decision !== "approve" && reason.length < 3) done(form, BASE, "Give a reason; it's shared with the claimant.", "err");
  const r = await applyClaimDecision(staff, id, decision, reason);
  if (!r.ok) done(form, BASE, r.why, "err");
  await logArtist(staff, r.artist, `artist.claim_${decision}`, { reason, before: r.before, after: { claim: id, ...(r.after as object) } });
  const msg = { approve: "Your claim was approved. You're now the verified representative for this artist on Tokunbo Central.", changes: `We need more evidence for your artist claim: ${reason}`, reject: `Your artist claim wasn't approved: ${reason}`, escalate: "", reopen: "" }[decision];
  if (msg) await tellClaimant(staff, Number(id), `Artist claim #${id}`, msg);
  touch();
  done(form, BASE, decision === "approve" ? "Claim approved and representative set. Other open claims on this artist were marked disputed for review." : "Claim updated. The claimant was told where a message applies.");
}

/** Replaces a verified representative. Needs a reason, a confirmation and a separate reviewer; the current representative is told. */
export async function transferRepresentation(form: FormData) {
  const staff = await assertCap("artists.claims");
  const id = String(form.get("claim") ?? "");
  const reason = text(form, "reason", 1000);
  if (form.get("confirm") !== "on" || reason.length < 10) done(form, BASE, "Tick the confirmation and explain why representation is changing (for example, the artist confirmed from their verified account).", "err");
  const [old] = (await sql`select u.id, u.email, p.id artist from artist_claims c join artist_profiles p on p.id = c.artist_id left join "user" u on u.id = p.rep_user_id where c.id = ${id}`) as { id: string | null; email: string | null; artist: number }[];
  if (!old) done(form, BASE, "Unknown claim.", "err");
  const r = await applyClaimDecision(staff, id, "approve", reason, { transfer: true });
  if (!r.ok) done(form, BASE, r.why, "err");
  if (old.id && old.email) await queueMessage(staff, { toUserId: old.id, toAddress: old.email, subject: "Change of artist representative", body: `Representation for an artist you managed on Tokunbo Central was transferred after review. Reason: ${reason}. Reply to this message if you believe this is wrong.`, objectType: "artist", objectId: String(old.artist), key: `artist-transfer:${id}` });
  await logArtist(staff, r.artist, "artist.representation_transferred", { reason, after: { claim: id } });
  touch();
  done(form, BASE, "Representation transferred. The previous representative was told.");
}

// ---------- Releases ----------

export async function saveRelease(form: FormData) {
  const staff = await assertCap("releases.manage");
  const id = idOf(form, "release");
  const errs: string[] = [];
  const title = text(form, "title", 200);
  const kind = String(form.get("kind") ?? "");
  const primary = idOf(form, "primary");
  const featured = String(form.get("featured") ?? "").split(",").map((x) => x.trim()).filter((x) => /^\d{1,12}$/.test(x)).map(Number).filter((x) => x !== primary);
  const artwork = text(form, "artwork_url", 500);
  const date = text(form, "release_date", 10);
  const content = num(form.get("content_post"));
  if (title.length < 1) errs.push("a title");
  if (!["single", "ep", "album", "video"].includes(kind)) errs.push("the release type");
  if (!primary) errs.push("the primary artist");
  if (artwork && !isHttps(artwork)) errs.push("an artwork link starting with https://");
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) errs.push("a release date");
  const links = readLinks(form, errs);
  if (errs.length) done(form, BASE, `Add ${errs.join(", ")}.`, "err");
  const known = (await sql`select id from artist_profiles where id = any(${[primary!, ...featured]}::bigint[])`) as { id: number }[];
  if (known.length !== featured.length + 1) done(form, BASE, "One of the artist IDs doesn't exist.", "err");
  if (content && !((await sql`select 1 from posts where wp_id = ${content}`.catch(() => [])) as unknown[]).length) done(form, BASE, "That editorial post ID doesn't exist in Content & Media.", "err");
  const vals = { title, kind, artwork, rights: String(form.get("artwork_rights") ?? "unknown"), date: date || null, genre: text(form, "genre", 80), credits: text(form, "credits", 2000), confirmed: form.get("rights_confirmed") === "on", external: form.get("released_externally") === "on", content, campaign: text(form, "campaign_ref", 120) };
  let rid = id;
  if (id) {
    const [r] = (await sql`select version, review from artist_releases where id = ${id}`) as { version: number; review: string }[];
    if (!r || r.version !== Number(form.get("version"))) done(form, BASE, "This release changed since you opened it. Reload and try again.", "err");
    await sql`update artist_releases set title = ${title}, kind = ${kind}, artwork_url = ${artwork}, artwork_rights = ${vals.rights}, release_date = ${vals.date}, genre = ${vals.genre}, links = ${JSON.stringify(links)}, credits = ${vals.credits},
      rights_confirmed = ${vals.confirmed}, released_externally = ${vals.external}, content_post_wp_id = ${content}, campaign_ref = ${vals.campaign},
      review = case when review = 'approved' then 'in_review' else review end, version = version + 1, updated_at = now() where id = ${id}`;
  } else {
    const [r] = (await sql`insert into artist_releases (title, kind, artwork_url, artwork_rights, release_date, genre, links, credits, rights_confirmed, released_externally, content_post_wp_id, campaign_ref, created_by)
      values (${title}, ${kind}, ${artwork}, ${vals.rights}, ${vals.date}, ${vals.genre}, ${JSON.stringify(links)}, ${vals.credits}, ${vals.confirmed}, ${vals.external}, ${content}, ${vals.campaign}, ${staff.id}) returning id`) as { id: number }[];
    rid = r!.id;
  }
  await sql`delete from artist_release_artists where release_id = ${rid}`;
  await sql`insert into artist_release_artists (release_id, artist_id, role) select ${rid}, x, case when x = ${primary} then 'primary' else 'featured' end from unnest(${[primary!, ...featured]}::bigint[]) x on conflict do nothing`;
  await logArtist(staff, primary!, id ? "release.edit" : "release.create", { after: { release: rid, title } });
  touch();
  form.set("return", `${BASE}?tab=releases&open=${rid}`);
  done(form, BASE, id ? "Release saved. An approved release that's edited goes back to review." : "Release added as a draft. Submit it for review when it's ready.");
}

export async function releaseDecision(form: FormData) {
  const decision = String(form.get("decision") ?? "");
  const staff = await assertCap("releases.manage");
  const id = String(form.get("release") ?? "");
  const reason = text(form, "reason", 1000);
  if (decision === "submit") {
    await sql`update artist_releases set review = 'in_review', version = version + 1, updated_at = now() where id = ${id} and review in ('draft','changes_requested')`;
  } else {
    if (["changes", "reject"].includes(decision) && reason.length < 3) done(form, BASE, "Give a reason.", "err");
    const r = await applyReleaseDecision(staff, id, decision, reason);
    if (!r.ok) done(form, BASE, r.why, "err");
  }
  await logArtist(staff, `release:${id}`, `release.${decision}`, { reason });
  touch();
  done(form, BASE, decision === "approve" ? "Approved for Tokunbo. Publishing is a separate step." : "Release updated.");
}

/** Publication is separate from approval: only an approved release can be published. Unpublish/archive keep the record. */
export async function setReleasePublication(form: FormData) {
  const staff = await assertCap("releases.manage");
  const id = String(form.get("release") ?? "");
  const op = String(form.get("op") ?? "");
  const to = { publish: "published", unpublish: "unpublished", archive: "archived" }[op];
  if (!to) done(form, BASE, "Unknown action.", "err");
  const [r] = (await sql`update artist_releases set publication = ${to}, version = version + 1, updated_at = now() where id = ${id} and (${to} <> 'published' or review = 'approved') returning id`) as { id: number }[];
  if (!r) done(form, BASE, "Approve the release before publishing it.", "err");
  await logArtist(staff, `release:${id}`, `release.${op}`);
  touch();
  done(form, BASE, `Release ${to}.`);
}

/** Checks a release's destination links (HEAD request, 6 s each). A failure marks the release; nothing is unpublished. */
export async function checkReleaseLinks(form: FormData) {
  const staff = await assertCap("releases.manage");
  const id = String(form.get("release") ?? "");
  const [r] = (await sql`select links from artist_releases where id = ${id}`) as { links: Record<string, string> }[];
  if (!r) done(form, BASE, "Unknown release.", "err");
  const results = await Promise.all(Object.entries(r.links).map(async ([k, u]) => {
    try { const res = await fetch(u, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(6000), headers: { "User-Agent": "TokunboCentral-LinkCheck/1.0" } }); return [k, res.status < 400] as const; } catch { return [k, false] as const; }
  }));
  const bad = results.filter(([, ok]) => !ok).map(([k]) => k);
  await sql`update artist_releases set links_status = ${bad.length ? "broken" : "ok"}, links_checked_at = now() where id = ${id}`;
  await logArtist(staff, `release:${id}`, "release.links_checked", { after: { broken: bad } });
  touch();
  done(form, BASE, bad.length ? `These links didn't respond: ${bad.join(", ")}. Some services block automated checks, so open them to confirm.` : "All links responded.", bad.length ? "err" : "ok");
}

// ---------- Placements ----------

export async function savePlacement(form: FormData) {
  const staff = await assertCap("placements.manage");
  const artist = idOf(form);
  const slot = String(form.get("slot") ?? "");
  const basis = String(form.get("basis") ?? "");
  const tz = String(form.get("timezone") ?? "");
  const start = isZone(tz) ? zonedToUtc(String(form.get("starts_local") ?? ""), tz) : null;
  const end = isZone(tz) ? zonedToUtc(String(form.get("ends_local") ?? ""), tz) : null;
  const order = text(form, "order_ref", 120);
  if (!["music_spotlight", "homepage_feature", "newsletter", "social"].includes(slot) || !["editorial", "paid"].includes(basis)) done(form, BASE, "Choose the placement and its basis.", "err");
  if (!start || !end || end <= start) done(form, BASE, "Give a start and an end after it.", "err");
  if (basis === "paid" && !order) done(form, BASE, "A paid placement needs its order reference.", "err");
  try {
    await sql`insert into artist_placements (artist_id, slot, basis, order_ref, starts_at, ends_at, timezone, exclusive, deliverables, fallback, assignee_id, created_by)
      values (${artist}, ${slot}, ${basis}, ${order}, ${start.toISOString()}, ${end.toISOString()}, ${tz}, ${form.get("exclusive") === "on"}, ${text(form, "deliverables", 1000)}, ${text(form, "fallback", 500)}, ${staff.id}, ${staff.id})`;
  } catch (e) {
    if (String((e as Error).message).includes("artist_placements_exclusive")) done(form, BASE, "Another exclusive placement already holds that slot for part of those dates.", "err");
    throw e;
  }
  await logArtist(staff, artist!, "placement.create", { after: { slot, basis, starts: start.toISOString(), ends: end.toISOString() } });
  touch();
  done(form, BASE, "Placement planned. Approve it (with assets checked) for it to go live on its start date.");
}

export async function updatePlacement(form: FormData) {
  const staff = await assertCap("placements.manage");
  const id = String(form.get("placement") ?? "");
  const op = String(form.get("op") ?? "");
  const [p] = (await sql`select artist_id, status, assets_approved, version from artist_placements where id = ${id}`) as { artist_id: number; status: string; assets_approved: boolean; version: number }[];
  if (!p) done(form, BASE, "Unknown placement.", "err");
  if (op === "assets") await sql`update artist_placements set assets_approved = true, version = version + 1 where id = ${id}`;
  else if (op === "approve") {
    if (!p.assets_approved && form.get("assets") !== "on") done(form, BASE, "Approve the assets first.", "err");
    await sql`update artist_placements set status = 'approved', assets_approved = true, version = version + 1 where id = ${id} and status = 'planned'`;
  } else if (op === "cancel") {
    if (text(form, "reason", 500).length < 3) done(form, BASE, "Give a reason.", "err");
    await sql`update artist_placements set status = 'cancelled', fallback = ${text(form, "reason", 500)}, version = version + 1 where id = ${id}`;
  } else if (op === "delivered") {
    const proof = text(form, "proof_url", 500);
    if (!isHttps(proof)) done(form, BASE, "Add the link that proves it ran (the live page, post or newsletter).", "err");
    await sql`update artist_placements set delivery = 'delivered', proof_url = ${proof}, version = version + 1 where id = ${id}`;
  } else done(form, BASE, "Unknown action.", "err");
  await logArtist(staff, p.artist_id, `placement.${op}`, { after: { placement: id } });
  touch();
  done(form, BASE, op === "delivered" ? "Delivery recorded with proof." : "Placement updated.");
}

// ---------- Booking inquiries ----------

export async function saveInquiry(form: FormData) {
  const staff = await assertCap("inquiries.view");
  const artist = idOf(form);
  const tz = String(form.get("timezone") ?? "UTC");
  const when = String(form.get("requested_local") ?? "") ? zonedToUtc(String(form.get("requested_local")), isZone(tz) ? tz : "UTC") : null;
  const name = text(form, "requester_name", 120);
  const email = text(form, "requester_email", 200).toLowerCase();
  const budget = String(form.get("budget") ?? "").trim() ? Math.round(Number(form.get("budget")) * 100) : null;
  if (!artist || name.length < 2) done(form, BASE, "Choose the artist and give the requester's name.", "err");
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) done(form, BASE, "Enter a valid email.", "err");
  if (budget !== null && !(budget >= 0)) done(form, BASE, "Budget must be a number.", "err");
  const [i] = (await sql`insert into artist_inquiries (artist_id, requester_name, requester_email, event_type, requested_at, timezone, location, budget_minor, currency, message, consent_share, respond_by)
    values (${artist}, ${name}, ${email}, ${text(form, "event_type", 120)}, ${when?.toISOString() ?? null}, ${tz}, ${text(form, "location", 200)}, ${budget}, ${text(form, "currency", 3).toLowerCase() || "usd"},
      ${text(form, "message", 4000)}, ${form.get("consent") === "on"}, admin_due(now(), 72)) returning id`) as { id: number }[];
  await logArtist(staff, artist, "inquiry.create", { after: { inquiry: i!.id } });
  touch();
  form.set("return", `${BASE}?tab=inquiries&open=${i!.id}`);
  done(form, BASE, `Inquiry #${i!.id} recorded. It's an inquiry, not a booking: nothing is confirmed or charged.`);
}

export async function updateInquiry(form: FormData) {
  const staff = await assertCap("inquiries.view");
  const id = String(form.get("inquiry") ?? "");
  const stage = String(form.get("stage") ?? "");
  const [q] = (await sql`select artist_id, stage, version from artist_inquiries where id = ${id}`) as { artist_id: number; stage: string; version: number }[];
  if (!q) done(form, BASE, "Unknown inquiry.", "err");
  if (q.version !== Number(form.get("version"))) done(form, BASE, "This inquiry changed since you opened it. Reload and try again.", "err");
  if (!["new", "assigned", "awaiting_response", "discussing", "accepted", "declined", "closed"].includes(stage)) done(form, BASE, "Choose a stage.", "err");
  const ref = text(form, "booking_ref", 120);
  const login = text(form, "assignee", 120);
  let assignee: string | null = null;
  if (login) {
    const [u] = (await sql`select id from "user" where lower(email) = lower(${login}) or lower(username) = lower(${login}) or id = ${login} limit 1`) as { id: string }[];
    if (!u) done(form, BASE, "No member matches that assignee.", "err");
    assignee = u.id;
  }
  await sql`update artist_inquiries set stage = ${stage}, booking_ref = ${ref}, assignee_id = coalesce(${assignee}, assignee_id), version = version + 1 where id = ${id}`;
  await logArtist(staff, q.artist_id, "inquiry.update", { after: { inquiry: id, from: q.stage, to: stage, booking_ref: ref || undefined } });
  touch();
  done(form, BASE, stage === "accepted" && !ref ? "Marked accepted. Payment and contracts stay outside Tokunbo; add a booking reference if one is created in Gigs & Bookings." : "Inquiry updated.");
}
