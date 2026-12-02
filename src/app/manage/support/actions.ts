"use server";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { assertCap } from "@/lib/admin/permissions";
import { audit, addNote } from "@/lib/admin/audit";
import { done, text, updateWork } from "@/lib/admin/work";

const FALLBACK = "/manage/support/";
const STATUSES = ["new", "open", "waiting", "resolved", "spam"];

export async function setStatus(form: FormData) {
  const staff = await assertCap("support.handle");
  const id = String(form.get("id") ?? "");
  const status = String(form.get("status") ?? "");
  if (!/^\d{1,12}$/.test(id) || !STATUSES.includes(status)) done(form, FALLBACK, "Unknown case.", "err");
  const [m] = (await sql`select status from support_messages where id = ${id}`) as { status: string }[];
  if (!m) done(form, FALLBACK, "Case not found.", "err");
  await sql`update support_messages set status = ${status} where id = ${id}`;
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

export async function caseNote(form: FormData) {
  const staff = await assertCap("support.handle");
  const id = String(form.get("id") ?? "");
  const kind = String(form.get("kind") ?? "note");
  const body = text(form, "body", 5000);
  if (!/^\d{1,12}$/.test(id) || !body) done(form, FALLBACK, "Write something first.", "err");
  await addNote(staff, "support", id, kind === "reply" ? `Reply drafted for the customer (not sent: email isn't connected on the new site yet):\n${body}` : body);
  if (kind === "reply") await sql`update support_messages set status = 'waiting' where id = ${id} and status in ('new','open')`;
  revalidatePath(FALLBACK);
  done(form, FALLBACK, kind === "reply" ? "Reply saved on the case. Send it from the support mailbox until email is connected here." : "Internal note added.");
}
