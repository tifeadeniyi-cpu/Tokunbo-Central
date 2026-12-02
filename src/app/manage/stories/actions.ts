"use server";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { assertCap } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";
import { done, text } from "@/lib/admin/work";

const FALLBACK = "/manage/stories/";
// Strips things that must never be published from a submission: emails, phone numbers, links.
const redact = (s: string) => s.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email removed]").replace(/https?:\/\/\S+/g, "[link removed]").replace(/\+?\d[\d\s().-]{7,}\d/g, "[number removed]");

export async function prepareDraft(form: FormData) {
  const staff = await assertCap("content.edit");
  const id = String(form.get("id") ?? "");
  if (!/^\d{1,12}$/.test(id)) done(form, FALLBACK, "Unknown submission.", "err");
  const [s] = (await sql`select title, body, publish_consent from content_submissions where id = ${id}`) as { title: string; body: string; publish_consent: boolean }[];
  if (!s) done(form, FALLBACK, "Submission not found.", "err");
  if (!s.publish_consent) done(form, FALLBACK, "This submitter didn't consent to publication. It can only be answered privately.", "err");
  const body = redact(s.body.replace(/<[^>]+>/g, "").trim());
  await sql`insert into story_drafts (submission_id, title, body, editor_id) values (${id}, ${s.title}, ${body}, ${staff.id}) on conflict (submission_id) do nothing`;
  await sql`update content_submissions set status = 'in_review' where id = ${id} and status = 'pending'`;
  await audit(staff, { action: "story.draft", type: "story", id });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, "Redacted draft created. Contact details and links were removed automatically; check the text before it moves on.");
}

export async function saveDraft(form: FormData) {
  const staff = await assertCap("content.edit");
  const id = String(form.get("id") ?? "");
  const version = Number(form.get("version") ?? 0);
  const title = text(form, "title", 200);
  const body = text(form, "body", 50000);
  const attribution = String(form.get("attribution") ?? "anonymous");
  if (!/^\d{1,12}$/.test(id) || !["anonymous", "first_name", "credited"].includes(attribution)) done(form, FALLBACK, "Unknown draft.", "err");
  if (title.length < 3 || body.length < 20) done(form, FALLBACK, "Give the draft a title and body.", "err");
  const r = (await sql`update story_drafts set title = ${title}, body = ${redact(body)}, attribution = ${attribution}, editor_id = ${staff.id}, updated_at = now(), version = version + 1
    where submission_id = ${id} and version = ${version} returning id`) as unknown[];
  if (!r.length) done(form, FALLBACK, "Someone else saved this draft while you were editing. Reload to see their version.", "err");
  await audit(staff, { action: "story.draft_save", type: "story", id, after: { attribution } });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, "Draft saved.");
}

/** Records that the promised pre-publication notice went out (manually, until email is connected). */
export async function recordNotice(form: FormData) {
  const staff = await assertCap("content.edit");
  const id = String(form.get("id") ?? "");
  const channel = text(form, "channel", 100);
  if (!/^\d{1,12}$/.test(id) || channel.length < 2) done(form, FALLBACK, "Say how the notice was sent (for example, email from the editor mailbox).", "err");
  await sql`update story_drafts set status = 'notice_sent', notice_sent_at = now(), notice_channel = ${channel}, version = version + 1 where submission_id = ${id}`;
  await audit(staff, { action: "story.notice", type: "story", id, reason: channel });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, "Pre-publication notice recorded.");
}

export async function markReady(form: FormData) {
  const staff = await assertCap("content.publish");
  const id = String(form.get("id") ?? "");
  const [d] = (await sql`select notice_sent_at from story_drafts where submission_id = ${id}`) as { notice_sent_at: string | null }[];
  if (!d) done(form, FALLBACK, "Prepare a draft first.", "err");
  if (!d.notice_sent_at) done(form, FALLBACK, "Record the pre-publication notice before marking it ready.", "err");
  await sql`update story_drafts set status = 'ready', version = version + 1 where submission_id = ${id}`;
  await sql`update content_submissions set status = 'approved' where id = ${id}`;
  await audit(staff, { action: "story.ready", type: "story", id });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, "Marked ready for publishing.");
}

/** Takedown: withdraws the draft and records the request. Anything already published is unpublished by an editor. */
export async function takedown(form: FormData) {
  const staff = await assertCap("content.edit");
  const id = String(form.get("id") ?? "");
  const reason = text(form, "reason", 500);
  if (!/^\d{1,12}$/.test(id) || reason.length < 3) done(form, FALLBACK, "Give the takedown reason.", "err");
  await sql`update story_drafts set status = 'withdrawn', version = version + 1 where submission_id = ${id}`;
  await sql`update content_submissions set status = 'declined' where id = ${id}`;
  await audit(staff, { action: "story.takedown", type: "story", id, reason });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, "Takedown recorded and the draft withdrawn.");
}
