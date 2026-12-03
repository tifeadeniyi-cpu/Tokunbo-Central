"use server";
import { revalidatePath } from "next/cache";
import { applySafetyDecision } from "@/lib/admin/jobs";
import { applyEventDecision } from "@/lib/admin/events";
import { applyClaimDecision, applyReleaseDecision } from "@/lib/admin/artists";
import { applyGigDecision, applyCaseDecision } from "@/lib/admin/gigs";
import { applyRecognitionDecision, applyNominationDecision } from "@/lib/admin/tokens";
import { sql } from "@/lib/db";
import { assertCap, staffUsers, type Cap } from "@/lib/admin/permissions";
import { audit, addNote } from "@/lib/admin/audit";
import { QUEUE_TYPES, isQueueType, type QueueType } from "@/lib/admin/queue";
import { checksFor, missingRequired } from "@/lib/admin/checks";
import { queueMessage, outboxSummary } from "@/lib/admin/outbox";
import { approveClaimAtomic, freshness } from "@/lib/admin/directory";
import { done, text, updateWork, ID } from "@/lib/admin/work";

const FALLBACK = "/manage/inbox/";

function target(form: FormData) {
  const type = String(form.get("type") ?? "");
  const id = String(form.get("id") ?? "");
  if (!isQueueType(type) || !ID.test(id)) throw new Error("Bad record");
  return { type, id };
}

/** The decisions each queue type allows. Rejection and change requests always need a reason. */
const DECISIONS: Record<QueueType, Record<string, { label: string; needsReason: boolean }>> = {
  claim: { approve: { label: "Claim approved", needsReason: false }, changes: { label: "Evidence requested", needsReason: true }, reject: { label: "Claim rejected", needsReason: true }, reopen: { label: "Reopened", needsReason: true } },
  listing: { approve: { label: "Listing published", needsReason: false }, reject: { label: "Listing rejected", needsReason: true } },
  review: { approve: { label: "Review approved", needsReason: false }, reject: { label: "Review rejected", needsReason: true }, reopen: { label: "Back to pending", needsReason: false } },
  story: { approve: { label: "Approved for editorial", needsReason: false }, changes: { label: "Clarification requested", needsReason: true }, reject: { label: "Declined", needsReason: true }, spam: { label: "Marked as spam", needsReason: false }, reopen: { label: "Reopened", needsReason: true } },
  forum: { approve: { label: "Post published", needsReason: false }, reject: { label: "Post hidden", needsReason: true } },
  flag: { approve: { label: "Flag upheld (content stays hidden)", needsReason: false }, reject: { label: "Flag dismissed", needsReason: true }, reopen: { label: "Reopened", needsReason: false } },
  advert: { approve: { label: "Creative approved", needsReason: false }, changes: { label: "Changes requested", needsReason: true }, reject: { label: "Order rejected", needsReason: true }, reopen: { label: "Reopened", needsReason: true } },
  dirsub: { approve: { label: "Submission approved", needsReason: false }, changes: { label: "Changes requested", needsReason: true }, reject: { label: "Submission rejected", needsReason: true }, reopen: { label: "Reopened", needsReason: true } },
  job: { approve: { label: "Safety checks passed", needsReason: false }, changes: { label: "Changes requested", needsReason: true }, reject: { label: "Job rejected", needsReason: true }, reopen: { label: "Reopened", needsReason: true } },
  artist_claim: { approve: { label: "Claim approved; representative set", needsReason: false }, changes: { label: "Evidence requested", needsReason: true }, reject: { label: "Claim rejected", needsReason: true }, reopen: { label: "Reopened", needsReason: true } },
  release: { approve: { label: "Release approved (not yet published)", needsReason: false }, changes: { label: "Changes requested", needsReason: true }, reject: { label: "Release rejected", needsReason: true }, reopen: { label: "Reopened", needsReason: true } },
  gig: { approve: { label: "Gig approved and published", needsReason: false }, changes: { label: "Changes requested", needsReason: true }, reject: { label: "Gig rejected", needsReason: true }, reopen: { label: "Back in review", needsReason: true } },
  gig_case: { approve: { label: "Case upheld (no money moved)", needsReason: true }, changes: { label: "Information requested", needsReason: true }, reject: { label: "Case not upheld", needsReason: true }, reopen: { label: "Reopened", needsReason: true } },
  recognition: { approve: { label: "Recognition approved (not yet published)", needsReason: false }, changes: { label: "Changes requested", needsReason: true }, reject: { label: "Recognition rejected", needsReason: true }, reopen: { label: "Reopened", needsReason: true } },
  nomination: { approve: { label: "Nomination accepted", needsReason: false }, changes: { label: "Changes requested", needsReason: true }, reject: { label: "Nomination declined", needsReason: true }, reopen: { label: "Back under review", needsReason: true } },
  event: { approve: { label: "Event approved and published", needsReason: false }, changes: { label: "Changes requested", needsReason: true }, reject: { label: "Event rejected", needsReason: true }, reopen: { label: "Reopened", needsReason: true } },
};

/** Who a "message to submitter" goes to, from the record itself. */
async function submitterOf(type: QueueType, id: string): Promise<{ userId: string | null; email: string; name: string } | null> {
  const q: Record<QueueType, Promise<unknown>> = {
    claim: sql`select u.id user_id, u.email, u.name from listing_claims c join "user" u on u.id = c.user_id where c.id = ${id}`,
    story: sql`select null user_id, email, name from content_submissions where id = ${id} and email <> ''`,
    forum: sql`select u.id user_id, u.email, u.name from forum_posts p join "user" u on u.id = p.user_id where p.id = ${id}`,
    review: sql`select u.id user_id, u.email, u.name from listing_reviews r join "user" u on u.id = r.user_id where r.id = ${id}`,
    flag: sql`select u.id user_id, u.email, u.name from moderation_flags f join "user" u on u.id = f.user_id where f.id = ${id}`,
    advert: sql`select null user_id, email, name from service_orders where id = ${id} and email <> ''`,
    dirsub: sql`select null user_id, email, name from service_orders where id = ${id} and email <> ''`,
    listing: Promise.resolve([]),
    job: sql`select u.id user_id, u.email, u.name from job_safety_reviews s join jobs j on j.id = s.job_id join "user" u on u.id = j.employer_user_id where s.id = ${id}`,
    artist_claim: sql`select u.id user_id, u.email, u.name from artist_claims c join "user" u on u.id = c.claimant_id where c.id = ${id}`,
    release: Promise.resolve([]),
    recognition: sql`select u.id user_id, u.email, u.name from recognitions r join "user" u on u.id = r.from_user_id where r.id = ${id}`,
    nomination: sql`select u.id user_id, u.email, u.name from spotlight_nominations n join "user" u on u.id = n.nominator_id where n.id = ${id}`,
    gig: sql`select u.id user_id, u.email, u.name from gigs g join gig_providers p on p.id = g.provider_id join "user" u on u.id = p.user_id where g.id = ${id}`,
    gig_case: sql`select u.id user_id, coalesce(u.email, '') email, coalesce(u.name, '') name from gig_cases c join gig_bookings b on b.id = c.booking_id join "user" u on u.id = b.buyer_user_id where c.id = ${id}`,
    event: sql`select u.id user_id, u.email, u.name from event_admin a join event_organizers o on o.id = a.organizer_id join "user" u on u.id = o.user_id where a.event_wp_id = ${id}`,
  };
  const rows = (await q[type]) as { user_id: string | null; email: string; name: string }[];
  return rows[0] ? { userId: rows[0].user_id, email: rows[0].email, name: rows[0].name } : null;
}

export async function decide(form: FormData) {
  const { type, id } = target(form);
  const staff = await assertCap(QUEUE_TYPES[type].cap as Cap);
  const decision = String(form.get("decision") ?? "");
  const rule = DECISIONS[type][decision];
  if (!rule) done(form, FALLBACK, "That action isn't available for this item.", "err");
  const reason = text(form, "reason", 1000);
  if (rule.needsReason && reason.length < 3) done(form, FALLBACK, "Add a short reason first. It is recorded with the decision.", "err");
  const message = text(form, "message", 4000);
  const internal = text(form, "internal", 5000);
  if (decision === "changes" && !message) done(form, FALLBACK, "Write the message to the submitter explaining what to change.", "err");

  if (decision === "approve") {
    const missing = missingRequired(await checksFor(type, id));
    if (missing.length) done(form, FALLBACK, `Complete the required checks first: ${missing.map((m) => m.label).join("; ")}.`, "err");
  }

  let before: unknown = null;
  let after: unknown = null;
  if (type === "claim") {
    const [c] = (await sql`select c.status, c.listing_wp_id, u."wpUserId" wp_user from listing_claims c left join "user" u on u.id = c.user_id where c.id = ${id}`) as { status: string; listing_wp_id: number | null; wp_user: number | null }[];
    if (!c) done(form, FALLBACK, "That claim no longer exists.", "err");
    before = { status: c.status };
    const status = { approve: "approved", changes: "needs_evidence", reject: "rejected", reopen: "pending" }[decision]!;
    if (status === "approved" && c.listing_wp_id) {
      // Ownership is rechecked inside one statement at approval time; a different existing owner is never replaced.
      const [l] = (await sql`select owner_wp_user, verified_at from listings where wp_id = ${c.listing_wp_id}`) as { owner_wp_user: number | null; verified_at: string }[];
      const res = await approveClaimAtomic(id, reason, (await freshness()).reverify_months, staff.id);
      if (!res.ok) done(form, FALLBACK, res.why, "err");
      await audit(staff, { action: "listing.owner_set", type: "listing", id: c.listing_wp_id, reason: `Claim ${id} approved`, before: l, after: { owner_wp_user: res.owner, verification: "ownership verified" } });
    } else {
      await sql`update listing_claims set status = ${status}, decision_reason = ${reason}, decided_at = ${status === "rejected" ? new Date().toISOString() : null} where id = ${id}`;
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
  } else if (type === "job") {
    // Same rule as Jobs & Careers: approval passes the hold (and publishes a paid job waiting on review); payment never skips it.
    const r = await applySafetyDecision(staff, id, decision, reason, false);
    if (!r.ok) done(form, FALLBACK, r.why, "err");
    before = r.before;
    after = r.after;
    revalidatePath("/manage/jobs/");
  } else if (type === "artist_claim") {
    // Same rule as Artists: never approves over a different verified representative (that needs the transfer workflow there).
    const r = await applyClaimDecision(staff, id, decision, reason);
    if (!r.ok) done(form, FALLBACK, r.why, "err");
    before = r.before;
    after = r.after;
    await audit(staff, { action: `artist.claim_${decision}`, type: "artist", id: String(r.artist), reason, before: r.before, after: { claim: id, ...(r.after as object) } });
    revalidatePath("/manage/artists/");
  } else if (type === "release") {
    const r = await applyReleaseDecision(staff, id, decision, reason);
    if (!r.ok) done(form, FALLBACK, r.why, "err");
    before = r.before;
    after = r.after;
    revalidatePath("/manage/artists/");
  } else if (type === "recognition" || type === "nomination") {
    // Same rules as Recognition & Tokens: required checks first; approval never publishes; refunds go through the ledger there.
    const r = type === "recognition" ? await applyRecognitionDecision(staff, id, decision, reason) : await applyNominationDecision(staff, id, decision, reason);
    if (!r.ok) done(form, FALLBACK, r.why, "err");
    before = r.before;
    after = r.after;
    revalidatePath("/manage/tokens/");
  } else if (type === "gig") {
    // Same rule as Gigs & Bookings: needs an unrestricted provider and a free slot or a paid/waived listing fee.
    const r = await applyGigDecision(staff, id, decision, reason);
    if (!r.ok) done(form, FALLBACK, r.why, "err");
    before = r.before;
    after = r.after;
    revalidatePath("/manage/gigs/");
  } else if (type === "gig_case") {
    // Records the decision only. Any refund goes through the refund workflow on the booking (Finance approves).
    const r = await applyCaseDecision(staff, id, decision, reason);
    if (!r.ok) done(form, FALLBACK, r.why, "err");
    before = r.before;
    after = r.after;
    revalidatePath("/manage/gigs/");
  } else if (type === "event") {
    const r = await applyEventDecision(staff, id, decision, reason);
    if (!r.ok) done(form, FALLBACK, r.why, "err");
    before = r.before;
    after = r.after;
    revalidatePath("/manage/events/");
    revalidatePath("/events/");
  } else if (type === "advert" || type === "dirsub") {
    // Review status only. Payment and fulfillment are separate fields and are not changed here.
    const status = { approve: "approved", changes: "changes_requested", reject: "rejected", reopen: "pending" }[decision]!;
    const [o] = (await sql`select review_status, payment_state, fulfillment from service_orders where id = ${id}`) as { review_status: string; payment_state: string; fulfillment: string }[];
    if (!o) done(form, FALLBACK, "That order no longer exists.", "err");
    before = o;
    await sql`update service_orders set review_status = ${status}, decision_reason = ${reason}, decided_at = ${["approved", "rejected"].includes(status) ? new Date().toISOString() : null} where id = ${id}`;
    after = { review_status: status, payment_state: o.payment_state, fulfillment: o.fulfillment };
  }

  await audit(staff, { action: `queue.${decision}`, type, id, reason, before, after });
  if (internal) await addNote(staff, type, id, internal);
  let sent = "";
  if (message) {
    const to = await submitterOf(type, id);
    if (!to?.email) {
      await addNote(staff, type, id, `Message for the submitter could not be addressed (no email on the record):\n${message}`);
      sent = " No email address is on this record, so the message was saved as a note.";
    } else {
      const r = await queueMessage(staff, { toUserId: to.userId, toAddress: to.email, subject: `Your ${QUEUE_TYPES[type].label.toLowerCase()} on Tokunbo Central`, body: message, objectType: type, objectId: id });
      sent = ` ${outboxSummary(r)}`;
    }
  }
  if (decision !== "reopen") await sql`update admin_work set waiting_on_submitter = ${decision === "changes"}, version = version + 1, updated_at = now() where object_type = ${type} and object_id = ${id}`;
  revalidatePath(FALLBACK);
  const refund = decision === "reject" && (type === "advert" || type === "dirsub") && ((await sql`select 1 from service_orders where id = ${id} and payment_state = 'paid'`) as unknown[]).length
    ? " This order was paid: open a refund request in Finance under the refund policy." : "";
  done(form, FALLBACK, `${rule.label}.${sent}${refund}`);
}

/** Tick or untick a manual checklist item. Automatic checks can't be ticked. */
export async function toggleCheck(form: FormData) {
  const { type, id } = target(form);
  const staff = await assertCap(QUEUE_TYPES[type].cap as Cap);
  const key = String(form.get("check") ?? "");
  const checks = await checksFor(type, id);
  const c = checks.find((x) => x.key === key && x.manual);
  if (!c) done(form, FALLBACK, "Unknown check.", "err");
  if (c.ok) await sql`delete from admin_checks where object_type = ${type} and object_id = ${id} and check_key = ${key}`;
  else await sql`insert into admin_checks (object_type, object_id, check_key, checked_by) values (${type}, ${id}, ${key}, ${staff.id}) on conflict do nothing`;
  await audit(staff, { action: c.ok ? "check.clear" : "check.confirm", type, id, after: { check: key } });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, c.ok ? "Check cleared." : "Check confirmed.");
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
