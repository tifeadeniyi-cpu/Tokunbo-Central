"use server";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { assertCap, staffUsers, type Cap } from "@/lib/admin/permissions";
import { audit, addNote } from "@/lib/admin/audit";
import { QUEUE_TYPES, isQueueType, type QueueType } from "@/lib/admin/queue";
import { done, text, updateWork, ID } from "@/lib/admin/work";

const FALLBACK = "/manage/inbox/";

function target(form: FormData) {
  const type = String(form.get("type") ?? "");
  const id = String(form.get("id") ?? "");
  if (!isQueueType(type) || !ID.test(id)) throw new Error("Bad record");
  return { type, id };
}

/** The decisions each queue type allows, and what each one does to the authoritative record. */
const DECISIONS: Record<QueueType, Record<string, { label: string; needsReason: boolean }>> = {
  claim: { approve: { label: "Approved", needsReason: false }, changes: { label: "Evidence requested", needsReason: true }, reject: { label: "Rejected", needsReason: true }, reopen: { label: "Reopened", needsReason: true } },
  listing: { approve: { label: "Published", needsReason: false }, reject: { label: "Rejected", needsReason: true } },
  review: { approve: { label: "Approved", needsReason: false }, reject: { label: "Rejected", needsReason: false }, reopen: { label: "Back to pending", needsReason: false } },
  story: { approve: { label: "Approved for editorial", needsReason: false }, changes: { label: "Clarification requested", needsReason: true }, reject: { label: "Declined", needsReason: true }, spam: { label: "Marked as spam", needsReason: false }, reopen: { label: "Reopened", needsReason: true } },
  forum: { approve: { label: "Published", needsReason: false }, reject: { label: "Hidden", needsReason: true } },
  flag: { approve: { label: "Flag upheld (content stays hidden)", needsReason: false }, reject: { label: "Flag dismissed", needsReason: true }, reopen: { label: "Reopened", needsReason: false } },
};

export async function decide(form: FormData) {
  const { type, id } = target(form);
  const staff = await assertCap(QUEUE_TYPES[type].cap as Cap);
  const decision = String(form.get("decision") ?? "");
  const rule = DECISIONS[type][decision];
  if (!rule) done(form, FALLBACK, "That action isn't available for this item.", "err");
  const reason = text(form, "reason", 1000);
  if (rule.needsReason && reason.length < 3) done(form, FALLBACK, "Add a short reason first. It is recorded with the decision.", "err");
  const message = text(form, "message", 4000);

  let before: unknown = null;
  let after: unknown = null;
  if (type === "claim") {
    const [c] = (await sql`select c.status, c.listing_wp_id, u."wpUserId" wp_user from listing_claims c left join "user" u on u.id = c.user_id where c.id = ${id}`) as { status: string; listing_wp_id: number | null; wp_user: number | null }[];
    if (!c) done(form, FALLBACK, "That claim no longer exists.", "err");
    before = { status: c.status };
    const status = { approve: "approved", changes: "needs_evidence", reject: "rejected", reopen: "pending" }[decision]!;
    await sql`update listing_claims set status = ${status}, decision_reason = ${reason}, decided_at = ${status === "approved" || status === "rejected" ? new Date().toISOString() : null} where id = ${id}`;
    if (status === "approved" && c.listing_wp_id) {
      // Verification is separate from paid tier: this sets the owner and verification date only.
      const [l] = (await sql`select owner_wp_user, verified_at from listings where wp_id = ${c.listing_wp_id}`) as { owner_wp_user: number | null; verified_at: string }[];
      await sql`update listings set owner_wp_user = coalesce(${c.wp_user}, owner_wp_user), verified_at = to_char(now(), 'YYYY-MM-DD') where wp_id = ${c.listing_wp_id}`;
      await audit(staff, { action: "listing.verify", type: "listing", id: c.listing_wp_id, reason: `Claim ${id} approved`, before: l, after: { owner_wp_user: c.wp_user, verified: true } });
    }
    after = { status };
  } else if (type === "listing") {
    const status = decision === "approve" ? "publish" : "trash";
    const r = (await sql`update listings set status = ${status}, modified_at = now() where wp_id = ${id} and status = 'draft' returning wp_id`) as unknown[];
    if (!r.length) done(form, FALLBACK, "This listing was already handled by someone else.", "err");
    before = { status: "draft" };
    after = { status };
  } else if (type === "review") {
    const status = { approve: "approved", reject: "rejected", reopen: "pending" }[decision]!;
    const [r] = (await sql`select status from listing_reviews where id = ${id}`) as { status: string }[];
    before = r;
    await sql`update listing_reviews set status = ${status} where id = ${id}`;
    after = { status };
    revalidatePath("/manage/reviews/");
  } else if (type === "story") {
    const status = { approve: "approved", changes: "changes_requested", reject: "declined", spam: "spam", reopen: "pending" }[decision]!;
    const [s] = (await sql`select status from content_submissions where id = ${id}`) as { status: string }[];
    before = s;
    await sql`update content_submissions set status = ${status} where id = ${id}`;
    after = { status };
  } else if (type === "forum") {
    const status = decision === "approve" ? "publish" : "hidden";
    const [p] = (await sql`select status, topic_id, is_first from forum_posts where id = ${id}`) as { status: string; topic_id: number; is_first: boolean }[];
    if (!p) done(form, FALLBACK, "That post no longer exists.", "err");
    before = { status: p.status };
    await sql`update forum_posts set status = ${status} where id = ${id}`;
    if (p.is_first) await sql`update forum_topics set status = ${status === "publish" ? "publish" : "hidden"} where id = ${p.topic_id}`;
    if (status === "publish") await sql`update forum_topics set last_post_at = greatest(coalesce(last_post_at, now()), (select created_at from forum_posts where id = ${id})) where id = ${p.topic_id}`;
    after = { status };
    revalidatePath("/community/");
  } else if (type === "flag") {
    const status = { approve: "upheld", reject: "dismissed", reopen: "open" }[decision]!;
    const [f] = (await sql`select status from moderation_flags where id = ${id}`) as { status: string }[];
    before = f;
    await sql`update moderation_flags set status = ${status}, reviewed_by = ${staff.id}, reviewed_at = now() where id = ${id}`;
    after = { status };
  }

  await audit(staff, { action: `queue.${decision}`, type, id, reason, before, after });
  if (message) {
    // The new app has no email provider yet, so the message is recorded on the case, not sent. Say so plainly.
    await addNote(staff, type, id, `Message for submitter (not sent: email isn't connected on the new site yet):\n${message}`);
  }
  if (decision !== "reopen") await sql`update admin_work set waiting_on_submitter = ${decision === "changes"}, version = version + 1, updated_at = now() where object_type = ${type} and object_id = ${id}`;
  revalidatePath(FALLBACK);
  done(form, FALLBACK, `${rule.label}.${message ? " Your message was saved on the case; email sending isn't connected yet." : ""}`);
}

export async function assign(form: FormData) {
  const { type, id } = target(form);
  const staff = await assertCap("queue.review");
  await assertCap(QUEUE_TYPES[type].cap as Cap);
  const to = String(form.get("assignee") ?? "");
  const version = Number(form.get("version") ?? 0);
  let assignee: string | null = null;
  if (to === "me") assignee = staff.id;
  else if (to) {
    if (!staff.caps.has("queue.assign")) done(form, FALLBACK, "Only people who can assign work can assign it to others.", "err");
    if (!(await staffUsers()).some((u) => u.id === to)) done(form, FALLBACK, "Choose a staff member.", "err");
    assignee = to;
  } else if (!staff.caps.has("queue.assign")) done(form, FALLBACK, "Only people who can assign work can unassign it.", "err");
  const priority = String(form.get("priority") ?? "");
  const ok = await updateWork(type, id, version, { assignee_id: assignee, ...(["low", "normal", "high", "urgent"].includes(priority) ? { priority } : {}) });
  if (!ok) done(form, FALLBACK, "Someone else changed this item while you had it open. Reload to see their change.", "err");
  await audit(staff, { action: "queue.assign", type, id, after: { assignee, priority: priority || undefined } });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, assignee === staff.id ? "Assigned to you." : assignee ? "Assigned." : "Unassigned.");
}

export async function setFlags(form: FormData) {
  const { type, id } = target(form);
  const staff = await assertCap(QUEUE_TYPES[type].cap as Cap);
  const version = Number(form.get("version") ?? 0);
  const flag = String(form.get("flag") ?? "");
  const reason = text(form, "reason", 500);
  const set = flag === "escalate" ? { escalated: true } : flag === "deescalate" ? { escalated: false } : flag === "waiting" ? { waiting_on_submitter: true } : flag === "resume" ? { waiting_on_submitter: false } : null;
  if (!set) done(form, FALLBACK, "Unknown action.", "err");
  if (flag === "escalate" && reason.length < 3) done(form, FALLBACK, "Say why you're escalating.", "err");
  const ok = await updateWork(type, id, version, set);
  if (!ok) done(form, FALLBACK, "Someone else changed this item while you had it open. Reload to see their change.", "err");
  await audit(staff, { action: `queue.${flag}`, type, id, reason });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, flag === "escalate" ? "Escalated." : flag === "waiting" ? "Marked as waiting on the submitter." : "Updated.");
}

export async function note(form: FormData) {
  const { type, id } = target(form);
  const staff = await assertCap(QUEUE_TYPES[type].cap as Cap);
  const body = text(form, "note", 5000);
  if (!body) done(form, FALLBACK, "Write a note first.", "err");
  await addNote(staff, type, id, body);
  revalidatePath(FALLBACK);
  done(form, FALLBACK, "Internal note added. It stays private to staff.");
}
