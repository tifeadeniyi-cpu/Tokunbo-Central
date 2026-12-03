"use server";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { assertCap } from "@/lib/admin/permissions";
import { audit, addNote } from "@/lib/admin/audit";
import { done, text, updateWork } from "@/lib/admin/work";
import { queueMessage, outboxSummary } from "@/lib/admin/outbox";

const FALLBACK = "/manage/support/";
const STATUSES = ["new", "open", "waiting", "resolved", "spam"];

export async function setStatus(form: FormData) {
  const staff = await assertCap("support.handle");
  const id = String(form.get("id") ?? "");
  const status = String(form.get("status") ?? "");
  if (!/^\d{1,12}$/.test(id) || !STATUSES.includes(status)) done(form, FALLBACK, "Unknown case.", "err");
  const [m] = (await sql`select status from support_messages where id = ${id}`) as { status: string }[];
  if (!m) done(form, FALLBACK, "Case not found.", "err");
  await sql`update support_messages set status = ${status}, resolved_at = case when ${status} = 'resolved' then now() else null end, last_activity_at = now() where id = ${id}`;
  await audit(staff, { action: `support.${status}`, type: "support", id, before: m, after: { status }, reason: text(form, "reason", 500) });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, status === "spam" ? "Moved to spam." : status === "resolved" ? "Case resolved." : `Status set to ${status}.`);
}

export async function bulkSpam(form: FormData) {
  const staff = await assertCap("support.handle");
  const ids = form.getAll("ids").map(String).filter((v) => /^\d{1,12}$/.test(v)).slice(0, 25);
  if (!ids.length) done(form, FALLBACK, "Select at least one message on this page.", "err");
  await sql`update support_messages set status = 'spam' where id = any(${ids}::bigint[]) and status <> 'spam'`;
  for (const id of ids) await audit(staff, { action: "support.spam", type: "support", id, reason: "bulk" });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, `${ids.length} message${ids.length === 1 ? "" : "s"} moved to spam.`);
}

export async function assignCase(form: FormData) {
  const staff = await assertCap("support.handle");
  const id = String(form.get("id") ?? "");
  if (!/^\d{1,12}$/.test(id)) done(form, FALLBACK, "Unknown case.", "err");
  const to = String(form.get("assignee") ?? "");
  const assignee = to === "me" ? staff.id : to || null;
  if (assignee && assignee !== staff.id && !staff.caps.has("queue.assign")) done(form, FALLBACK, "Only people who can assign work can assign it to others.", "err");
  const ok = await updateWork("support", id, Number(form.get("version") ?? 0), { assignee_id: assignee });
  if (!ok) done(form, FALLBACK, "Someone else changed this case while you had it open. Reload to see their change.", "err");
  await audit(staff, { action: "support.assign", type: "support", id, after: { assignee } });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, assignee ? "Assigned." : "Unassigned.");
}

const caseId = (form: FormData) => { const id = String(form.get("id") ?? ""); return /^\d{1,12}$/.test(id) ? id : null; };

/**
 * Sends a reply to the customer through the outbox. The form carries a one-time token, so a double click or a
 * resubmitted page can't send twice. Sending doesn't resolve the case; Resolve is its own action.
 */
export async function sendReply(form: FormData) {
  const staff = await assertCap("support.handle");
  const id = caseId(form);
  const body = text(form, "body", 10000);
  const token = String(form.get("token") ?? "");
  if (!id || body.length < 2) done(form, FALLBACK, "Write a reply first.", "err");
  if (!/^[0-9a-f-]{36}$/.test(token)) done(form, FALLBACK, "Reload the case and try again.", "err");
  const [m] = (await sql`select email, subject, status, user_id from support_messages where id = ${id}`) as { email: string; subject: string; status: string; user_id: string | null }[];
  if (!m) done(form, FALLBACK, "Case not found.", "err");
  if (m.status === "spam") done(form, FALLBACK, "This case is marked as spam. Move it back before replying.", "err");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m.email)) done(form, FALLBACK, "This case has no valid email address to reply to.", "err");
  const res = await queueMessage(staff, { toUserId: m.user_id, toAddress: m.email, subject: `Re: ${m.subject || "Your message to Tokunbo Central"}`, body, objectType: "support", objectId: id!, key: `support-reply:${id}:${token}` });
  if (res.duplicate) done(form, FALLBACK, "That reply was already recorded. It wasn't sent twice.");
  await sql`insert into support_replies (message_id, kind, body, author_id, outbox_id) values (${id}, 'reply', ${body}, ${staff.id}, ${res.id})`;
  await sql`update support_messages set status = case when status in ('new','open') then 'waiting' else status end, last_activity_at = now() where id = ${id}`;
  await sql`delete from support_drafts where message_id = ${id} and user_id = ${staff.id}`;
  revalidatePath(FALLBACK);
  done(form, FALLBACK, `Reply recorded. ${outboxSummary(res)}`);
}

/** Internal note on a case. Stored apart from replies and never sent. */
export async function caseNote(form: FormData) {
  const staff = await assertCap("support.handle");
  const id = caseId(form);
  const body = text(form, "body", 5000);
  if (!id || body.length < 2) done(form, FALLBACK, "Write a note first.", "err");
  await sql`insert into support_replies (message_id, kind, body, author_id) values (${id}, 'note', ${body}, ${staff.id})`;
  await sql`delete from support_drafts where message_id = ${id} and user_id = ${staff.id} and kind = 'note'`;
  await audit(staff, { action: "support.note", type: "support", id: id! });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, "Internal note added. The customer doesn't see it.");
}

/** Keeps an unsent reply or note on the server so it survives a closed tab or another device. */
export async function saveCaseDraft(form: FormData) {
  const staff = await assertCap("support.handle");
  const id = caseId(form);
  const kind = form.get("kind") === "note" ? "note" : "reply";
  const body = text(form, "body", 10000);
  if (!id) done(form, FALLBACK, "Unknown case.", "err");
  if (!body) await sql`delete from support_drafts where message_id = ${id} and user_id = ${staff.id}`;
  else await sql`insert into support_drafts (message_id, user_id, kind, body) values (${id}, ${staff.id}, ${kind}, ${body})
    on conflict (message_id, user_id) do update set kind = excluded.kind, body = excluded.body, updated_at = now()`;
  done(form, FALLBACK, body ? "Draft saved. Only you can see it." : "Draft cleared.");
}

/** Resolving is separate from replying. A reason is optional and kept internal. */
export async function resolveCase(form: FormData) {
  const staff = await assertCap("support.handle");
  const id = caseId(form);
  if (!id) done(form, FALLBACK, "Unknown case.", "err");
  const rows = (await sql`update support_messages set status = 'resolved', resolved_at = now(), last_activity_at = now() where id = ${id} and status <> 'resolved' returning id`) as unknown[];
  if (!rows.length) done(form, FALLBACK, "This case is already resolved.", "err");
  await audit(staff, { action: "support.resolved", type: "support", id: id!, reason: text(form, "reason", 500) });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, "Case resolved. It reopens if you set it back to open.");
}

export async function saveSavedReply(form: FormData) {
  const staff = await assertCap("support.handle");
  const id = String(form.get("reply") ?? "");
  const title = text(form, "title", 120);
  const body = text(form, "body", 5000);
  if (title.length < 2 || body.length < 2) done(form, FALLBACK, "A saved reply needs a name and text.", "err");
  if (/^\d{1,12}$/.test(id)) await sql`update admin_saved_replies set title = ${title}, body = ${body}, created_by = coalesce(created_by, ${staff.id}), updated_at = now() where id = ${id}`;
  else await sql`insert into admin_saved_replies (title, body, created_by) values (${title}, ${body}, ${staff.id})`;
  await audit(staff, { action: "support.saved_reply", type: "saved_reply", id: id || "new", after: { title } });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, "Saved reply stored.");
}

export async function deleteSavedReply(form: FormData) {
  const staff = await assertCap("support.handle");
  const id = String(form.get("reply") ?? "");
  if (!/^\d{1,12}$/.test(id)) done(form, FALLBACK, "Unknown saved reply.", "err");
  const [r] = (await sql`delete from admin_saved_replies where id = ${id} returning title`) as { title: string }[];
  await audit(staff, { action: "support.saved_reply_delete", type: "saved_reply", id, before: r });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, "Saved reply removed.");
}

/** Internal help articles staff link to in replies. */
export async function saveHelpArticle(form: FormData) {
  const staff = await assertCap("support.handle");
  const id = String(form.get("article") ?? "");
  const title = text(form, "title", 200);
  const body = text(form, "body", 20000);
  const tags = text(form, "tags", 200);
  if (title.length < 3 || body.length < 10) done(form, FALLBACK, "An article needs a title and some text.", "err");
  let ref = id;
  if (/^\d{1,12}$/.test(id)) await sql`update help_articles set title = ${title}, body = ${body}, tags = ${tags}, updated_by = ${staff.id}, updated_at = now() where id = ${id}`;
  else ref = String(((await sql`insert into help_articles (title, body, tags, updated_by) values (${title}, ${body}, ${tags}, ${staff.id}) returning id`) as { id: number }[])[0]!.id);
  await audit(staff, { action: "support.help_article", type: "help_article", id: ref, after: { title } });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, "Help article saved.");
}
