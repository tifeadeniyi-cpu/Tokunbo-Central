"use server";
import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { sql } from "@/lib/db";
import { assertCap } from "@/lib/admin/permissions";
import { audit, addNote } from "@/lib/admin/audit";
import { done, text } from "@/lib/admin/work";
import { BASE, reconcile } from "@/lib/admin/finance";

const ID = /^\d{1,12}$/;

/** Fulfillment is its own state: a paid order is only fulfilled when someone records the delivery. */
export async function setFulfillment(form: FormData) {
  const staff = await assertCap("finance.transactions");
  const id = String(form.get("payment") ?? "");
  const state = String(form.get("state") ?? "");
  const evidence = text(form, "evidence", 1000);
  if (!ID.test(id) || !["unfulfilled", "in_progress", "fulfilled"].includes(state)) done(form, BASE, "Unknown payment.", "err");
  if (state === "fulfilled" && evidence.length < 3) done(form, BASE, "Record what was delivered (a link or short description).", "err");
  const [p] = (await sql`select fulfillment from payments where id = ${id}`) as { fulfillment: string }[];
  if (!p) done(form, BASE, "Payment not found.", "err");
  await sql`update payments set fulfillment = ${state} where id = ${id}`;
  await audit(staff, { action: `payment.${state}`, type: "payment", id, reason: evidence, before: p, after: { fulfillment: state } });
  revalidatePath(BASE);
  done(form, BASE, "Fulfillment updated.");
}

/**
 * Creates a refund request. The database function locks the payment, so two people requesting at once can't go over
 * the refundable amount, and a resubmitted form (same idempotency key) returns the first request instead of a second.
 * Requesting doesn't move money and doesn't change the payment amount.
 */
export async function requestRefund(form: FormData) {
  const staff = await assertCap("finance.transactions");
  const id = String(form.get("payment") ?? "");
  const amount = Math.round(Number(form.get("amount") ?? 0) * 100);
  const reason = text(form, "reason", 1000);
  const idem = /^[0-9a-f-]{36}$/.test(String(form.get("idem") ?? "")) ? String(form.get("idem")) : randomUUID();
  if (!ID.test(id)) done(form, BASE, "Unknown payment.", "err");
  if (reason.length < 5) done(form, BASE, "Give the refund reason.", "err");
  const [r] = (await sql`select refund_id, outcome, remaining from finance_request_refund(${id}, ${amount}, ${reason}, ${staff.id}, ${idem})`) as { refund_id: number | null; outcome: string; remaining: number | null }[];
  const o = r!.outcome;
  if (o === "duplicate") done(form, BASE, "That request was already sent.");
  if (o === "open_exists") done(form, BASE, `Refund request #${r!.refund_id} is already open for this payment. Decide it before requesting another.`, "err");
  if (o === "not_paid") done(form, BASE, "This payment isn't confirmed, so there's nothing to refund.", "err");
  if (o === "exceeds") done(form, BASE, `The amount must be more than zero and no more than what's left to refund (${(Number(r!.remaining ?? 0) / 100).toFixed(2)}).`, "err");
  if (o !== "created") done(form, BASE, "Payment not found.", "err");
  await audit(staff, { action: "refund.request", type: "payment", id, reason, after: { refund_request: r!.refund_id, amount_minor: amount } });
  revalidatePath(BASE);
  done(form, BASE, "Refund requested. Someone with refund approval permission reviews it.");
}

/**
 * Approve or decline a refund request, with a reason. Above the configured limit the approver must be a different
 * person from the requester. Approval doesn't move money: the new app has no Stripe key, so the refund is made in
 * Stripe and its result recorded separately (recordRefundResult).
 */
export async function decideRefund(form: FormData) {
  const staff = await assertCap("finance.refund");
  const id = String(form.get("refund") ?? "");
  const decision = String(form.get("decision") ?? "");
  const why = text(form, "why", 1000);
  if (!ID.test(id) || !["approved", "rejected"].includes(decision)) done(form, BASE, "Unknown request.", "err");
  if (why.length < 3) done(form, BASE, decision === "approved" ? "Add a short approval note." : "Give the reason for declining (it's kept on the record).", "err");
  const [r] = (await sql`select payment_id, amount_minor, requested_by, status from refund_requests where id = ${id}`) as { payment_id: number; amount_minor: number; requested_by: string; status: string }[];
  if (!r || r.status !== "requested") done(form, BASE, "This request was already decided.", "err");
  const [lim] = (await sql`select (value #>> '{}')::bigint v from admin_settings where key = 'refund_second_approver_over_minor'`) as { v: number }[];
  if (decision === "approved" && Number(r.amount_minor) > Number(lim?.v ?? 0) && r.requested_by === staff.id) done(form, BASE, "Refunds over the limit need a second person to approve them.", "err");
  const n = (await sql`update refund_requests set status = ${decision}, decided_by = ${staff.id}, decided_at = now(), decision_reason = ${why}
    where id = ${id} and status = 'requested' returning id`) as unknown[];
  if (!n.length) done(form, BASE, "Someone else decided this request first.", "err");
  await sql`update payments set refund_state = case when ${decision} = 'approved' then 'approved'
      when exists (select 1 from refund_requests x where x.payment_id = ${r.payment_id} and x.status = 'refunded') then 'refunded' else 'none' end
    where id = ${r.payment_id}`;
  await audit(staff, { action: `refund.${decision}`, type: "payment", id: r.payment_id, reason: why, after: { refund_request: Number(id) } });
  revalidatePath(BASE);
  done(form, BASE, decision === "approved" ? "Approved. Make the refund in Stripe, then record the processor's result here." : "Refund request declined.");
}

/**
 * Records what the processor did with an approved refund. Success needs the processor's refund id, so a refund is
 * never marked made without processor confirmation. A failure keeps the processor's message, and a new request can
 * then be made. Needs finance.refund_execute, which is separate from approval.
 */
export async function recordRefundResult(form: FormData) {
  const staff = await assertCap("finance.refund_execute");
  const id = String(form.get("refund") ?? "");
  const result = String(form.get("result") ?? "");
  const ref = text(form, "ref", 120);
  const failure = text(form, "failure", 500);
  if (!ID.test(id) || !["refunded", "failed"].includes(result)) done(form, BASE, "Unknown request.", "err");
  if (result === "refunded" && !/^(re|pyr)_[A-Za-z0-9]{8,}$/.test(ref) && !/^[A-Za-z0-9_-]{10,}$/.test(ref)) done(form, BASE, "Enter the processor's refund id (Stripe ids start with re_).", "err");
  if (result === "failed" && failure.length < 3) done(form, BASE, "Copy the processor's failure message.", "err");
  const r = (await sql`update refund_requests set status = ${result}, provider_ref = ${result === "refunded" ? ref : ref || ""}, failure = ${result === "failed" ? failure : ""}, processed_at = now()
    where id = ${id} and status = 'approved' returning payment_id`) as { payment_id: number }[];
  if (!r.length) done(form, BASE, "Only approved refunds that haven't been recorded can take a processor result.", "err");
  const pid = r[0]!.payment_id;
  await sql`update payments set refund_state = case when ${result} = 'refunded' then 'refunded'
      when exists (select 1 from refund_requests x where x.payment_id = ${pid} and x.status = 'refunded') then 'refunded' else 'failed' end where id = ${pid}`;
  await audit(staff, { action: `refund.${result}`, type: "payment", id: pid, reason: failure || undefined, after: { refund_request: Number(id), provider_ref: ref || null } });
  await addNote(staff, "payment", String(pid), result === "refunded" ? `Refund #${id} confirmed by the processor (${ref}).` : `Refund #${id} failed at the processor: ${failure}`);
  revalidatePath(BASE);
  done(form, BASE, result === "refunded" ? "Refund recorded as made." : "Failure recorded. A new request can be made once the cause is fixed.");
}

export async function runReconciliation(form: FormData) {
  const staff = await assertCap("finance.reconcile");
  const run = await reconcile(staff);
  await audit(staff, { action: "finance.reconcile", type: "finance_recon_run", id: String(run.id), after: { exceptions: run.found } });
  revalidatePath(BASE);
  done(form, BASE, `Reconciliation run #${run.id} finished: ${run.found} exception${run.found === 1 ? "" : "s"} detected.`);
}

/**
 * Updates one exception's workflow (owner, explanation, status) with a version check. Resolving needs a resolution
 * note. Nothing here changes a payment amount or writes anything off.
 */
export async function updateException(form: FormData) {
  const staff = await assertCap("finance.reconcile");
  const key = String(form.get("key") ?? "").slice(0, 200);
  const version = Number(form.get("version") ?? 0);
  const op = String(form.get("op") ?? "");
  const note = text(form, "note", 2000);
  if (!["assign", "unassign", "investigate", "explain", "resolve", "reopen"].includes(op)) done(form, BASE, "Unknown action.", "err");
  const [e] = (await sql`select status, owner_id, explanation, resolution, version from finance_exceptions where key = ${key}`) as { status: string; owner_id: string | null; explanation: string; resolution: string; version: number }[];
  if (!e) done(form, BASE, "Exception not found.", "err");
  if (e.version !== version) done(form, BASE, "Someone else changed this exception. Review the latest version and try again.", "err");
  if ((op === "explain" || op === "resolve" || op === "reopen") && note.length < 5) done(form, BASE, op === "resolve" ? "Describe how it was resolved." : op === "reopen" ? "Say why it's reopened." : "Write the explanation.", "err");
  if (op === "resolve" && e.status === "resolved") done(form, BASE, "Already resolved.", "err");
  if (op === "reopen" && !["resolved", "cleared"].includes(e.status)) done(form, BASE, "Only resolved exceptions can be reopened.", "err");
  const after =
    op === "assign" ? { owner_id: staff.id } : op === "unassign" ? { owner_id: null } : op === "investigate" ? { status: "investigating" }
    : op === "explain" ? { explanation: note } : op === "resolve" ? { status: "resolved", resolution: note } : { status: "open" };
  const n = (await sql`update finance_exceptions set
      owner_id = case when ${op} = 'assign' then ${staff.id} when ${op} = 'unassign' then null else owner_id end,
      status = case when ${op} = 'investigate' then 'investigating' when ${op} = 'resolve' then 'resolved' when ${op} = 'reopen' then 'open' else status end,
      explanation = case when ${op} = 'explain' then ${note} else explanation end,
      resolution = case when ${op} = 'resolve' then ${note} when ${op} = 'reopen' then '' else resolution end,
      resolved_by = case when ${op} = 'resolve' then ${staff.id} when ${op} = 'reopen' then null else resolved_by end,
      resolved_at = case when ${op} = 'resolve' then now() when ${op} = 'reopen' then null else resolved_at end,
      version = version + 1
    where key = ${key} and version = ${version} returning key`) as unknown[];
  if (!n.length) done(form, BASE, "Someone else changed this exception. Review the latest version and try again.", "err");
  await audit(staff, { action: `finance.exception.${op}`, type: "finance_exception", id: key, reason: note || undefined, before: e, after });
  revalidatePath(BASE);
  done(form, BASE, { assign: "Assigned to you.", unassign: "Unassigned.", investigate: "Marked as investigating.", explain: "Explanation saved.", resolve: "Resolved.", reopen: "Reopened." }[op]!);
}
