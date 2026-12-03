"use server";
import { revalidatePath } from "next/cache";
import { createHash } from "node:crypto";
import { sql } from "@/lib/db";
import { assertCap, type Cap } from "@/lib/admin/permissions";
import { audit, addNote } from "@/lib/admin/audit";
import { queueMessage, outboxSummary } from "@/lib/admin/outbox";
import { slugify } from "@/lib/admin/content";
import { DETAIL_FIELDS, PUB_STATUS, PUBLICATION, ensureWpUserId, freshness, normName, normPhone, type Dir, type Publication } from "@/lib/admin/directory";
import { done, text, updateWork } from "@/lib/admin/work";

const FALLBACK = "/manage/directory/";
const num = (v: FormDataEntryValue | null) => (/^\d{1,12}$/.test(String(v ?? "")) ? String(v) : null);
const isUrl = (u: string) => u === "" || /^https:\/\/[^\s/$.?#].[^\s]*$/i.test(u) || /^http:\/\/[^\s/$.?#].[^\s]*$/i.test(u);
const isEmail = (e: string) => e === "" || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const DIR_PATH: Record<Dir, string> = { business: "/directory/", church: "/directory/churches/", mosque: "/directory/mosques/" };

async function touch(path?: string | null) {
  if (path) revalidatePath(path);
  revalidatePath("/directory/");
  revalidatePath("/directory/churches/");
  revalidatePath("/directory/mosques/");
  revalidatePath(FALLBACK);
}

async function overlay(id: string) {
  await sql`insert into listing_admin (wp_id, publication) select wp_id, case status when 'publish' then 'published' when 'trash' then 'archived' else 'in_review' end from listings where wp_id = ${id} on conflict do nothing`;
  const [a] = (await sql`select version, details, curated, publication from listing_admin where wp_id = ${id}`) as { version: number; details: Record<string, string>; curated: string[]; publication: Publication }[];
  return a;
}

/** Simple, safe page body for listings created in the portal (WordPress listings keep their own body). */
function bodyFor(dir: Dir, d: Record<string, string>, phone: string) {
  const rows: [string, string][] = [];
  const add = (label: string, v?: string) => { if (v && v.trim()) rows.push([label, v.trim()]); };
  add("Address", d.address); add("Phone", phone);
  if (dir === "business") { add("Services", d.services); add("Hours", d.hours); add("Languages", d.languages); }
  if (dir === "church") { add("Denomination", d.denomination); add("Service times", d.service_times); add("Worship languages", d.languages); add("Accessibility", d.accessibility); add("Programs", d.programs); }
  if (dir === "mosque") { add("Affiliation", d.affiliation); add("Prayer and Jumu’ah", d.prayer); add("Languages", d.languages); add("Facilities", d.facilities); add("Programs", d.programs); }
  let html = rows.map(([k, v]) => `<p><strong>${esc(k)}:</strong> ${esc(v).replace(/\n/g, "<br>")}</p>`).join("\n");
  if (d.website) html += `\n<p><a href="${esc(d.website)}" rel="noopener">Website</a></p>`;
  if (d.livestream) html += `\n<p><a href="${esc(d.livestream)}" rel="noopener">Livestream</a></p>`;
  if (d.email) html += `\n<p><a href="mailto:${esc(d.email)}">${esc(d.email)}</a></p>`;
  return html;
}

/**
 * Create or edit a listing. Shared columns go to the listings table the public directory reads; type-specific
 * fields go to listing_admin.details. Every field a person changes is remembered as curated, so imports leave it
 * alone. Creating checks for likely duplicates first.
 */
export async function saveListing(form: FormData) {
  const staff = await assertCap("directory.manage");
  const id = num(form.get("listing"));
  const dir = String(form.get("directory") ?? "") as Dir;
  if (!["business", "church", "mosque"].includes(dir)) done(form, FALLBACK, "Choose the listing type.", "err");
  const f = {
    name: text(form, "name", 200), category: text(form, "category", 120), blurb: text(form, "blurb", 600), country: text(form, "country", 80),
    state: text(form, "state", 80), city: text(form, "city", 120), phone: text(form, "phone", 40), keywords: text(form, "keywords", 400),
    service_areas: text(form, "service_areas", 400), licenses: text(form, "licenses", 400),
  };
  const online = form.get("online") === "on";
  const lat = String(form.get("lat") ?? "").trim(); const lon = String(form.get("lon") ?? "").trim();
  const details: Record<string, string> = {};
  for (const fd of [...DETAIL_FIELDS.shared, ...DETAIL_FIELDS[dir]]) details[fd.key] = text(form, `d_${fd.key}`, fd.long ? 2000 : 300);
  details.online = online ? "yes" : "";
  const imageLabel = String(form.get("image_label") ?? "unknown");
  const photoSource = text(form, "photo_source", 300); const photoRights = text(form, "photo_rights", 300);
  // Validation
  const errs: string[] = [];
  if (f.name.length < 2) errs.push("a name");
  if (!f.category) errs.push("a category");
  if (!online && (!f.country || !f.city)) errs.push("a city and country (or tick online only)");
  if (!isUrl(details.website ?? "") || !isUrl(details.livestream ?? "")) errs.push("web addresses that start with https://");
  if (!isEmail(details.email ?? "")) errs.push("a valid public email");
  if ((lat || lon) && !(Math.abs(Number(lat)) <= 90 && Math.abs(Number(lon)) <= 180 && lat !== "" && lon !== "")) errs.push("coordinates within range (latitude −90 to 90, longitude −180 to 180)");
  if (!["owner", "illustrative", "unknown"].includes(imageLabel)) errs.push("an image label");
  if (errs.length) done(form, FALLBACK, `Please give ${errs.join(", ")}.`, "err");
  const latN = lat ? Number(lat) : null; const lonN = lon ? Number(lon) : null;

  if (!id) {
    // Duplicate guard: same normalised name in the same city, or the same phone or website anywhere.
    if (form.get("not_duplicate") !== "on") {
      const all = (await sql`select wp_id, name, city, phone, content_html from listings where directory = ${dir}::directory_kind and status <> 'trash' and (lower(city) = lower(${f.city}) or ${f.phone} <> '' or ${details.website ?? ""} <> '')`) as { wp_id: number; name: string; city: string; phone: string; content_html: string }[];
      const n = normName(f.name); const p = normPhone(f.phone); const site = (details.website ?? "").replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
      const hit = all.find((x) => (normName(x.name) === n && x.city.toLowerCase() === f.city.toLowerCase()) || (p.length >= 7 && normPhone(x.phone) === p) || (site.length > 4 && x.content_html.includes(site)));
      if (hit) done(form, FALLBACK, `This looks like listing #${hit.wp_id} (“${hit.name.replace(/<[^>]+>/g, "")}”). Open it instead, or tick “This is not a duplicate” and save again.`, "err");
    }
    const canPublish = staff.caps.has("directory.publish");
    const pub: Publication = form.get("publish_now") === "on" && canPublish ? "published" : "in_review";
    const [seq] = (await sql`select nextval('new_listing_wp_id')::bigint id`) as { id: number }[];
    const newId = seq!.id;
    let slug = slugify(f.name);
    const taken = (await sql`select path from listings where path like ${DIR_PATH[dir] + slug + "%"}`) as { path: string }[];
    if (taken.some((t) => t.path === `${DIR_PATH[dir]}${slug}/`)) slug = `${slug}-${String(newId).slice(-4)}`;
    const path = `${DIR_PATH[dir]}${slug}/`;
    const html = bodyFor(dir, details, f.phone);
    await sql`insert into listings (wp_id, directory, slug, path, status, name, category, country, state, city, lat, lon, phone, blurb, keywords, service_areas, licenses, content_html, content_raw, published_at, modified_at)
      values (${newId}, ${dir}::directory_kind, ${slug}, ${path}, ${PUB_STATUS[pub]}, ${f.name}, ${f.category}, ${f.country}, ${f.state}, ${f.city}, ${latN}, ${lonN}, ${f.phone}, ${f.blurb}, ${f.keywords}, ${f.service_areas}, ${f.licenses}, ${html}, ${html}, ${pub === "published" ? new Date().toISOString() : null}, now())`;
    await sql`insert into listing_admin (wp_id, publication, source, image_label, photo_source, photo_rights, details, curated, updated_by)
      values (${newId}, ${pub}, 'admin', ${imageLabel}, ${photoSource}, ${photoRights}, ${JSON.stringify(details)}, ${["all"]}, ${staff.id})`;
    await audit(staff, { action: "listing.create", type: "listing", id: newId, after: { name: f.name, directory: dir, publication: pub, path } });
    await touch(path);
    done(form, `/manage/directory/?tab=${dir === "business" ? "businesses" : dir === "church" ? "churches" : "mosques"}&open=${newId}`, pub === "published" ? "Listing created and published." : "Listing created and waiting for review. Nothing is public until it's published.");
  }

  const a = await overlay(id!);
  if (!a) done(form, FALLBACK, "Listing not found.", "err");
  if (a.version !== Number(form.get("version") ?? -1)) done(form, FALLBACK, "Someone else changed this listing while you had it open. Reload to see their change.", "err");
  const [cur] = (await sql`select name, category, blurb, country, state, city, phone, keywords, service_areas, licenses, lat, lon, path, wp_id from listings where wp_id = ${id}`) as (Record<string, string | number | null>)[];
  const changed: string[] = [];
  for (const [k, v] of Object.entries(f)) if (String(cur![k] ?? "") !== v) changed.push(k);
  if ((cur!.lat ?? null) !== latN || (cur!.lon ?? null) !== lonN) changed.push("coordinates");
  for (const [k, v] of Object.entries(details)) if ((a.details?.[k] ?? "") !== v) changed.push(`details.${k}`);
  const curated = [...new Set([...(a.curated ?? []), ...changed])];
  const isNew = Number(id) >= 1_000_000;
  await sql`update listings set name = ${f.name}, category = ${f.category}, blurb = ${f.blurb}, country = ${f.country}, state = ${f.state}, city = ${f.city}, phone = ${f.phone},
      keywords = ${f.keywords}, service_areas = ${f.service_areas}, licenses = ${f.licenses}, lat = ${latN}, lon = ${lonN}, modified_at = now()
      ${isNew ? sql`, content_html = ${bodyFor(dir, details, f.phone)}, content_raw = ${bodyFor(dir, details, f.phone)}` : sql``}
    where wp_id = ${id}`;
  const rows = (await sql`update listing_admin set details = ${JSON.stringify(details)}, image_label = ${imageLabel}, photo_source = ${photoSource}, photo_rights = ${photoRights},
      curated = ${curated}, version = version + 1, updated_by = ${staff.id}, updated_at = now() where wp_id = ${id} and version = ${a.version} returning version`) as unknown[];
  if (!rows.length) done(form, FALLBACK, "Someone else changed this listing at the same moment. Reload and check.", "err");
  await audit(staff, { action: "listing.edit", type: "listing", id: id!, reason: text(form, "reason", 300), before: Object.fromEntries(changed.filter((c) => !c.startsWith("details.")).map((c) => [c, cur![c] ?? null])), after: { changed } });
  await touch(String(cur!.path));
  done(form, FALLBACK, changed.length ? `Saved ${changed.length} change${changed.length === 1 ? "" : "s"}.${isNew ? "" : " Fields you changed are protected from future imports."}` : "No changes to save.");
}

/** Publication only. Never changes ownership, verification or plan. */
export async function setPublication(form: FormData) {
  const id = num(form.get("listing"));
  const to = String(form.get("to") ?? "") as Publication;
  const reason = text(form, "reason", 600);
  if (!id || !PUBLICATION.includes(to)) done(form, FALLBACK, "Choose a status.", "err");
  const cap: Cap = to === "published" ? "directory.publish" : ["archived", "suspended"].includes(to) ? "directory.archive" : "directory.manage";
  const staff = await assertCap(cap);
  if (["suspended", "archived", "changes_requested"].includes(to) && reason.length < 5) done(form, FALLBACK, "Give a reason. It's kept on the listing's history.", "err");
  const a = await overlay(id!);
  if (!a) done(form, FALLBACK, "Listing not found.", "err");
  if (a.publication === "archived" && to !== "archived" && !staff.caps.has("directory.archive")) done(form, FALLBACK, "Restoring an archived listing needs the archive permission.", "err");
  const [l] = (await sql`select status, path from listings where wp_id = ${id}`) as { status: string; path: string }[];
  await sql`update listings set status = ${PUB_STATUS[to]}, modified_at = now(), published_at = coalesce(published_at, case when ${to} = 'published' then now() end) where wp_id = ${id}`;
  await sql`update listing_admin set publication = ${to}, publication_reason = ${reason}, version = version + 1, updated_by = ${staff.id}, updated_at = now() where wp_id = ${id}`;
  await audit(staff, { action: `listing.${to}`, type: "listing", id: id!, reason, before: { publication: a.publication, status: l?.status }, after: { publication: to, status: PUB_STATUS[to] } });
  let sent = "";
  if (form.get("notify") === "on" && ["changes_requested", "suspended"].includes(to)) sent = await notifyOwner(staff, id!, to === "changes_requested" ? "Changes needed on your Tokunbo Central listing" : "Your Tokunbo Central listing is paused", reason, `pub:${id}:${to}:${a.version}`);
  await touch(l?.path);
  done(form, FALLBACK, ({ published: "Published. Live within about five minutes.", archived: "Archived. Hidden from the directory, not deleted.", suspended: "Suspended. Hidden until restored.", changes_requested: "Changes requested.", in_review: "Sent for review.", draft: "Set to draft." } as Record<string, string>)[to]! + sent);
}

async function notifyOwner(staff: Awaited<ReturnType<typeof assertCap>>, id: string, subject: string, body: string, key: string) {
  const [o] = (await sql`select u.id, u.email, u.name, l.name listing from listings l join "user" u on u."wpUserId" = l.owner_wp_user where l.wp_id = ${id}`) as { id: string; email: string; name: string; listing: string }[];
  if (!o) return " No owner to notify.";
  const res = await queueMessage(staff, { toUserId: o.id, toAddress: o.email, subject, body: `Hi ${o.name},\n\nAbout your listing “${o.listing.replace(/<[^>]+>/g, "")}”:\n\n${body}\n\nTokunbo Central`, objectType: "listing", objectId: id, key });
  return " " + outboxSummary(res);
}

/** Owner-facing request to update details. Separate from internal notes. */
export async function requestUpdate(form: FormData) {
  const staff = await assertCap("directory.manage");
  const id = num(form.get("listing"));
  const message = text(form, "message", 2000);
  if (!id || message.length < 10) done(form, FALLBACK, "Write what the owner should update.", "err");
  const sent = await notifyOwner(staff, id!, "Please update your Tokunbo Central listing", message, `update:${id}:${createHash("sha1").update(message).digest("hex").slice(0, 12)}`);
  await audit(staff, { action: "listing.request_update", type: "listing", id: id! });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, `Update request recorded.${sent}`);
}

export async function listingNote(form: FormData) {
  const staff = await assertCap("directory.manage");
  const id = num(form.get("listing"));
  const body = text(form, "note", 5000);
  if (!id || body.length < 2) done(form, FALLBACK, "Write a note first.", "err");
  await addNote(staff, "listing", id!, body);
  revalidatePath(FALLBACK);
  done(form, FALLBACK, "Internal note added. Owners and the public never see it.");
}

export async function confirmContact(form: FormData) {
  const staff = await assertCap("directory.manage");
  const id = num(form.get("listing"));
  const how = text(form, "how", 300);
  if (!id || how.length < 3) done(form, FALLBACK, "Say how the contact details were confirmed.", "err");
  await overlay(id!);
  await sql`update listing_admin set contact_confirmed_at = now(), updated_by = ${staff.id}, updated_at = now(), version = version + 1 where wp_id = ${id}`;
  await sql`insert into listing_verifications (listing_wp_id, kind, status, method, reviewer_id, reviewed_at) values (${id}, 'contact', 'verified', ${how}, ${staff.id}, now())`;
  await audit(staff, { action: "listing.contact_confirmed", type: "listing", id: id!, reason: how });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, "Contact details marked as confirmed today.");
}

// ---------- Verification ----------

export async function addVerification(form: FormData) {
  const staff = await assertCap("directory.verify");
  const id = num(form.get("listing"));
  const kind = String(form.get("kind") ?? "");
  const outcome = String(form.get("outcome") ?? "pending");
  const method = text(form, "method", 300);
  const evidence = text(form, "evidence", 1000);
  if (!id || !["ownership", "license", "contact"].includes(kind) || !["pending", "verified"].includes(outcome)) done(form, FALLBACK, "Choose a verification type.", "err");
  if (outcome === "verified" && (method.length < 3 || evidence.length < 3)) done(form, FALLBACK, "Record the method and the evidence you checked.", "err");
  if (kind === "ownership" && outcome === "verified") {
    const [l] = (await sql`select owner_wp_user from listings where wp_id = ${id}`) as { owner_wp_user: number | null }[];
    if (!l?.owner_wp_user) done(form, FALLBACK, "Ownership can only be verified for a listing with an owner. Approve a claim first.", "err");
  }
  const months = (await freshness()).reverify_months;
  const rev = String(form.get("reverify_by") ?? "") || null;
  const [v] = (await sql`insert into listing_verifications (listing_wp_id, kind, status, method, evidence, requested_by, reviewer_id, reviewed_at, reverify_by)
    values (${id}, ${kind}, ${outcome}, ${method}, ${evidence}, ${staff.id}, ${outcome === "verified" ? staff.id : null}, ${outcome === "verified" ? new Date().toISOString() : null},
      ${outcome === "verified" ? (rev ?? null) : null}::date) returning id`) as { id: number }[];
  if (outcome === "verified" && !rev) await sql`update listing_verifications set reverify_by = (current_date + make_interval(months => ${months}))::date where id = ${v!.id}`;
  if (kind === "ownership" && outcome === "verified") await sql`update listings set verified_at = to_char(now(), 'YYYY-MM-DD'), modified_at = now() where wp_id = ${id}`;
  if (kind === "contact" && outcome === "verified") await sql`update listing_admin set contact_confirmed_at = now() where wp_id = ${id}`;
  await audit(staff, { action: `verification.${outcome === "verified" ? "verified" : "requested"}`, type: "listing", id: id!, reason: method, after: { verification: v!.id, kind } });
  await touch();
  done(form, FALLBACK, outcome === "verified" ? `${kind === "ownership" ? "Ownership" : kind === "license" ? "Licence check" : "Contact check"} recorded as verified.` : "Verification started. It shows as pending.");
}

export async function decideVerification(form: FormData) {
  const staff = await assertCap("directory.verify");
  const vid = num(form.get("verification"));
  const op = String(form.get("op") ?? "");
  const reason = text(form, "reason", 600);
  if (!vid || !["verified", "rejected", "removed", "expired"].includes(op)) done(form, FALLBACK, "Choose an outcome.", "err");
  if (op !== "verified" && reason.length < 5) done(form, FALLBACK, "Give a reason. It's kept with the verification.", "err");
  const [v] = (await sql`select listing_wp_id, kind, status from listing_verifications where id = ${vid}`) as { listing_wp_id: number; kind: string; status: string }[];
  if (!v) done(form, FALLBACK, "Verification not found.", "err");
  if (op === "verified" && v.status !== "pending") done(form, FALLBACK, "Only a pending verification can be approved.", "err");
  if (["removed", "expired"].includes(op) && v.status !== "verified") done(form, FALLBACK, "Only an active verification can be removed.", "err");
  const months = (await freshness()).reverify_months;
  await sql`update listing_verifications set status = ${op}, reviewer_id = ${staff.id}, reviewed_at = now(), end_reason = ${op === "verified" ? "" : reason},
    reverify_by = case when ${op} = 'verified' then (current_date + make_interval(months => ${months}))::date else reverify_by end where id = ${vid}`;
  if (v.kind === "ownership") {
    const [still] = (await sql`select count(*)::int n from listing_verifications where listing_wp_id = ${v.listing_wp_id} and kind = 'ownership' and status = 'verified'`) as { n: number }[];
    await sql`update listings set verified_at = ${still!.n ? new Date().toISOString().slice(0, 10) : ""}, modified_at = now() where wp_id = ${v.listing_wp_id}`;
  }
  await audit(staff, { action: `verification.${op}`, type: "listing", id: v.listing_wp_id, reason, before: { status: v.status }, after: { status: op, verification: Number(vid), kind: v.kind } });
  await touch();
  done(form, FALLBACK, op === "verified" ? "Verified." : op === "rejected" ? "Verification rejected." : "Verification removed. Ownership and plan are unchanged.");
}

// ---------- Ownership ----------

/**
 * Controlled ownership transfer. The form carries the owner the staff member saw; if it changed in the meantime
 * the transfer stops. A reason is required, both parties can be told, and ownership verification is reset because
 * it belonged to the previous owner.
 */
export async function transferOwnership(form: FormData) {
  const staff = await assertCap("directory.transfer");
  const id = num(form.get("listing"));
  const who = text(form, "to", 200).toLowerCase();
  const reason = text(form, "reason", 1000);
  const expected = String(form.get("expected_owner") ?? "");
  if (!id) done(form, FALLBACK, "Unknown listing.", "err");
  if (reason.length < 10) done(form, FALLBACK, "Explain the transfer (evidence, who asked). It's kept on the record.", "err");
  if (form.get("confirm") !== "on") done(form, FALLBACK, "Tick the confirmation to transfer ownership.", "err");
  let toUser: { id: string; name: string; email: string } | null = null;
  if (who !== "none") {
    const [u] = (await sql`select id, name, email from "user" where lower(email) = ${who} or lower(username) = ${who.replace(/^@/, "")} limit 2`) as { id: string; name: string; email: string }[];
    if (!u) done(form, FALLBACK, "No member found with that email or username.", "err");
    toUser = u;
  }
  const wp = toUser ? await ensureWpUserId(toUser.id) : null;
  const rows = (await sql`update listings set owner_wp_user = ${wp}, verified_at = '', modified_at = now()
    where wp_id = ${id} and coalesce(owner_wp_user::text, '') = ${expected} returning wp_id`) as unknown[];
  if (!rows.length) done(form, FALLBACK, "The owner changed since you opened this listing. Reload and check before transferring.", "err");
  await sql`update listing_verifications set status = 'removed', end_reason = ${"Ownership transferred: " + reason}, reviewer_id = ${staff.id}, reviewed_at = now() where listing_wp_id = ${id} and kind = 'ownership' and status in ('verified','pending')`;
  await overlay(id!);
  await sql`update listing_admin set disputed = false, version = version + 1, updated_by = ${staff.id}, updated_at = now() where wp_id = ${id}`;
  await audit(staff, { action: "listing.transfer", type: "listing", id: id!, reason, before: { owner_wp_user: expected || null }, after: { owner_wp_user: wp, member: toUser?.id ?? null } });
  let sent = "";
  if (form.get("notify") === "on" && toUser) {
    sent = " " + outboxSummary(await queueMessage(staff, { toUserId: toUser.id, toAddress: toUser.email, subject: "You now manage a listing on Tokunbo Central", body: `Hi ${toUser.name},\n\nOwnership of a directory listing has been transferred to your account. You can manage it from your account page.\n\nTokunbo Central`, objectType: "listing", objectId: id!, key: `transfer:${id}:${wp}` }));
  }
  await touch();
  done(form, FALLBACK, (toUser ? `Ownership transferred to ${toUser.name}. Ownership verification was reset for the new owner.` : "Ownership released. The listing is unclaimed.") + sent);
}

export async function setDispute(form: FormData) {
  const staff = await assertCap("directory.claims");
  const id = num(form.get("listing"));
  const on = form.get("on") === "1";
  const note = text(form, "note", 1000);
  if (!id) done(form, FALLBACK, "Unknown listing.", "err");
  if (note.length < 5) done(form, FALLBACK, on ? "Describe the dispute." : "Say how the dispute was resolved.", "err");
  await overlay(id!);
  await sql`update listing_admin set disputed = ${on}, dispute_note = ${note}, version = version + 1, updated_by = ${staff.id}, updated_at = now() where wp_id = ${id}`;
  if (on) {
    const claims = (await sql`select id::text from listing_claims where listing_wp_id = ${id} and status in ('pending','needs_evidence')`) as { id: string }[];
    for (const c of claims) {
      const [w] = (await sql`select version from admin_work where object_type = 'claim' and object_id = ${c.id}`) as { version: number }[];
      await updateWork("claim", c.id, w?.version ?? 0, { escalated: true });
    }
  }
  await audit(staff, { action: on ? "listing.dispute_open" : "listing.dispute_close", type: "listing", id: id!, reason: note });
  await touch();
  done(form, FALLBACK, on ? "Marked as disputed. Open claims on it are escalated; no claim can change the owner silently." : "Dispute closed.");
}

// ---------- Plan and featured placement ----------

/** Staff entitlement adjustment: needs a reason and an effective date, never marks anything paid, never changes ownership or verification. */
export async function adjustEntitlement(form: FormData) {
  const staff = await assertCap("directory.entitlements");
  const id = num(form.get("listing"));
  const plan = String(form.get("plan") ?? "");
  const reason = text(form, "reason", 600);
  const starts = String(form.get("starts") ?? "");
  const ends = String(form.get("ends") ?? "");
  if (!id || !["basic", "enhanced", "premium", "featured"].includes(plan)) done(form, FALLBACK, "Choose a plan.", "err");
  if (reason.length < 5) done(form, FALLBACK, "Give the reason for the adjustment.", "err");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(starts)) done(form, FALLBACK, "Choose an effective date.", "err");
  if (plan === "featured" && !/^\d{4}-\d{2}-\d{2}$/.test(ends)) done(form, FALLBACK, "A featured placement needs an end date.", "err");
  if (ends && ends < starts) done(form, FALLBACK, "The end date is before the start.", "err");
  const [l] = (await sql`select directory::text dir, tier, featured_until from listings where wp_id = ${id}`) as { dir: string; tier: string; featured_until: string }[];
  if (!l) done(form, FALLBACK, "Listing not found.", "err");
  if (l.dir !== "business") done(form, FALLBACK, "Church and mosque listings don't have paid plans.", "err");
  if (plan === "featured") await sql`update listings set featured_until = ${new Date(`${ends}T23:59:59Z`).toISOString()}, modified_at = now() where wp_id = ${id}`;
  else if (starts <= new Date().toISOString().slice(0, 10)) await sql`update listings set tier = ${plan === "basic" ? "" : plan}, modified_at = now() where wp_id = ${id}`;
  await sql`insert into listing_entitlements (listing_wp_id, plan, starts_at, ends_at, source, reason, created_by) values (${id}, ${plan}, ${starts}::date, ${ends || null}::date, 'admin', ${reason}, ${staff.id})`;
  await audit(staff, { action: "listing.entitlement_adjust", type: "listing", id: id!, reason, before: { tier: l.tier, featured_until: l.featured_until }, after: { plan, starts, ends: ends || null, paid: "unchanged" } });
  await touch();
  done(form, FALLBACK, `Entitlement recorded (${plan}${starts > new Date().toISOString().slice(0, 10) ? `, from ${starts}` : ""}). No payment was recorded and ownership and verification are unchanged.`);
}

// ---------- Reviews ----------

export async function moderateReview(form: FormData) {
  const staff = await assertCap("directory.reviews");
  const id = num(form.get("review"));
  const op = String(form.get("op") ?? "");
  const reason = text(form, "reason", 600);
  if (!id || !["approve", "hold", "hide", "restore", "escalate"].includes(op)) done(form, FALLBACK, "Choose an action.", "err");
  if (["hide", "hold", "escalate"].includes(op) && reason.length < 5) done(form, FALLBACK, "Give a reason. A low rating on its own isn't one.", "err");
  const [r] = (await sql`select status, listing_wp_id from listing_reviews where id = ${id}`) as { status: string; listing_wp_id: number }[];
  if (!r) done(form, FALLBACK, "Review not found.", "err");
  if (op === "escalate") {
    const [w] = (await sql`select version from admin_work where object_type = 'review' and object_id = ${id}`) as { version: number }[];
    await updateWork("review", id!, w?.version ?? 0, { escalated: true });
  } else {
    const to = { approve: "approved", restore: "approved", hold: "pending", hide: "rejected" }[op]!;
    await sql`update listing_reviews set status = ${to} where id = ${id}`;
  }
  const [after] = (await sql`select count(*)::int n, round(avg(rating)::numeric, 1)::float avg from listing_reviews where listing_wp_id = ${r.listing_wp_id} and status = 'approved'`) as { n: number; avg: number | null }[];
  await audit(staff, { action: `review.${op}`, type: "review", id: id!, reason, before: { status: r.status }, after: { op, public_rating: after?.avg ?? null, public_reviews: after?.n ?? 0 } });
  const [l] = (await sql`select path from listings where wp_id = ${r.listing_wp_id}`) as { path: string }[];
  await touch(l?.path);
  done(form, FALLBACK, `${({ approve: "Review published.", restore: "Review restored.", hold: "Review held for review.", hide: "Review hidden. It is kept, not deleted.", escalate: "Escalated." } as Record<string, string>)[op]} Public rating now ${after?.avg ?? "—"} from ${after?.n ?? 0} review${after?.n === 1 ? "" : "s"}.`);
}

// ---------- Corrections ----------

const CORR_FIELD: Record<string, string> = { name: "name", category: "category", phone: "phone", city: "city", country: "country", state: "state", blurb: "blurb", "details.website": "website", "details.email": "email", "details.address": "address", "details.hours": "hours" };

export async function logCorrection(form: FormData) {
  const staff = await assertCap("directory.corrections");
  const id = num(form.get("listing"));
  const kind = String(form.get("kind") ?? "");
  const field = String(form.get("field") ?? "");
  const proposed = text(form, "proposed", 2000);
  const source = text(form, "source", 300);
  if (!id || !["contact", "address", "closed", "category", "hours", "duplicate", "photo", "other"].includes(kind)) done(form, FALLBACK, "Choose what's wrong.", "err");
  if (field && !CORR_FIELD[field]) done(form, FALLBACK, "Unknown field.", "err");
  if (kind !== "closed" && proposed.length < 2) done(form, FALLBACK, "Give the proposed correction.", "err");
  let current = "";
  if (field) {
    const [l] = (await sql`select l.*, a.details from listings l left join listing_admin a on a.wp_id = l.wp_id where l.wp_id = ${id}`) as Record<string, unknown>[];
    current = field.startsWith("details.") ? String((l?.details as Record<string, string> | null)?.[field.slice(8)] ?? "") : String(l?.[field] ?? "");
  }
  const [c] = (await sql`insert into listing_corrections (listing_wp_id, kind, field, current_value, proposed, source, evidence, submitter_name, submitter_email, created_by)
    values (${id}, ${kind}, ${field}, ${current}, ${proposed}, ${source}, ${text(form, "evidence", 1000)}, ${text(form, "submitter_name", 120)}, ${text(form, "submitter_email", 200)}, ${staff.id}) returning id`) as { id: number }[];
  await audit(staff, { action: "correction.create", type: "correction", id: c!.id, after: { listing: Number(id), kind, field } });
  revalidatePath(FALLBACK);
  done(form, `/manage/directory/?tab=corrections&open=${c!.id}`, "Correction logged.");
}

export async function decideCorrection(form: FormData) {
  const staff = await assertCap("directory.corrections");
  const id = num(form.get("correction"));
  const op = String(form.get("op") ?? "");
  const reason = text(form, "reason", 1000);
  if (!id || !["accept", "clarify", "reject", "assign", "escalate"].includes(op)) done(form, FALLBACK, "Choose an action.", "err");
  const [c] = (await sql`select * from listing_corrections where id = ${id}`) as { listing_wp_id: number; kind: string; field: string; proposed: string; status: string; version: number; submitter_email: string }[];
  if (!c) done(form, FALLBACK, "Correction not found.", "err");
  if (c.version !== Number(form.get("version") ?? -1)) done(form, FALLBACK, "Someone else changed this correction. Reload to see it.", "err");
  if (["accept", "reject"].includes(op) && ["accepted", "rejected"].includes(c.status)) done(form, FALLBACK, "Already decided.", "err");
  if (["reject", "clarify", "escalate"].includes(op) && reason.length < 5) done(form, FALLBACK, "Give a reason.", "err");
  let applied = "";
  if (op === "assign") {
    const to = String(form.get("assignee") ?? "");
    await sql`update listing_corrections set assignee_id = ${to === "me" ? staff.id : to || null}, version = version + 1 where id = ${id}`;
  } else if (op === "escalate") {
    const [w] = (await sql`select version from admin_work where object_type = 'correction' and object_id = ${id}`) as { version: number }[];
    await updateWork("correction", id!, w?.version ?? 0, { escalated: true });
    await sql`update listing_corrections set version = version + 1 where id = ${id}`;
  } else if (op === "accept") {
    const lid = String(c.listing_wp_id);
    const a = await overlay(lid);
    if (c.kind === "closed") {
      await sql`update listings set status = 'trash', modified_at = now() where wp_id = ${lid}`;
      await sql`update listing_admin set publication = 'archived', publication_reason = ${`Closed (correction ${id})`}, version = version + 1 where wp_id = ${lid}`;
      applied = " The listing is archived as closed (not deleted).";
    } else if (c.field && CORR_FIELD[c.field]) {
      const [before] = (await sql`select l.*, a.details from listings l left join listing_admin a on a.wp_id = l.wp_id where l.wp_id = ${lid}`) as Record<string, unknown>[];
      if (c.field.startsWith("details.")) {
        const k = c.field.slice(8);
        if (["website"].includes(k) && !isUrl(c.proposed)) done(form, FALLBACK, "The proposed website isn't a valid web address. Edit the listing instead.", "err");
        await sql`update listing_admin set details = jsonb_set(details, ${[k]}, to_jsonb(${c.proposed}::text)), curated = array(select distinct unnest(curated || ${[c.field]})), version = version + 1 where wp_id = ${lid}`;
      } else {
        await sql.query(`update listings set ${CORR_FIELD[c.field]} = $1, modified_at = now() where wp_id = $2`, [c.proposed, lid]);
        await sql`update listing_admin set curated = array(select distinct unnest(curated || ${[c.field]})), version = version + 1 where wp_id = ${lid}`;
      }
      applied = ` ${c.field.replace("details.", "")} updated.`;
      await audit(staff, { action: "listing.edit", type: "listing", id: lid, reason: `Correction ${id}`, before: { [c.field]: c.field.startsWith("details.") ? (before?.details as Record<string, string> | null)?.[c.field.slice(8)] ?? "" : before?.[c.field] ?? "" }, after: { [c.field]: c.proposed } });
    } else applied = " Nothing was changed automatically; edit the listing if needed.";
    void a;
    await sql`update listing_corrections set status = 'accepted', decision_reason = ${reason}, decided_by = ${staff.id}, decided_at = now(), version = version + 1 where id = ${id}`;
  } else {
    await sql`update listing_corrections set status = ${op === "reject" ? "rejected" : "clarification"}, decision_reason = ${reason}, decided_by = ${op === "reject" ? staff.id : null}, decided_at = ${op === "reject" ? new Date().toISOString() : null}, version = version + 1 where id = ${id}`;
  }
  await audit(staff, { action: `correction.${op}`, type: "correction", id: id!, reason, before: { status: c.status } });
  let sent = "";
  if (op === "accept" && form.get("notify_owner") === "on") sent = await notifyOwner(staff, String(c.listing_wp_id), "We updated your Tokunbo Central listing", `We corrected your listing after a report: ${c.field ? `${c.field.replace("details.", "")} is now “${c.proposed}”.` : c.kind}${reason ? `\n\n${reason}` : ""}`, `corr:${id}`);
  if (op === "clarify" && form.get("ask_submitter") === "on" && /@/.test(c.submitter_email)) sent = " " + outboxSummary(await queueMessage(staff, { toAddress: c.submitter_email, subject: "About the correction you sent to Tokunbo Central", body: reason, objectType: "correction", objectId: id!, key: `corr-clarify:${id}:${c.version}` }));
  await touch();
  done(form, FALLBACK, ({ accept: "Correction accepted.", reject: "Correction rejected.", clarify: "Marked as needing clarification.", assign: "Assigned.", escalate: "Escalated." } as Record<string, string>)[op]! + applied + sent);
}

// ---------- Duplicates and merge ----------

/**
 * Merges a duplicate into a canonical listing. Reviews, claims, votes, verifications and entitlements move to the
 * canonical listing (a member's second review of the same place is kept but hidden), the duplicate's address
 * redirects, and the duplicate is archived with a pointer, never deleted.
 */
export async function mergeListings(form: FormData) {
  const staff = await assertCap("directory.merge");
  const keep = num(form.get("canonical"));
  const drop = num(form.get("duplicate"));
  const reason = text(form, "reason", 600);
  if (!keep || !drop || keep === drop) done(form, FALLBACK, "Choose two different listings.", "err");
  if (reason.length < 5) done(form, FALLBACK, "Say why these are the same place (not two branches).", "err");
  if (form.get("confirm") !== "on") done(form, FALLBACK, "Tick the confirmation to merge.", "err");
  const ls = (await sql`select wp_id, directory::text dir, path, owner_wp_user, status, name, phone, blurb, category from listings where wp_id in (${keep}, ${drop})`) as { wp_id: number; dir: string; path: string; owner_wp_user: number | null; status: string; name: string; phone: string; blurb: string; category: string }[];
  const K = ls.find((l) => String(l.wp_id) === keep); const D = ls.find((l) => String(l.wp_id) === drop);
  if (!K || !D) done(form, FALLBACK, "Listing not found.", "err");
  if (K.dir !== D.dir) done(form, FALLBACK, "Listings of different types can't be merged.", "err");
  const ownerChoice = String(form.get("owner") ?? "keep");
  if (K.owner_wp_user && D.owner_wp_user && K.owner_wp_user !== D.owner_wp_user && ownerChoice !== "keep" && ownerChoice !== "duplicate") done(form, FALLBACK, "Both listings have different owners. Choose whose ownership to keep.", "err");
  const fields = form.getAll("take").map(String).filter((f) => ["name", "phone", "blurb", "category"].includes(f));
  const moved: Record<string, number> = {};
  // Reviews: move unless the same member already reviewed the canonical listing; then keep theirs hidden on the archived copy.
  moved.reviews = ((await sql`update listing_reviews r set listing_wp_id = ${keep} where r.listing_wp_id = ${drop}
    and not exists (select 1 from listing_reviews x where x.listing_wp_id = ${keep} and x.user_id = r.user_id) returning id`) as unknown[]).length;
  await sql`update listing_reviews set status = 'rejected' where listing_wp_id = ${drop} and status <> 'rejected'`;
  moved.claims = ((await sql`update listing_claims set listing_wp_id = ${keep} where listing_wp_id = ${drop} returning id`) as unknown[]).length;
  moved.verifications = ((await sql`update listing_verifications set listing_wp_id = ${keep} where listing_wp_id = ${drop} and kind <> 'ownership' returning id`) as unknown[]).length;
  moved.entitlements = ((await sql`update listing_entitlements set listing_wp_id = ${keep} where listing_wp_id = ${drop} returning id`) as unknown[]).length;
  moved.corrections = ((await sql`update listing_corrections set listing_wp_id = ${keep} where listing_wp_id = ${drop} returning id`) as unknown[]).length;
  moved.votes = ((await sql`update listing_votes v set listing_wp_id = ${keep} where v.listing_wp_id = ${drop} and not exists (select 1 from listing_votes x where x.listing_wp_id = ${keep} and x.user_id = v.user_id) returning 1`.catch(() => [])) as unknown[]).length;
  if (ownerChoice === "duplicate" && D.owner_wp_user) await sql`update listings set owner_wp_user = ${D.owner_wp_user}, verified_at = '' where wp_id = ${keep}`;
  else if (!K.owner_wp_user && D.owner_wp_user) await sql`update listings set owner_wp_user = ${D.owner_wp_user} where wp_id = ${keep}`;
  for (const f of fields) await sql.query(`update listings set ${f} = (select ${f} from listings where wp_id = $1) where wp_id = $2`, [drop, keep]);
  if (form.get("take_media") === "on") await sql`update listings set featured_media_wp = coalesce((select featured_media_wp from listings where wp_id = ${drop}), featured_media_wp) where wp_id = ${keep}`;
  await sql`insert into redirects (from_path, to_path, note) values (${D.path}, ${K.path}, ${`merged listing ${drop} into ${keep}`}) on conflict (from_path) do update set to_path = excluded.to_path, note = excluded.note`;
  await sql`update listings set status = 'trash', modified_at = now() where wp_id = ${drop}`;
  await overlay(drop!); await overlay(keep!);
  await sql`update listing_admin set publication = 'archived', publication_reason = ${`Merged into ${keep}: ${reason}`}, merged_into = ${keep}, version = version + 1 where wp_id = ${drop}`;
  if (fields.length) await sql`update listing_admin set curated = array(select distinct unnest(curated || ${fields})), version = version + 1 where wp_id = ${keep}`;
  await sql`insert into listing_merges (canonical, duplicate, choices, moved, merged_by) values (${keep}, ${drop}, ${JSON.stringify({ owner: ownerChoice, fields, media: form.get("take_media") === "on" })}, ${JSON.stringify(moved)}, ${staff.id})`;
  await audit(staff, { action: "listing.merge", type: "listing", id: keep!, reason, after: { duplicate: Number(drop), moved, redirect: `${D.path} → ${K.path}` } });
  await audit(staff, { action: "listing.merged_into", type: "listing", id: drop!, reason, after: { canonical: Number(keep) } });
  await touch(K.path); await touch(D.path);
  done(form, `/manage/directory/?tab=${K.dir === "business" ? "businesses" : K.dir === "church" ? "churches" : "mosques"}&open=${keep}`, `Merged. Moved ${moved.reviews} reviews, ${moved.claims} claims and ${moved.entitlements} entitlements; ${D.path} now redirects here. The duplicate is archived, not deleted.`);
}

// ---------- Website link checks ----------

async function checkOne(url: string): Promise<{ status: "ok" | "broken" | "redirect" | "error"; note: string }> {
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 6000);
    let r = await fetch(url, { method: "HEAD", redirect: "manual", signal: ctl.signal, headers: { "user-agent": "TokunboCentral-LinkCheck/1.0" } });
    if (r.status === 405 || r.status === 403) r = await fetch(url, { method: "GET", redirect: "manual", signal: ctl.signal, headers: { "user-agent": "TokunboCentral-LinkCheck/1.0" } });
    clearTimeout(t);
    if (r.status >= 200 && r.status < 300) return { status: "ok", note: `HTTP ${r.status}` };
    if (r.status >= 300 && r.status < 400) return { status: "redirect", note: `Moves to ${r.headers.get("location") ?? "another address"}` };
    return { status: r.status === 404 || r.status === 410 ? "broken" : "error", note: `HTTP ${r.status}` };
  } catch (e) {
    return { status: "error", note: (e as Error).name === "AbortError" ? "No answer within 6 seconds" : "Couldn't connect" };
  }
}

/** Checks the website of one listing, or of the 15 least recently checked listings that have one. */
export async function checkLinks(form: FormData) {
  const staff = await assertCap("directory.manage");
  const id = num(form.get("listing"));
  const rows = (await sql`select l.wp_id, coalesce(nullif(a.details->>'website', ''), substring(l.content_html from 'href="(https?://[^"]+)"')) url from listings l left join listing_admin a on a.wp_id = l.wp_id
    where l.status = 'publish' and (${id ?? ""} = '' or l.wp_id = ${id ?? 0}) order by a.link_checked_at nulls first limit ${id ? 1 : 40}`) as { wp_id: number; url: string | null }[];
  const targets = rows.filter((r) => r.url && !/tokunbocentral\.com|google\.com\/maps|facebook|instagram|wa\.me/.test(r.url)).slice(0, 15);
  if (!targets.length) done(form, FALLBACK, id ? "This listing has no website to check." : "No websites to check.", "err");
  let broken = 0;
  for (const t of targets) {
    const res = await checkOne(t.url!);
    if (res.status === "broken" || res.status === "error") broken++;
    await overlay(String(t.wp_id));
    await sql`update listing_admin set link_status = ${res.status}, link_note = ${`${t.url} · ${res.note}`}, link_checked_at = now() where wp_id = ${t.wp_id}`;
  }
  await audit(staff, { action: "listing.link_check", type: "listing", id: id ?? "batch", after: { checked: targets.length, problems: broken } });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, `Checked ${targets.length} website${targets.length === 1 ? "" : "s"}: ${broken} problem${broken === 1 ? "" : "s"}.`);
}

// ---------- Saved views ----------

export async function saveView(form: FormData) {
  const staff = await assertCap("directory.manage");
  const name = text(form, "name", 60);
  const query = String(form.get("query") ?? "").slice(0, 500);
  if (name.length < 2 || !query.startsWith("?")) done(form, FALLBACK, "Name the view.", "err");
  await sql`insert into admin_saved_views (staff_id, page, name, query) values (${staff.id}, 'directory', ${name}, ${query})`;
  done(form, FALLBACK, "View saved.");
}

export async function deleteView(form: FormData) {
  const staff = await assertCap("directory.manage");
  const id = num(form.get("view"));
  if (id) await sql`delete from admin_saved_views where id = ${id} and staff_id = ${staff.id}`;
  done(form, FALLBACK, "View removed.");
}
