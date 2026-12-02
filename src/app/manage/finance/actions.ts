"use server";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { assertCap } from "@/lib/admin/permissions";
import { audit, addNote } from "@/lib/admin/audit";
import { done, text } from "@/lib/admin/work";

const FALLBACK = "/manage/finance/";

/** Fulfillment is its own state: a paid order is only fulfilled when someone records the delivery. */
export async function setFulfillment(form: FormData) {
  const staff = await assertCap("finance.view");
  const id = String(form.get("payment") ?? "");
  const state = String(form.get("state") ?? "");
  const evidence = text(form, "evidence", 1000);
  if (!/^\d{1,12}$/.test(id) || !["unfulfilled", "in_progress", "fulfilled"].includes(state)) done(form, FALLBACK, "Unknown payment.", "err");
  if (state === "fulfilled" && evidence.length < 3) done(form, FALLBACK, "Record what was delivered (a link or short description).", "err");
  const [p] = (await sql`select fulfillment from payments where id = ${id}`) as { fulfillment: string }[];
  if (!p) done(form, FALLBACK, "Payment not found.", "err");
  await sql`update payments set fulfillment = ${state} where id = ${id}`;
  await audit(staff, { action: `payment.${state}`, type: "payment", id, reason: evidence, before: p, after: { fulfillment: state } });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, "Fulfillment updated.");
}

export async function requestRefund(form: FormData) {
  const staff = await assertCap("finance.view");
  const id = String(form.get("payment") ?? "");
  const amount = Math.round(Number(form.get("amount") ?? 0) * 100);
  const reason = text(form, "reason", 1000);
  if (!/^\d{1,12}$/.test(id)) done(form, FALLBACK, "Unknown payment.", "err");
  if (reason.length < 5) done(form, FALLBACK, "Give the refund reason.", "err");
  const [p] = (await sql`select amount_minor, currency, coalesce((select sum(amount_minor) from refund_requests r where r.payment_id = payments.id and r.status in ('requested','approved','refunded')), 0)::bigint used
    from payments where id = ${id}`) as { amount_minor: number; currency: string; used: number }[];
  if (!p) done(form, FALLBACK, "Payment not found.", "err");
  if (!(amount > 0) || amount > Number(p.amount_minor) - Number(p.used)) done(form, FALLBACK, "The amount must be more than zero and no more than what's left to refund.", "err");
  const [r] = (await sql`insert into refund_requests (payment_id, amount_minor, currency, reason, requested_by) values (${id}, ${amount}, ${p.currency}, ${reason}, ${staff.id}) returning id`) as { id: number }[];
  await sql`update payments set refund_state = 'requested' where id = ${id} and refund_state = 'none'`;
  await audit(staff, { action: "refund.request", type: "payment", id, reason, after: { refund_request: r!.id, amount_minor: amount } });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, "Refund requested. Someone with refund permission approves it.");
}

/**
 * Approve or reject a refund request. Above the configured limit the approver must be a different person.
 * The new app has no Stripe key yet, so approval doesn't move money: the refund is made in Stripe and its
 * reference recorded with recordRefund.
 */
export async function decideRefund(form: FormData) {
  const staff = await assertCap("finance.refund");
  const id = String(form.get("refund") ?? "");
  const decision = String(form.get("decision") ?? "");
  if (!/^\d{1,12}$/.test(id) || !["approved", "rejected"].includes(decision)) done(form, FALLBACK, "Unknown request.", "err");
  const [r] = (await sql`select payment_id, amount_minor, requested_by, status from refund_requests where id = ${id}`) as { payment_id: number; amount_minor: number; requested_by: string; status: string }[];
  if (!r || r.status !== "requested") done(form, FALLBACK, "This request was already decided.", "err");
  const [lim] = (await sql`select (value #>> '{}')::bigint v from admin_settings where key = 'refund_second_approver_over_minor'`) as { v: number }[];
  if (decision === "approved" && Number(r.amount_minor) > Number(lim?.v ?? 0) && r.requested_by === staff.id) done(form, FALLBACK, "Refunds over the limit need a second person to approve them.", "err");
  await sql`update refund_requests set status = ${decision}, decided_by = ${staff.id}, decided_at = now() where id = ${id} and status = 'requested'`;
  await sql`update payments set refund_state = ${decision === "approved" ? "approved" : "none"} where id = ${r.payment_id}
    and not exists (select 1 from refund_requests x where x.payment_id = ${r.payment_id} and x.status = 'requested')`;
  await audit(staff, { action: `refund.${decision}`, type: "payment", id: r.payment_id, after: { refund_request: Number(id) } });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, decision === "approved" ? "Approved. Make the refund in Stripe, then record its reference here." : "Refund request rejected.");
}

export async function recordRefund(form: FormData) {
  const staff = await assertCap("finance.refund");
  const id = String(form.get("refund") ?? "");
  const ref = text(form, "ref", 120);
  if (!/^\d{1,12}$/.test(id) || !/^(re|pyr)_[A-Za-z0-9]{8,}$/.test(ref)) done(form, FALLBACK, "Enter the Stripe refund id (starts with re_).", "err");
  const r = (await sql`update refund_requests set status = 'refunded', provider_ref = ${ref} where id = ${id} and status = 'approved' returning payment_id`) as { payment_id: number }[];
  if (!r.length) done(form, FALLBACK, "Only approved requests can be marked refunded.", "err");
  await sql`update payments set refund_state = 'refunded' where id = ${r[0]!.payment_id}`;
  await audit(staff, { action: "refund.recorded", type: "payment", id: r[0]!.payment_id, after: { refund_request: Number(id), provider_ref: ref } });
  await addNote(staff, "payment", String(r[0]!.payment_id), `Refund recorded with Stripe reference ${ref}.`);
  revalidatePath(FALLBACK);
  done(form, FALLBACK, "Refund recorded.");
}
