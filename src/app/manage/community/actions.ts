"use server";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { assertCap } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";
import { addNote } from "@/lib/admin/audit";
import { checksFor, missingRequired } from "@/lib/admin/checks";
import { queueMessage, outboxSummary } from "@/lib/admin/outbox";
import { slugify } from "@/lib/admin/content";
import { POLICIES } from "@/lib/admin/community";
import { done, text, updateWork } from "@/lib/admin/work";

const FALLBACK = "/manage/community/";
const num = (v: FormDataEntryValue | null) => (/^\d{1,12}$/.test(String(v ?? "")) ? String(v) : null);

function refresh() {
  revalidatePath("/community/");
  revalidatePath("/community/recent/");
  revalidatePath(FALLBACK);
}

/** Hide or restore a single post. Hidden posts keep their id and address; nothing is deleted. */
export async function setPostStatus(form: FormData) {
  const staff = await assertCap("community.moderate");
  const id = num(form.get("post"));
  const status = String(form.get("status") ?? "");
  const reason = text(form, "reason", 500);
  if (!id || !["publish", "hidden"].includes(status)) done(form, FALLBACK, "Unknown post.", "err");
  if (status === "hidden" && reason.length < 3) done(form, FALLBACK, "Give a reason for hiding the post.", "err");
  const [p] = (await sql`select status, is_first, topic_id from forum_posts where id = ${id}`) as { status: string; is_first: boolean; topic_id: number }[];
  if (!p) done(form, FALLBACK, "Post not found.", "err");
  await sql`update forum_posts set status = ${status} where id = ${id}`;
  if (p.is_first) await sql`update forum_topics set status = ${status} where id = ${p.topic_id}`;
  await audit(staff, { action: status === "hidden" ? "forum.hide" : "forum.restore", type: "forum", id: id!, reason, before: { status: p.status }, after: { status } });
  refresh();
  done(form, FALLBACK, status === "hidden" ? "Post hidden." : "Post restored.");
}

/** Lock, pin or mark a conversation solved, or move it to another category. */
export async function updateTopic(form: FormData) {
  const staff = await assertCap("community.moderate");
  const id = num(form.get("topic"));
  const op = String(form.get("op") ?? "");
  if (!id) done(form, FALLBACK, "Unknown conversation.", "err");
  const [t] = (await sql`select closed, sticky, solved, forum_id from forum_topics where id = ${id}`) as { closed: boolean; sticky: boolean; solved: boolean; forum_id: number }[];
  if (!t) done(form, FALLBACK, "Conversation not found.", "err");
  let after: Record<string, unknown> = {};
  if (op === "lock") { await sql`update forum_topics set closed = not closed where id = ${id}`; after = { closed: !t.closed }; }
  else if (op === "pin") { await sql`update forum_topics set sticky = not sticky where id = ${id}`; after = { sticky: !t.sticky }; }
  else if (op === "solved") { await sql`update forum_topics set solved = not solved where id = ${id}`; after = { solved: !t.solved }; }
  else if (op === "move") {
    const to = num(form.get("forum"));
    const ok = to ? ((await sql`select 1 from forums where id = ${to} and not is_cat`) as unknown[]).length : 0;
    if (!ok) done(form, FALLBACK, "Choose a category to move to.", "err");
    // The old address redirects to the new one so links keep working.
    const [old] = (await sql`select '/community/' || f.slug || '/' || t.slug || '/' p from forum_topics t join forums f on f.id = t.forum_id where t.id = ${id}`) as { p: string }[];
    await sql`update forum_topics set forum_id = ${to} where id = ${id}`;
    const [neu] = (await sql`select '/community/' || f.slug || '/' || t.slug || '/' p from forum_topics t join forums f on f.id = t.forum_id where t.id = ${id}`) as { p: string }[];
    if (old && neu && old.p !== neu.p) await sql`insert into redirects (from_path, to_path, note) values (${old.p}, ${neu.p}, 'moved in admin portal') on conflict (from_path) do update set to_path = excluded.to_path`;
    after = { forum_id: Number(to), redirect: old?.p };
  } else done(form, FALLBACK, "Unknown action.", "err");
  await audit(staff, { action: `topic.${op}`, type: "topic", id: id!, before: t, after });
  refresh();
  done(form, FALLBACK, "Conversation updated.");
}


/**
 * One decision on a report. The reported content is not presumed abusive: dismissing restores anything the spam
 * shield held, and upholding hides (never deletes). Every option except dismiss needs the review checklist.
 */
export async function reviewReport(form: FormData) {
  const staff = await assertCap("community.moderate");
  const id = num(form.get("flag"));
  const op = String(form.get("op") ?? "");
  const reason = text(form, "reason", 1000);
  const policy = String(form.get("policy") ?? "");
  const message = text(form, "member_message", 2000);
  const internal = text(form, "internal", 3000);
  if (!id || !["dismiss", "hide", "warn", "restrict", "lock", "escalate"].includes(op)) done(form, FALLBACK, "Choose a decision.", "err");
  const [f] = (await sql`select f.*, u.name uname, u.email uemail from moderation_flags f left join "user" u on u.id = f.user_id where f.id = ${id}`) as { status: string; content_type: string; content_id: number | null; topic_id: number | null; user_id: string | null; uname: string | null; uemail: string | null }[];
  if (!f) done(form, FALLBACK, "Report not found.", "err");
  if (op !== "escalate" && f.status !== "open") done(form, FALLBACK, "This report was already decided. Reopen it from the Approval Inbox first.", "err");
  if (op === "dismiss" && reason.length < 3) done(form, FALLBACK, "Say why the report is dismissed.", "err");
  if (["hide", "warn", "restrict"].includes(op) && !POLICIES.includes(policy as (typeof POLICIES)[number])) done(form, FALLBACK, "Choose which rule was broken.", "err");
  if (op !== "dismiss" && op !== "escalate") {
    const missing = missingRequired(await checksFor("flag", id!));
    if (missing.length) done(form, FALLBACK, `Complete the review checklist first: ${missing.map((m) => m.label).join("; ")}.`, "err");
  }
  const postId = f.content_type === "post" ? f.content_id : null;
  const topicId = f.topic_id ?? (f.content_type === "topic" ? f.content_id : null);
  const after: Record<string, unknown> = { op };

  if (op === "escalate") {
    if (reason.length < 3) done(form, FALLBACK, "Say why you're escalating.", "err");
    const ok = await updateWork("flag", id!, Number(form.get("version") ?? 0), { escalated: true });
    if (!ok) done(form, FALLBACK, "Someone else changed this report while you had it open. Reload to see their change.", "err");
  } else if (op === "dismiss") {
    await sql`update moderation_flags set status = 'dismissed', reviewed_by = ${staff.id}, reviewed_at = now() where id = ${id}`;
    if (form.get("restore") === "on") {
      if (postId) await sql`update forum_posts set status = 'publish' where id = ${postId} and status in ('pending', 'hidden')`;
      if (f.content_type === "topic" && topicId) await sql`update forum_topics set status = 'publish' where id = ${topicId} and status in ('pending', 'hidden')`;
      after.restored = true;
    }
  } else {
    await sql`update moderation_flags set status = 'upheld', reviewed_by = ${staff.id}, reviewed_at = now() where id = ${id}`;
    if (op === "hide" || form.get("hide") === "on") {
      if (postId) await sql`update forum_posts set status = 'hidden' where id = ${postId}`;
      if (f.content_type === "topic" && topicId) { await sql`update forum_topics set status = 'hidden' where id = ${topicId}`; await sql`update forum_posts set status = 'hidden' where topic_id = ${topicId} and is_first`; }
      after.hidden = true;
    }
    if (op === "lock" && topicId) { await sql`update forum_topics set closed = true where id = ${topicId}`; after.locked = true; }
    if (op === "warn" && f.user_id) {
      const [w] = (await sql`insert into member_warnings (user_id, policy, reason, object_type, object_id, created_by) values (${f.user_id}, ${policy}, ${reason || policy}, 'flag', ${id}, ${staff.id}) returning id`) as { id: number }[];
      after.warning = w!.id;
    }
    if (op === "restrict" && f.user_id) {
      if (!staff.caps.has("members.suspend")) done(form, FALLBACK, "Restricting a member needs the member-suspension permission. Escalate instead.", "err");
      const days = Math.min(Math.max(Number(form.get("days") ?? 7), 0), 3650);
      const ends = days > 0 ? new Date(Date.now() + days * 86400_000).toISOString() : null;
      const [r] = (await sql`insert into admin_member_restrictions (user_id, scope, reason, ends_at, created_by) values (${f.user_id}, 'community', ${`${policy}: ${reason || "community report"}`}, ${ends}, ${staff.id}) returning id`) as { id: number }[];
      after.restriction = r!.id;
      await audit(staff, { action: "member.restrict", type: "member", id: f.user_id, reason: policy, after: { restriction: r!.id, scope: "community", ends_at: ends, from_report: Number(id) } });
    }
    after.policy = policy;
  }
  await audit(staff, { action: `report.${op}`, type: "flag", id: id!, reason, before: { status: f.status }, after });
  if (internal) await addNote(staff, "flag", id!, internal);
  let sent = "";
  if (message && f.user_id && f.uemail && op !== "escalate") {
    sent = " " + outboxSummary(await queueMessage(staff, { toUserId: f.user_id, toAddress: f.uemail, subject: "About your post on Tokunbo Connect", body: message, objectType: "flag", objectId: id!, key: `report:${id}:${op}` }));
  }
  refresh();
  done(form, FALLBACK, ({ dismiss: "Report dismissed.", hide: "Report upheld. The content is hidden, not deleted.", warn: "Warning recorded.", restrict: "Community restriction added.", lock: "Conversation locked.", escalate: "Escalated." } as Record<string, string>)[op]! + sent);
}

/** Decides an appeal. The person deciding can't be the one who made the original decision. */
export async function decideAppeal(form: FormData) {
  const staff = await assertCap("community.moderate");
  const id = num(form.get("appeal"));
  const decision = String(form.get("decision") ?? "");
  const reason = text(form, "reason", 1000);
  if (!id || !["upheld", "overturned"].includes(decision)) done(form, FALLBACK, "Choose a decision.", "err");
  if (reason.length < 5) done(form, FALLBACK, "Explain the decision. The member is told the outcome.", "err");
  const [a] = (await sql`select a.*, u.email, u.name from moderation_appeals a join "user" u on u.id = a.user_id where a.id = ${id}`) as { status: string; object_type: string; object_id: string; user_id: string; email: string; name: string }[];
  if (!a) done(form, FALLBACK, "Appeal not found.", "err");
  if (a.status !== "open") done(form, FALLBACK, "This appeal was already decided.", "err");
  const [orig] = (a.object_type === "restriction"
    ? await sql`select created_by by from admin_member_restrictions where id = ${a.object_id}`
    : await sql`select created_by by from member_warnings where id = ${a.object_id}`) as { by: string | null }[];
  if (orig?.by === staff.id) done(form, FALLBACK, "You made the original decision, so someone else needs to decide the appeal.", "err");
  const rows = (await sql`update moderation_appeals set status = ${decision}, decided_by = ${staff.id}, decision_reason = ${reason}, decided_at = now() where id = ${id} and status = 'open' returning id`) as unknown[];
  if (!rows.length) done(form, FALLBACK, "Someone else decided this appeal first.", "err");
  if (decision === "overturned" && a.object_type === "restriction") {
    await sql`update admin_member_restrictions set lifted_at = now(), lifted_by = ${staff.id}, lift_reason = ${`Appeal overturned: ${reason}`} where id = ${a.object_id} and lifted_at is null`;
  }
  await audit(staff, { action: `appeal.${decision}`, type: "member", id: a.user_id, reason, after: { appeal: Number(id), object: `${a.object_type}:${a.object_id}` } });
  let sent = "";
  if (form.get("notify") === "on") {
    sent = " " + outboxSummary(await queueMessage(staff, { toUserId: a.user_id, toAddress: a.email, subject: "The outcome of your appeal",
      body: `Hi ${a.name},\n\nWe've reviewed your appeal. ${decision === "overturned" ? "We've reversed the original decision." : "We've kept the original decision."}\n\n${reason}\n\nTokunbo Central`, objectType: "member", objectId: a.user_id, key: `appeal:${id}` }));
  }
  refresh();
  done(form, FALLBACK, (decision === "overturned" ? "Appeal overturned." : "Original decision upheld.") + sent);
}

/** Category name, description, order and visibility. Visibility is kept beside the imported forum row. */
export async function saveCategory(form: FormData) {
  const staff = await assertCap("community.moderate");
  const id = num(form.get("forum"));
  const title = text(form, "title", 120);
  const description = text(form, "description", 500);
  const sort = Math.max(0, Math.min(9999, Number(form.get("sort") ?? 0) || 0));
  const hidden = form.get("hidden") === "on";
  if (!id || title.length < 2) done(form, FALLBACK, "Give the category a name.", "err");
  const [f] = (await sql`select title, description, sort from forums where id = ${id}`) as { title: string; description: string; sort: number }[];
  if (!f) done(form, FALLBACK, "Category not found.", "err");
  await sql`update forums set title = ${title}, description = ${description}, sort = ${sort} where id = ${id}`;
  await sql`insert into forum_category_settings (forum_id, hidden, updated_by) values (${id}, ${hidden}, ${staff.id})
    on conflict (forum_id) do update set hidden = excluded.hidden, updated_by = excluded.updated_by, updated_at = now()`;
  await audit(staff, { action: "category.update", type: "forum_category", id: id!, before: f, after: { title, description, sort, hidden } });
  refresh();
  done(form, FALLBACK, "Category saved.");
}

/**
 * Moves every conversation from one category into another, adds a redirect for each old address and for the
 * category page, and hides the emptied category. Nothing is deleted. The form repeats the counts the staff
 * member saw in the preview; if they changed, the merge stops.
 */
export async function mergeCategory(form: FormData) {
  const staff = await assertCap("community.moderate");
  const from = num(form.get("from"));
  const into = num(form.get("into"));
  const expected = Number(form.get("expected") ?? -1);
  if (!from || !into || from === into) done(form, FALLBACK, "Choose two different categories.", "err");
  const cats = (await sql`select id, slug, title from forums where id in (${from}, ${into}) and not is_cat`) as { id: number; slug: string; title: string }[];
  if (cats.length !== 2) done(form, FALLBACK, "Both must be categories that hold conversations.", "err");
  const src = cats.find((c) => String(c.id) === from)!;
  const dst = cats.find((c) => String(c.id) === into)!;
  const topics = (await sql`select id, slug from forum_topics where forum_id = ${from}`) as { id: number; slug: string }[];
  if (topics.length !== expected) done(form, FALLBACK, "The number of conversations changed since the preview. Check the preview again.", "err");
  const clash = (await sql`select t.slug from forum_topics t where t.forum_id = ${into} and t.slug = any(${topics.map((t) => t.slug)})`) as { slug: string }[];
  if (clash.length) done(form, FALLBACK, `Some conversations share an address with ones already in ${dst.title} (${clash.slice(0, 3).map((c) => c.slug).join(", ")}). Move or rename those first.`, "err");
  await sql`update forum_topics set forum_id = ${into} where forum_id = ${from}`;
  for (const t of topics) {
    await sql`insert into redirects (from_path, to_path, note) values (${`/community/${src.slug}/${t.slug}/`}, ${`/community/${dst.slug}/${t.slug}/`}, 'category merge') on conflict (from_path) do update set to_path = excluded.to_path`;
  }
  await sql`insert into redirects (from_path, to_path, note) values (${`/community/${src.slug}/`}, ${`/community/${dst.slug}/`}, 'category merge') on conflict (from_path) do update set to_path = excluded.to_path`;
  await sql`insert into forum_category_settings (forum_id, hidden, updated_by) values (${from}, true, ${staff.id}) on conflict (forum_id) do update set hidden = true, updated_by = excluded.updated_by, updated_at = now()`;
  await audit(staff, { action: "category.merge", type: "forum_category", id: from!, after: { into: Number(into), topics: topics.length, redirects: topics.length + 1 } });
  refresh();
  done(form, "/manage/community/?tab=categories", `Merged ${topics.length} conversation${topics.length === 1 ? "" : "s"} into ${dst.title}. Old addresses redirect; ${src.title} is hidden, not deleted.`);
}

/** Posts a staff announcement as a pinned conversation. */
export async function createAnnouncement(form: FormData) {
  const staff = await assertCap("community.moderate");
  const forum = num(form.get("forum"));
  const title = text(form, "title", 200);
  const body = text(form, "body", 20000);
  const lock = form.get("lock") === "on";
  if (!forum || title.length < 3 || body.length < 10) done(form, FALLBACK, "An announcement needs a category, a title and a message.", "err");
  const ok = ((await sql`select 1 from forums where id = ${forum} and not is_cat`) as unknown[]).length;
  if (!ok) done(form, FALLBACK, "Choose a category.", "err");
  let slug = slugify(title);
  const taken = (await sql`select slug from forum_topics where forum_id = ${forum} and slug like ${slug + "%"}`) as { slug: string }[];
  if (taken.some((t) => t.slug === slug)) slug = `${slug}-${taken.length + 1}`;
  const html = body.split(/\n{2,}/).map((p) => `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>")}</p>`).join("");
  const [t] = (await sql`insert into forum_topics (forum_id, slug, title, user_id, created_at, modified_at, last_post_at, sticky, closed, tags)
    values (${forum}, ${slug}, ${title}, ${staff.id}, now(), now(), now(), true, ${lock}, ${["announcement"]}) returning id`) as { id: number }[];
  await sql`insert into forum_posts (topic_id, user_id, body, created_at, modified_at, is_first) values (${t!.id}, ${staff.id}, ${html}, now(), now(), true)`;
  await audit(staff, { action: "announcement.create", type: "topic", id: t!.id, after: { forum: Number(forum), pinned: true, locked: lock } });
  refresh();
  done(form, "/manage/community/?tab=topics", "Announcement posted and pinned.");
}
