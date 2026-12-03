import "server-only";
import { sql } from "@/lib/db";
import type { Staff } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";

/**
 * Gigs & Bookings helpers. Gig publication, booking status, payment, refund, transfer/payout and cases are separate
 * fields. Money is shown per currency; nothing here adds unlike currencies. Platform fees are Tokunbo's commission,
 * never gross booking value or the provider's funds.
 */
export const BASE = "/manage/gigs/";
export const GIG_PUB: Record<string, [string, string]> = { draft: ["Draft", "muted"], in_review: ["In review", "warn"], changes_requested: ["Changes requested", "warn"], published: ["Published", "ok"], paused: ["Paused", "muted"], archived: ["Archived", "muted"] };
export const BOOKING: Record<string, [string, string]> = {
  requested: ["Requested", "warn"], awaiting_provider: ["Awaiting provider", "warn"], confirmed: ["Confirmed", "ok"], in_progress: ["In progress", ""], completion_pending: ["Completion pending", "warn"],
  completed: ["Completed", "ok"], declined: ["Declined", "muted"], cancelled: ["Cancelled", "muted"], expired: ["Expired", "muted"],
};
export const PAYMENT: Record<string, [string, string]> = { not_required: ["No payment", "muted"], pending: ["Payment pending", "warn"], paid: ["Paid", "ok"], failed: ["Payment failed", "bad"], abandoned: ["Checkout abandoned", "muted"], refunded: ["Refunded", "muted"], partially_refunded: ["Partly refunded", "warn"] };
export const CASE: Record<string, [string, string]> = { open: ["Open", "warn"], info_requested: ["Information requested", "warn"], escalated: ["Escalated", "bad"], decided: ["Decided", "ok"], closed: ["Closed", "muted"] };
export const REFUND: Record<string, [string, string]> = { requested: ["Refund requested", "warn"], approved: ["Refund approved", "warn"], rejected: ["Refund rejected", "muted"], recorded: ["Refund made", "ok"], failed: ["Refund failed", "bad"] };
export const OUTCOME: Record<string, string> = { none: "Not proposed yet", full_refund: "Full refund", partial_refund: "Partial refund", no_refund: "No refund", reschedule: "Reschedule" };
export const MODE: Record<string, string> = { online: "Remote / online", in_person: "In person", both: "Online or in person" };
export const OPEN_BOOKING = ["requested", "awaiting_provider", "confirmed", "in_progress", "completion_pending"];
/** Allowed booking status moves. Payment, refund and payout states are never changed by these. */
export const NEXT: Record<string, string[]> = {
  requested: ["awaiting_provider", "confirmed", "declined", "cancelled", "expired"], awaiting_provider: ["confirmed", "declined", "cancelled", "expired"],
  confirmed: ["in_progress", "completion_pending", "cancelled"], in_progress: ["completion_pending", "cancelled"], completion_pending: ["completed", "in_progress"],
  completed: [], declined: [], cancelled: [], expired: [],
};
export const EVENT_FOR: Record<string, string> = { awaiting_provider: "Sent to the provider", confirmed: "Provider accepted", in_progress: "Work started", completion_pending: "Completion submitted", completed: "Completion confirmed", declined: "Provider declined", cancelled: "Cancelled", expired: "Expired" };

export type Fees = { currency: string; listing_fee_minor: number; booking_fee_rate: number; free_gigs: number; max_active: number; source: string };
export async function gigFees(): Promise<Fees> {
  const [r] = (await sql`select value from admin_settings where key = 'gig_fees'`) as { value: Partial<Fees> }[];
  return { currency: "usd", listing_fee_minor: 2500, booking_fee_rate: 0.1, free_gigs: 2, max_active: 5, source: "", ...(r?.value ?? {}) };
}

export type Gig = {
  id: number; wp_id: number | null; provider_id: number; provider_name: string | null; provider_user: string; title: string; slug: string; category: string; description: string; currency: string;
  price_from_minor: number; packages: { name: string; price_minor: number; deliverables?: string; duration_min?: number }[]; delivery_mode: string; service_area: string; duration_min: number | null;
  availability: string; requirements: string; cancellation_policy: string; policy_version: number; images: string[]; image_rights: string; publication: string; review_reason: string;
  entitlement: string; listing_fee_state: string; listing_payment_ref: string; source: string; version: number; created_at: string; updated_at: string; bookings: number;
};
export const GIG_COLS = sql`g.*, u.name provider_name, gp.user_id provider_user, (select count(*)::int from gig_bookings b where b.gig_id = g.id) bookings`;
export const GIG_FROM = sql`gigs g join gig_providers gp on gp.id = g.provider_id left join "user" u on u.id = gp.user_id`;

export type Booking = {
  id: number; wp_id: number | null; gig_id: number | null; gig_title: string | null; provider_id: number; provider_name: string | null; provider_user: string; buyer_user_id: string | null; buyer: string | null;
  buyer_name: string; buyer_email: string; service_snapshot: Record<string, unknown>; service_at: string | null; timezone: string; duration_min: number | null; remote: boolean; location: string;
  venue_private: string; requirements: string; status: string; payment_state: string; currency: string; subtotal_minor: number; discount_minor: number; tax_minor: number; buyer_fee_minor: number;
  total_minor: number; platform_fee_minor: number; processing_minor: number | null; refunded_minor: number; fee_snapshot: Record<string, unknown>; gateway: string; provider_ref: string | null;
  payment_intent: string; connected_account: string; transfer_state: string; payout_state: string; payout_ref: string; assignee_id: string | null; assignee: string | null; support_ref: string;
  version: number; created_at: string; updated_at: string; open_cases: number; refund_state: string | null; category: string | null;
};
export const BOOKING_COLS = sql`b.*, g.title gig_title, g.category, pu.name provider_name, gp.user_id provider_user, bu.name buyer, au.name assignee,
  (select count(*)::int from gig_cases c where c.booking_id = b.id and c.status in ('open','info_requested','escalated')) open_cases,
  (select r.status from gig_refunds r where r.booking_id = b.id order by r.created_at desc limit 1) refund_state`;
export const BOOKING_FROM = sql`gig_bookings b join gig_providers gp on gp.id = b.provider_id left join "user" pu on pu.id = gp.user_id left join gigs g on g.id = b.gig_id
  left join "user" bu on bu.id = b.buyer_user_id left join "user" au on au.id = b.assignee_id`;

export async function logGig(staff: Staff, type: "gig" | "gig_booking" | "gig_provider" | "gig_case", id: number | string, action: string, extra: { reason?: string; before?: unknown; after?: unknown } = {}) {
  await audit(staff, { action, type, id: String(id), ...extra });
}

export async function bookingEvent(staff: Staff | null, id: number, kind: string, note = "") {
  await sql`insert into gig_booking_events (booking_id, kind, note, created_by) values (${id}, ${kind}, ${note}, ${staff?.id ?? null})`;
}

/**
 * Gig listing review, shared with the Approval Inbox. Approval publishes only when the listing is entitled: a free
 * allowance or a paid (or waived) listing fee. A rejected paid listing marks its fee refund as due for Finance.
 */
export async function applyGigDecision(staff: Staff, id: string, decision: string, reason: string): Promise<{ ok: true; before: unknown; after: unknown } | { ok: false; why: string }> {
  const [g] = (await sql`select publication, entitlement, listing_fee_state, provider_id from gigs where id = ${id}`) as { publication: string; entitlement: string; listing_fee_state: string; provider_id: number }[];
  if (!g) return { ok: false, why: "That gig no longer exists." };
  const [p] = (await sql`select selling_restricted from gig_providers where id = ${g.provider_id}`) as { selling_restricted: boolean }[];
  const before = { publication: g.publication, listing_fee: g.listing_fee_state };
  if (decision === "approve") {
    if (p?.selling_restricted) return { ok: false, why: "This provider's selling is restricted. Restore selling before publishing their gigs." };
    const entitled = g.entitlement === "free_allowance" || ["paid", "waived"].includes(g.listing_fee_state);
    if (!entitled) return { ok: false, why: "The listing fee isn't paid and no free allowance applies. Approve after payment, or waive the fee from Finance." };
    const [won] = (await sql`update gigs set publication = 'published', review_reason = ${reason}, version = version + 1, updated_at = now(), updated_by = ${staff.id} where id = ${id} and publication in ('in_review','changes_requested','draft') returning id`) as { id: number }[];
    if (!won) return { ok: false, why: "Someone else already handled this gig." };
    return { ok: true, before, after: { publication: "published" } };
  }
  const to = { changes: "changes_requested", reject: "archived", reopen: "in_review" }[decision];
  if (!to) return { ok: false, why: "Unknown decision." };
  const fee = decision === "reject" && g.listing_fee_state === "paid" ? "refund_due" : g.listing_fee_state;
  await sql`update gigs set publication = ${to}, review_reason = ${reason}, listing_fee_state = ${fee}, version = version + 1, updated_at = now(), updated_by = ${staff.id} where id = ${id}`;
  return { ok: true, before, after: { publication: to, listing_fee: fee } };
}

/** Case decision shared with the Approval Inbox: records the decision only. Money moves through the refund workflow. */
export async function applyCaseDecision(staff: Staff, id: string, decision: string, reason: string): Promise<{ ok: true; before: unknown; after: unknown; booking: number } | { ok: false; why: string }> {
  const [c] = (await sql`select status, booking_id from gig_cases where id = ${id}`) as { status: string; booking_id: number }[];
  if (!c) return { ok: false, why: "That case no longer exists." };
  const open = ["open", "info_requested", "escalated"];
  const to = { approve: "decided", changes: "info_requested", reject: "decided", escalate: "escalated", reopen: "open", close: "closed" }[decision];
  if (!to) return { ok: false, why: "Unknown decision." };
  if (decision === "reopen" ? open.includes(c.status) : !open.includes(c.status) && decision !== "close") return { ok: false, why: decision === "reopen" ? "This case is already open." : "This case is already decided." };
  const label = decision === "approve" ? "Upheld" : decision === "reject" ? "Not upheld" : "";
  await sql`update gig_cases set status = ${to}, decision = case when ${label} <> '' then ${label} else decision end, decision_reason = case when ${reason} <> '' then ${reason} else decision_reason end,
    decided_by = case when ${to} = 'decided' then ${staff.id} else decided_by end, decided_at = case when ${to} = 'decided' then now() else decided_at end, version = version + 1 where id = ${id}`;
  return { ok: true, before: { status: c.status }, after: { status: to, decision: label || undefined }, booking: c.booking_id };
}
