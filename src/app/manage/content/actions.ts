"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { assertCap, type Staff } from "@/lib/admin/permissions";
import { audit, addNote } from "@/lib/admin/audit";
import { publishChecks, missingRequired } from "@/lib/admin/checks";
import { NEW_POST_MIN, slugify, type Workflow } from "@/lib/admin/content";
import { zonedToUtc, isZone } from "@/lib/admin/tz";
import { done, text } from "@/lib/admin/work";
import { queueMessage } from "@/lib/admin/outbox";
import { siteOrigin } from "@/lib/mail";

const FALLBACK = "/manage/content/";
const SOURCES = ["post", "feed:diaspora-feed", "feed:fashion", "feed:music"];

function target(form: FormData) {
  const source = String(form.get("source") ?? "");
  const ref = String(form.get("ref") ?? "");
  if (!SOURCES.includes(source) || !ref || ref.length > 500) throw new Error("Bad item");
  if (source === "post" && !/^\d{1,12}$/.test(ref)) throw new Error("Bad item");
  return { source, ref, key: `${source}:${ref}` };
}

async function current(source: string, ref: string) {
  if (source === "post") {
    const [p] = (await sql`select p.wp_id, p.status, p.featured_media_wp, p.title, p.slug, p.path, p.content_html,
        exists (select 1 from post_terms pt join terms t on t.wp_id = pt.term_wp_id and t.taxonomy = pt.taxonomy where pt.post_wp_id = p.wp_id and t.slug in ('spotlight', 'community-voices', 'reader-stories')) spotlight
      from posts p where p.wp_id = ${ref}`) as { wp_id: number; status: string; featured_media_wp: number | null; title: string; slug: string; path: string; content_html: string; spotlight: boolean }[];
    if (!p) return null;
    const derived: Workflow = p.status === "publish" ? "published" : p.status === "future" ? "scheduled" : "draft";
    await sql`insert into editorial_items (source, ref, workflow) values ('post', ${ref}, ${derived}) on conflict do nothing`;
    const [e] = (await sql`select * from editorial_items where source = 'post' and ref = ${ref}`) as Record<string, unknown>[];
    return { post: p, e: e!, hasMedia: Boolean(p.featured_media_wp) || /<img\s/i.test(p.content_html), needsConsent: p.spotlight || String(e!.consent_ref ?? "") !== "" };
  }
  await sql`insert into editorial_items (source, ref, workflow, is_external) values (${source}, ${ref}, 'published', ${source !== "feed:music" || ref.startsWith("yt:")}) on conflict do nothing`;
  const [e] = (await sql`select * from editorial_items where source = ${source} and ref = ${ref}`) as Record<string, unknown>[];
  return { post: null, e: e!, hasMedia: false, needsConsent: false };
}

async function checksOk(source: string, ref: string, c: NonNullable<Awaited<ReturnType<typeof current>>>) {
  const e = c.e as { is_external: boolean; sponsored: boolean; sponsor_label: string; consent_ref: string; source_url: string };
  return missingRequired(await publishChecks(source, ref, { is_external: e.is_external, sponsored: e.sponsored, sponsor_label: e.sponsor_label, consent_ref: e.consent_ref, needs_consent: c.needsConsent, has_media: c.hasMedia, source_url: e.source_url }));
}

function refresh() {
  revalidatePath(FALLBACK);
  revalidatePath("/blog/");
}

/** Creates a new-site draft article. Nothing is public until it is approved and published or scheduled. */
export async function createContent(form: FormData) {
  const staff = await assertCap("content.edit");
  const title = text(form, "title", 200);
  if (title.length < 3) done(form, FALLBACK, "Give the article a title.", "err");
  let slug = slugify(text(form, "slug", 80) || title);
  const taken = (await sql`select slug from posts where slug = ${slug} or slug like ${slug + "-%"}`) as { slug: string }[];
  if (taken.length) slug = `${slug}-${taken.length + 1}`;
  const [u] = (await sql`select "wpUserId" wp from "user" where id = ${staff.id}`) as { wp: number | null }[];
  const [row] = (await sql`insert into posts (wp_id, slug, path, status, title, excerpt_html, content_html, content_raw, author_wp_id, published_at, modified_at, meta)
    select greatest(coalesce(max(wp_id), 0) + 1, ${NEW_POST_MIN}), ${slug}, '', 'draft', ${title}, ${text(form, "excerpt", 600)}, '', '', ${u?.wp ?? null}, null, now(), '{}'::jsonb
    from posts where wp_id >= ${NEW_POST_MIN} returning wp_id`) as { wp_id: number }[];
  const ref = String(row!.wp_id);
  await sql`update posts set path = '/?p=' || wp_id where wp_id = ${ref}`;
  await sql`insert into editorial_items (source, ref, workflow, owner_id, updated_by) values ('post', ${ref}, 'draft', ${staff.id}, ${staff.id})`;
  await sql`insert into content_revisions (post_wp_id, kind, title, note, saved_by) values (${ref}, 'edit', ${title}, 'Created', ${staff.id})`;
  await audit(staff, { action: "content.create", type: "content", id: `post:${ref}`, after: { title, slug } });
  refresh();
  redirect(`/manage/content/?type=article&open=post:${ref}&ptab=details&ok=${encodeURIComponent("Draft created. Add the body, then request review.")}`);
}

/** Saves the article body. Only for articles written on the new site; WordPress articles are edited in WordPress. */
export async function saveDraft(form: FormData) {
  const staff = await assertCap("content.edit");
  const { source, ref, key } = target(form);
  if (source !== "post" || Number(ref) < NEW_POST_MIN) done(form, FALLBACK, "This article comes from WordPress. Edit it there; a re-import would overwrite changes made here.", "err");
  const c = await current(source, ref);
  if (!c) done(form, FALLBACK, "Article not found.", "err");
  const version = Number(form.get("version") ?? 0);
  if (Number(c.e.version) !== version) done(form, FALLBACK, "Someone else saved this article while you had it open. Reload to see their changes; your text is still in the form.", "err");
  const title = text(form, "title", 200);
  const excerpt = text(form, "excerpt", 600);
  const body = text(form, "body", 200_000);
  if (title.length < 3) done(form, FALLBACK, "The title can't be empty.", "err");
  const slug = slugify(text(form, "slug", 80) || title);
  if (slug !== c.post!.slug && ((await sql`select 1 from posts where slug = ${slug} and wp_id <> ${ref}`) as unknown[]).length) done(form, FALLBACK, "Another article already uses that address. Choose a different slug.", "err");
  if (c.post!.status === "publish" && slug !== c.post!.slug) done(form, FALLBACK, "The address of a published article can't change here; it would break existing links.", "err");
  const html = body.split(/\n{2,}/).map((p) => (/^\s*</.test(p) ? p : `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>")}</p>`)).join("\n");
  await sql`update posts set title = ${title}, excerpt_html = ${excerpt}, content_html = ${html}, content_raw = ${body}, slug = ${slug}, modified_at = now() where wp_id = ${ref}`;
  const wf = c.e.workflow === "approved" || c.e.workflow === "scheduled" ? "in_review" : c.e.workflow;
  await sql`update editorial_items set version = version + 1, updated_at = now(), updated_by = ${staff.id}, workflow = ${wf as string} where source = 'post' and ref = ${ref}`;
  await sql`insert into content_revisions (post_wp_id, kind, title, excerpt_html, content_html, note, saved_by) values (${ref}, 'edit', ${title}, ${excerpt}, ${html}, ${text(form, "note", 300)}, ${staff.id})`;
  await audit(staff, { action: "content.edit", type: "content", id: key, after: { title, slug, workflow: wf } });
  refresh();
  done(form, FALLBACK, wf !== c.e.workflow ? "Saved. Because an approved article changed, it went back to review." : "Draft saved. A revision was recorded.");
}

/** Saves editorial details (ownership, source, rights, consent, sponsorship, SEO, social). */
export async function saveDetails(form: FormData) {
  const staff = await assertCap("content.edit");
  const { source, ref, key } = target(form);
  const c = await current(source, ref);
  if (!c) done(form, FALLBACK, "Item not found.", "err");
  if (Number(c.e.version) !== Number(form.get("version") ?? 0)) done(form, FALLBACK, "Someone else changed these details while you had them open. Reload to see their change.", "err");
  const url = text(form, "source_url", 600);
  if (url && !/^https?:\/\/[^\s]+$/.test(url)) done(form, FALLBACK, "The source link must start with http:// or https://", "err");
  const tz = String(form.get("timezone") ?? "America/Chicago");
  const owner = String(form.get("owner_id") ?? "");
  const editor = String(form.get("editor_id") ?? "");
  const reviewBy = String(form.get("review_by") ?? "");
  const sponsored = form.get("sponsored") === "on";
  const label = text(form, "sponsor_label", 120);
  const before = { ...c.e };
  await sql`update editorial_items set owner_id = ${owner || null}, editor_id = ${editor || null}, source_url = ${url}, attribution = ${text(form, "attribution", 300)},
    is_external = ${form.get("is_external") === "on"}, rights_note = ${text(form, "rights_note", 600)}, consent_ref = ${text(form, "consent_ref", 300)},
    sponsored = ${sponsored}, sponsor_label = ${label}, seo_title = ${text(form, "seo_title", 120)}, seo_description = ${text(form, "seo_description", 300)},
    social_title = ${text(form, "social_title", 120)}, timezone = ${isZone(tz) ? tz : "America/Chicago"}, review_by = ${/^\d{4}-\d{2}-\d{2}$/.test(reviewBy) ? reviewBy : null},
    version = version + 1, updated_at = now(), updated_by = ${staff.id} where source = ${source} and ref = ${ref}`;
  if (source.startsWith("feed:")) {
    const fk = source.slice(5);
    const title = text(form, "display_title", 200);
    await sql`insert into feed_overrides (feed_key, item_key, title, updated_by) values (${fk}, ${ref}, ${title || null}, ${staff.id})
      on conflict (feed_key, item_key) do update set title = excluded.title, updated_by = excluded.updated_by, updated_at = now()`;
  }
  await audit(staff, { action: "content.details", type: "content", id: key, before: { sponsored: before.sponsored, source_url: before.source_url, owner_id: before.owner_id }, after: { sponsored, source_url: url, owner_id: owner || null } });
  refresh();
  done(form, FALLBACK, "Details saved.");
}

export async function toggleContentCheck(form: FormData) {
  const staff = await assertCap("content.edit");
  const { key } = target(form);
  const check = String(form.get("check") ?? "");
  if (!["editorial", "rights", "verified", "social"].includes(check)) done(form, FALLBACK, "Unknown check.", "err");
  if (check === "editorial") await assertCap("content.publish");
  const had = ((await sql`delete from admin_checks where object_type = 'content' and object_id = ${key} and check_key = ${check} returning 1`) as unknown[]).length > 0;
  if (!had) await sql`insert into admin_checks (object_type, object_id, check_key, checked_by) values ('content', ${key}, ${check}, ${staff.id})`;
  await audit(staff, { action: had ? "check.clear" : "check.confirm", type: "content", id: key, after: { check } });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, had ? "Check cleared." : "Check confirmed.");
}

/**
 * Write for Us: tells the member author about a decision on their story. Only the request-changes reason reaches
 * them (as editorial_items.author_note); staff notes never do. Delivery goes through the outbox, so it's recorded
 * and only sends where email is switched on.
 */
async function notifyAuthor(staff: Staff, ref: string, op: string, reason: string, scheduledFor?: string | null) {
  const [a] = (await sql`select u.id, u.name, u.email, p.title, p.path, p.slug from posts p join "user" u on u.id = to_jsonb(p) ->> 'author_user_id' where p.wp_id = ${ref}`) as { id: string; name: string; email: string; title: string; path: string; slug: string }[];
  if (!a) return "";
  if (op === "request_changes") await sql`update editorial_items set author_note = ${reason}, author_note_at = now() where source = 'post' and ref = ${ref}`;
  if (!a.email) return "";
  const title = a.title.replace(/<[^>]+>/g, "").replace(/&#8217;/g, "’").replace(/&amp;/g, "&").slice(0, 140) || "your story";
  const dash = `${siteOrigin()}/write/`;
  const first = (a.name || "").split(/\s+/)[0] || "there";
  const when = scheduledFor ? new Date(scheduledFor).toLocaleString("en-US", { dateStyle: "long", timeStyle: "short", timeZone: "UTC" }) + " UTC" : "";
  const m = op === "request_changes" ? { subject: `Changes requested: ${title}`, body: `Hi ${first},\n\nThanks for your story "${title}". Our editors have asked for a few changes before it can be published:\n\n${reason}\n\nYou can update it and send it back from your Write for Us dashboard: ${dash}` }
    : op === "approve" ? { subject: `Approved: ${title}`, body: `Hi ${first},\n\nGood news: your story "${title}" has been approved. We'll let you know when it's scheduled or published.\n\nYour dashboard: ${dash}` }
    : op === "schedule" ? { subject: `Scheduled: ${title}`, body: `Hi ${first},\n\nYour story "${title}" is scheduled to go live on ${when}.\n\nYour dashboard: ${dash}` }
    : op === "publish" ? { subject: `Published: ${title}`, body: `Hi ${first},\n\nYour story "${title}" is now live on Tokunbo Central: ${siteOrigin()}${a.path && !a.path.startsWith("/?") ? a.path : `/${a.slug}/`}\n\nThank you for writing for the community.\n\nYour dashboard: ${dash}` }
    : null;
  if (!m) return "";
  const r = await queueMessage(staff, { toUserId: a.id, toAddress: a.email, subject: m.subject, body: m.body + "\n\nTokunbo Central\nAfrican roots. Global living.", objectType: "content", objectId: `post:${ref}` });
  return r.status === "sent" ? " The author was emailed." : r.status === "not_sent" ? ` The author wasn't emailed: ${r.note}` : r.status === "failed" ? " Emailing the author failed; see the message log." : "";
}

const NEEDS_PUBLISH = new Set(["request_changes", "approve", "schedule", "publish", "unpublish", "archive", "restore"]);

/** Moves an item through the editorial workflow. Publishing and scheduling re-check the checklist on the server. */
export async function transition(form: FormData) {
  const op = String(form.get("op") ?? "");
  const staff: Staff = await assertCap(NEEDS_PUBLISH.has(op) ? "content.publish" : "content.edit");
  const { source, ref, key } = target(form);
  const c = await current(source, ref);
  if (!c) done(form, FALLBACK, "Item not found.", "err");
  const wf = c.e.workflow as Workflow;
  const reason = text(form, "reason", 1000);
  const isPost = source === "post";
  const isNew = isPost && Number(ref) >= NEW_POST_MIN;
  let next: Workflow | null = null;
  let msg = "";

  if (op === "request_review") {
    if (!["draft", "changes_requested", "needs_update"].includes(wf)) done(form, FALLBACK, "Only drafts or items with requested changes can go to review.", "err");
    next = "in_review"; msg = "Sent for review.";
  } else if (op === "request_changes") {
    if (reason.length < 3) done(form, FALLBACK, "Say what needs to change.", "err");
    next = "changes_requested"; msg = "Changes requested. The note is on the item.";
  } else if (op === "approve") {
    if (wf !== "in_review") done(form, FALLBACK, "Only items in review can be approved.", "err");
    next = "approved"; msg = "Approved.";
  } else if (op === "plan") {
    const at = zonedToUtc(String(form.get("when") ?? ""), String(form.get("timezone") ?? ""));
    if (!at) done(form, FALLBACK, "Pick a date, time and time zone.", "err");
    await sql`update editorial_items set scheduled_for = ${at.toISOString()}, timezone = ${String(form.get("timezone"))}, version = version + 1, updated_at = now(), updated_by = ${staff.id} where source = ${source} and ref = ${ref}`;
    await audit(staff, { action: "content.plan", type: "content", id: key, after: { planned_for: at.toISOString() } });
    refresh();
    done(form, FALLBACK, "Planned date saved. It shows on the calendar as planned, not scheduled.");
  } else if (op === "schedule" || op === "publish") {
    if (!isPost) done(form, FALLBACK, "Curated feed items go live with the feed; they can't be scheduled.", "err");
    if (!["approved", "scheduled"].includes(wf)) done(form, FALLBACK, "Approve the article before scheduling or publishing it.", "err");
    const missing = await checksOk(source, ref, c);
    if (missing.length) done(form, FALLBACK, `Complete the publishing checklist first: ${missing.map((m) => m.label).join("; ")}.`, "err");
    if (op === "schedule") {
      const tz = String(form.get("timezone") ?? "");
      const at = zonedToUtc(String(form.get("when") ?? ""), tz);
      if (!at) done(form, FALLBACK, "Pick a date, time and time zone.", "err");
      if (at.getTime() < Date.now() + 60_000) done(form, FALLBACK, "Choose a time in the future, or publish now.", "err");
      if (!isNew) done(form, FALLBACK, "WordPress articles follow WordPress's schedule until the domain moves. Change the date in WordPress.", "err");
      await sql`update editorial_items set scheduled_for = ${at.toISOString()}, timezone = ${tz} where source = 'post' and ref = ${ref}`;
      next = "scheduled"; msg = `Scheduled. It goes live automatically at the chosen time (${tz}).`;
    } else {
      if (!isNew) done(form, FALLBACK, "WordPress articles are published in WordPress until the domain moves.", "err");
      await sql`update posts set status = 'publish', published_at = now(), modified_at = now(), path = case when path like '/?%' or path = '' then '/' || slug || '/' else path end where wp_id = ${ref}`;
      next = "published"; msg = "Published. It appears on the site within about five minutes.";
    }
  } else if (op === "unpublish" || op === "archive") {
    if (op === "unpublish" && reason.length < 3) done(form, FALLBACK, "Give a reason for unpublishing.", "err");
    if (isPost) await sql`update posts set status = 'draft', modified_at = now() where wp_id = ${ref} and status in ('publish', 'future')`;
    else await sql`insert into feed_overrides (feed_key, item_key, hidden, updated_by) values (${source.slice(5)}, ${ref}, true, ${staff.id}) on conflict (feed_key, item_key) do update set hidden = true, updated_by = excluded.updated_by, updated_at = now()`;
    next = op === "archive" ? "archived" : "needs_update";
    msg = isPost && !isNew ? "Hidden on the new site. WordPress still shows its own copy until the domain moves." : op === "archive" ? "Archived." : "Unpublished.";
  } else if (op === "restore") {
    if (!isPost) await sql`update feed_overrides set hidden = false, updated_by = ${staff.id}, updated_at = now() where feed_key = ${source.slice(5)} and item_key = ${ref}`;
    next = isPost ? "draft" : "published"; msg = isPost ? "Restored as a draft. It needs review before publishing again." : "Restored to the feed.";
  } else if (op === "needs_update") {
    next = "needs_update"; msg = "Marked as needing an update.";
  } else done(form, FALLBACK, "Unknown action.", "err");

  const r = (await sql`update editorial_items set workflow = ${next}, editor_id = case when ${op === "approve"} then ${staff.id} else editor_id end,
    version = version + 1, updated_at = now(), updated_by = ${staff.id} where source = ${source} and ref = ${ref} and version = ${Number(form.get("version") ?? c.e.version)} returning version`) as unknown[];
  if (!r.length) done(form, FALLBACK, "Someone else changed this item while you had it open. Reload to see their change.", "err");
  if (reason) await addNote(staff, "content", key, `${op.replace("_", " ")}: ${reason}`);
  await audit(staff, { action: `content.${op}`, type: "content", id: key, reason, before: { workflow: wf }, after: { workflow: next } });
  let mailed = "";
  if (isNew && ["request_changes", "approve", "schedule", "publish"].includes(op)) {
    try {
      const [s] = (await sql`select scheduled_for from editorial_items where source = 'post' and ref = ${ref}`) as { scheduled_for: string | null }[];
      mailed = await notifyAuthor(staff, ref, op, reason, s?.scheduled_for);
    } catch (e) { console.error("[content] author notice failed", e instanceof Error ? e.name : e); mailed = " The author couldn't be notified."; }
  }
  refresh();
  done(form, FALLBACK, msg + mailed);
}

/** Records a correction on a published item, with the reason, as a revision and in the audit log. */
export async function recordCorrection(form: FormData) {
  const staff = await assertCap("content.publish");
  const { source, ref, key } = target(form);
  const note = text(form, "correction", 1000);
  if (note.length < 5) done(form, FALLBACK, "Describe the correction.", "err");
  const c = await current(source, ref);
  if (!c) done(form, FALLBACK, "Item not found.", "err");
  const stamp = new Date().toISOString().slice(0, 10);
  await sql`update editorial_items set correction = trim(both E'\n' from correction || E'\n' || ${`${stamp}: ${note}`}), version = version + 1, updated_at = now(), updated_by = ${staff.id} where source = ${source} and ref = ${ref}`;
  if (c.post) await sql`insert into content_revisions (post_wp_id, kind, title, note, saved_by) values (${ref}, 'correction', ${c.post.title}, ${note}, ${staff.id})`;
  await audit(staff, { action: "content.correction", type: "content", id: key, reason: note });
  refresh();
  done(form, FALLBACK, "Correction recorded.");
}

export async function restoreRevision(form: FormData) {
  const staff = await assertCap("content.edit");
  const { source, ref, key } = target(form);
  const rev = String(form.get("revision") ?? "");
  if (source !== "post" || Number(ref) < NEW_POST_MIN || !/^\d{1,12}$/.test(rev)) done(form, FALLBACK, "Revisions can be restored only on articles written on the new site.", "err");
  const [r] = (await sql`select * from content_revisions where id = ${rev} and post_wp_id = ${ref} and kind in ('edit', 'restore')`) as { title: string; excerpt_html: string; content_html: string; saved_at: string }[];
  if (!r) done(form, FALLBACK, "Revision not found.", "err");
  await sql`update posts set title = ${r.title}, excerpt_html = ${r.excerpt_html}, content_html = ${r.content_html}, modified_at = now() where wp_id = ${ref}`;
  await sql`update editorial_items set workflow = case when workflow in ('approved','scheduled','published') then 'in_review' else workflow end, version = version + 1, updated_at = now(), updated_by = ${staff.id} where source = 'post' and ref = ${ref}`;
  await sql`insert into content_revisions (post_wp_id, kind, title, excerpt_html, content_html, note, saved_by) values (${ref}, 'restore', ${r.title}, ${r.excerpt_html}, ${r.content_html}, ${`Restored revision from ${r.saved_at}`}, ${staff.id})`;
  await audit(staff, { action: "content.restore_revision", type: "content", id: key, after: { revision: Number(rev) } });
  refresh();
  done(form, FALLBACK, "Revision restored as the current text. It needs review before going live again.");
}

/** Media metadata. Overrides sit beside the imported media row so a re-import can't erase them. */
export async function saveMedia(form: FormData) {
  const staff = await assertCap("content.edit");
  const id = String(form.get("media") ?? "");
  if (!/^\d{1,12}$/.test(id)) done(form, "/manage/content/media/", "Unknown file.", "err");
  const version = Number(form.get("version") ?? 0);
  const rights = String(form.get("rights_status") ?? "unknown");
  if (!["unknown", "owned", "licensed", "permission", "public_domain", "restricted"].includes(rights)) done(form, "/manage/content/media/", "Choose a rights status.", "err");
  const [cur] = (await sql`select version from media_overrides where wp_id = ${id}`) as { version: number }[];
  if ((cur?.version ?? 0) !== version) done(form, "/manage/content/media/", "Someone else changed this file's details. Reload to see their change.", "err");
  await sql`insert into media_overrides (wp_id, alt, caption, credit, rights_status, rights_note, updated_by)
    values (${id}, ${text(form, "alt", 300)}, ${text(form, "caption", 600)}, ${text(form, "credit", 200)}, ${rights}, ${text(form, "rights_note", 600)}, ${staff.id})
    on conflict (wp_id) do update set alt = excluded.alt, caption = excluded.caption, credit = excluded.credit, rights_status = excluded.rights_status,
      rights_note = excluded.rights_note, updated_by = excluded.updated_by, updated_at = now(), version = media_overrides.version + 1`;
  await audit(staff, { action: "media.details", type: "media", id, after: { rights_status: rights } });
  revalidatePath("/manage/content/media/");
  done(form, "/manage/content/media/", "File details saved.");
}
