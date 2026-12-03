import "server-only";
import { sql } from "@/lib/db";
import type { Staff } from "@/lib/admin/permissions";
import { periodFrom, reportingZone, type Period } from "@/lib/admin/dashboard";

/**
 * Finance & Reports data layer. Every figure is computed from the same rows the tables show (finance_payments and the
 * refund tables), per currency, for the same period, so a card always reconciles to the records it opens.
 *
 * Definitions (shown in the UI next to each figure):
 * - Gross sales: confirmed customer charges (paid_at set) in the period, before refunds. Includes provider and organizer
 *   funds on marketplace payments, so it is collections, not platform revenue.
 * - Refunds: refunds the processor confirmed in the period (processed_at), from Finance, Gigs and Events.
 * - Processor fees: fees the processor reported on those charges. NULL when not reported; never shown as zero.
 * - Net receipts: gross sales minus refunds minus reported processor fees. Not profit, not bank balance, not revenue.
 * - Platform earnings: direct service income plus the platform fee on marketplace payments, from each booking's own
 *   fee snapshot. Marketplace payments without a linked booking or order have an unknown split and are counted apart.
 */
export const BASE = "/manage/finance/";
export const PER = 25;

export const SERVICES: Record<string, string> = {
  directory: "Directory", jobs: "Jobs & Careers", gigs: "Gigs & Bookings", events: "Events & Tickets",
  campaigns: "Campaigns & Media", artists: "Artist submissions", spotlight: "Spotlight nominations", other: "Other",
};
export const PAY: Record<string, [string, string]> = { paid: ["Paid", "ok"], pending: ["Not confirmed", "warn"] };
export const SETTLE: Record<string, [string, string]> = { unknown: ["Not synced", "muted"], pending: ["Pending", "warn"], settled: ["Settled", "ok"], not_applicable: ["Not applicable", "muted"] };
export const REFUND_STATE: Record<string, [string, string]> = { none: ["None", "muted"], requested: ["Requested", "warn"], approved: ["Approved", "warn"], refunded: ["Refunded", "muted"], failed: ["Refund failed", "bad"] };
export const DISPUTE: Record<string, [string, string]> = { none: ["None", "muted"], open: ["Dispute open", "bad"], won: ["Dispute won", "ok"], lost: ["Dispute lost", "bad"] };
/** Review and processing are separate dimensions of one refund_requests.status value. */
export const REVIEW: Record<string, [string, string]> = { requested: ["Requested", "warn"], approved: ["Approved", "ok"], rejected: ["Declined", "muted"], refunded: ["Approved", "ok"], failed: ["Approved", "ok"] };
export const PROCESSING: Record<string, [string, string]> = { requested: ["Not submitted", "muted"], approved: ["Not submitted", "warn"], rejected: ["Not submitted", "muted"], refunded: ["Succeeded", "ok"], failed: ["Failed", "bad"] };
export const PAYOUT: Record<string, [string, string]> = { unknown: ["Not reported", "muted"], not_applicable: ["Paid directly to the provider", "muted"], pending: ["Scheduled", "warn"], paid: ["Paid", "ok"], failed: ["Failed", "bad"], held: ["On hold", "warn"] };
export const CATEGORY: Record<string, string> = {
  processor_without_internal: "Processor payment without an internal record",
  internal_unconfirmed: "Paid record without a confirmed processor payment",
  duplicate_reference: "Duplicate payment for one order",
  amount_mismatch: "Amount or currency mismatch",
  missing_refund: "Refund missing on one side",
  fee_mismatch: "Missing or unexpected fee",
  settlement_discrepancy: "Settlement discrepancy",
  payout_discrepancy: "Payout discrepancy",
  missing_source: "Missing source record",
};
export const EX_STATUS: Record<string, [string, string]> = { open: ["Open", "bad"], investigating: ["Investigating", "warn"], resolved: ["Resolved", "ok"], cleared: ["No longer detected", "muted"] };
/** Categories that need processor data the new app doesn't have yet (no Stripe key; webhooks go to WordPress). */
export const NEEDS_PROCESSOR = ["processor_without_internal", "fee_mismatch", "settlement_discrepancy"];

export const PROCESSOR_NOTE = "Stripe checkout and webhooks still run on WordPress and this app has no Stripe key, so processor fees, settlements, balance transactions and disputes aren't synced. Those figures show as not reported rather than zero.";

// ---------- Global filters (period + currency) ----------

export type Scope = { per: Period; cur: string; currencies: string[] };

export async function scopeFrom(sp: Record<string, string | undefined>): Promise<Scope> {
  const per = periodFrom({ ...sp, p: sp.p ?? "month" }, await reportingZone());
  const rows = (await sql`select distinct currency from payments union select 'usd' order by 1`) as { currency: string }[];
  const currencies = rows.map((r) => r.currency);
  const cur = sp.cur && currencies.includes(sp.cur) ? sp.cur : currencies.includes("usd") ? "usd" : currencies[0] ?? "usd";
  return { per, cur, currencies };
}
/** Query params that carry the global filters into every link. */
export const scopeParams = (sp: Record<string, string | undefined>) => ({ p: sp.p, from: sp.from, to: sp.to, tz: sp.tz, cur: sp.cur });

// ---------- Overview metrics ----------

export type Metrics = {
  gross: number; grossN: number; refunds: number; refundsN: number; fees: number | null; feesReported: number; net: number;
  earnings: number; unknownSplit: number; unknownSplitAmount: number; prev: { gross: number; n: number } | null;
};

export async function metrics(s: Scope): Promise<Metrics> {
  const a = s.per.start.toISOString(); const b = s.per.end.toISOString();
  const len = s.per.end.getTime() - s.per.start.getTime();
  const pa = new Date(s.per.start.getTime() - len).toISOString();
  const [m] = (await sql`select
      coalesce(sum(amount_minor), 0)::bigint gross, count(*)::int gross_n,
      coalesce(sum(processor_fee_minor), 0)::bigint fees, count(processor_fee_minor)::int fees_n,
      coalesce(sum(platform_fee_minor), 0)::bigint earnings,
      count(*) filter (where platform_fee_minor is null)::int unknown_n, coalesce(sum(amount_minor) filter (where platform_fee_minor is null), 0)::bigint unknown_amt
    from finance_payments where currency = ${s.cur} and amount_minor > 0 and paid_at >= ${a}::timestamptz and paid_at < ${b}::timestamptz`) as Record<string, string | number>[];
  const [r] = (await sql`select coalesce(sum(x.amount), 0)::bigint total, count(*)::int n from (
      select amount_minor amount from refund_requests where status = 'refunded' and currency = ${s.cur} and coalesce(processed_at, decided_at) >= ${a}::timestamptz and coalesce(processed_at, decided_at) < ${b}::timestamptz
      union all select amount_minor from gig_refunds where status = 'recorded' and currency = ${s.cur} and decided_at >= ${a}::timestamptz and decided_at < ${b}::timestamptz
      union all select amount_minor from event_refunds where status = 'recorded' and currency = ${s.cur} and decided_at >= ${a}::timestamptz and decided_at < ${b}::timestamptz) x`) as { total: string; n: number }[];
  const [p] = (await sql`select coalesce(sum(amount_minor), 0)::bigint gross, count(*)::int n from payments
    where currency = ${s.cur} and amount_minor > 0 and paid_at >= ${pa}::timestamptz and paid_at < ${a}::timestamptz`) as { gross: string; n: number }[];
  const gross = Number(m!.gross); const refunds = Number(r!.total);
  const fees = Number(m!.fees_n) > 0 ? Number(m!.fees) : null;
  // A comparison needs enough activity in both windows to mean anything.
  const prev = Number(m!.gross_n) >= 5 && p!.n >= 5 ? { gross: Number(p!.gross), n: p!.n } : null;
  return {
    gross, grossN: Number(m!.gross_n), refunds, refundsN: r!.n, fees, feesReported: Number(m!.fees_n), net: gross - refunds - (fees ?? 0),
    earnings: Number(m!.earnings), unknownSplit: Number(m!.unknown_n), unknownSplitAmount: Number(m!.unknown_amt), prev,
  };
}

export type ServiceRow = { service: string; amount: number; n: number; unknown: number };
/** Collections (gross charges) or platform earnings by service, same scope as the cards. */
export async function byService(s: Scope, measure: "collections" | "earnings"): Promise<ServiceRow[]> {
  const rows = (await sql`select service, count(*)::int n,
      coalesce(sum(case when ${measure} = 'earnings' then platform_fee_minor else amount_minor end), 0)::bigint amount,
      count(*) filter (where platform_fee_minor is null)::int unknown
    from finance_payments where currency = ${s.cur} and amount_minor > 0 and paid_at >= ${s.per.start.toISOString()}::timestamptz and paid_at < ${s.per.end.toISOString()}::timestamptz
    group by service order by 3 desc`) as { service: string; n: number; amount: string; unknown: number }[];
  return rows.map((r) => ({ service: r.service, n: r.n, amount: Number(r.amount), unknown: r.unknown }));
}

// ---------- Needs attention ----------

export type Attention = { key: string; label: string; detail: string; count: number | null; severity: "high" | "medium" | "low" | "unknown"; href: string };

export async function attention(sp: Record<string, string | undefined>): Promise<Attention[]> {
  const g = scopeParams(sp);
  const q = (over: Record<string, string>) => { const u = new URLSearchParams(); for (const [k, v] of Object.entries({ ...g, ...over })) if (v) u.set(k, v); return `${BASE}?${u}`; };
  const [k] = (await sql`select
      (select count(*)::int from finance_exceptions where status in ('open','investigating') and category <> 'missing_source') unmatched,
      (select count(*)::int from finance_exceptions where status in ('open','investigating') and category = 'missing_source') missing,
      (select max(ran_at) from finance_recon_runs) last_run,
      (select count(*)::int from refund_requests where status = 'requested') + (select count(*)::int from gig_refunds where status = 'requested') + (select count(*)::int from event_refunds where status = 'requested') refunds,
      (select string_agg(currency || ':' || s, ',') from (select currency, sum(amount_minor)::bigint s from (
          select currency, amount_minor from refund_requests where status = 'requested' union all select currency, amount_minor from gig_refunds where status = 'requested'
          union all select currency, amount_minor from event_refunds where status = 'requested') z group by currency) y) refund_amounts,
      (select count(*)::int from refund_requests where status = 'approved') approved,
      (select count(*)::int from refund_requests where status = 'failed') + (select count(*)::int from gig_refunds where status = 'failed') refund_failed,
      (select count(*)::int from gig_bookings where transfer_state = 'failed' or payout_state in ('failed','held')) payouts,
      (select count(*)::int from payments where dispute_state = 'open') + (select count(*)::int from gig_cases where kind = 'dispute' and raised_by = 'processor' and status in ('open','info_requested','escalated')) disputes`) as {
        unmatched: number; missing: number; last_run: string | null; refunds: number; refund_amounts: string | null; approved: number; refund_failed: number; payouts: number; disputes: number }[];
  const amounts = (k!.refund_amounts ?? "").split(",").filter(Boolean).map((x) => { const [c, v] = x.split(":"); return `${(Number(v) / 100).toLocaleString("en-US", { style: "currency", currency: c!.toUpperCase() })}`; }).join(" · ");
  const out: Attention[] = [];
  if (!k!.last_run) out.push({ key: "recon", label: "Reconciliation has never run", detail: "Unmatched payments can't be counted until a run completes", count: null, severity: "unknown", href: q({ tab: "reconciliation" }) });
  else if (k!.unmatched) out.push({ key: "unmatched", label: `${k!.unmatched} unmatched payment${k!.unmatched === 1 ? "" : "s"}`, detail: "Review internal and processor records", count: k!.unmatched, severity: "medium", href: q({ tab: "reconciliation", ex: "open" }) });
  if (k!.refunds) out.push({ key: "refunds", label: `${k!.refunds} refund${k!.refunds === 1 ? "" : "s"} awaiting review`, detail: `${amounts} requested · not yet processed`, count: k!.refunds, severity: "high", href: q({ tab: "refunds", rv: "requested" }) });
  if (k!.approved) out.push({ key: "approved", label: `${k!.approved} approved refund${k!.approved === 1 ? "" : "s"} not yet made`, detail: "Make the refund in Stripe, then record the processor result", count: k!.approved, severity: "medium", href: q({ tab: "refunds", rv: "approved" }) });
  if (k!.refund_failed) out.push({ key: "rfail", label: `${k!.refund_failed} failed refund${k!.refund_failed === 1 ? "" : "s"}`, detail: "The processor rejected the refund", count: k!.refund_failed, severity: "high", href: q({ tab: "refunds", rv: "failed" }) });
  if (k!.payouts) out.push({ key: "payouts", label: `${k!.payouts} payout exception${k!.payouts === 1 ? "" : "s"}`, detail: "Failed or held provider payouts", count: k!.payouts, severity: "high", href: q({ tab: "payouts", ps: "problem" }) });
  if (k!.disputes) out.push({ key: "disputes", label: `${k!.disputes} unresolved dispute${k!.disputes === 1 ? "" : "s"}`, detail: "Chargebacks raised through the processor", count: k!.disputes, severity: "high", href: q({ tab: "transactions", dispute: "open" }) });
  if (k!.missing) out.push({ key: "missing", label: `${k!.missing} payment${k!.missing === 1 ? "" : "s"} missing a source record`, detail: "Paid, but the order or booking can't be found", count: k!.missing, severity: "medium", href: q({ tab: "reconciliation", cat: "missing_source" }) });
  out.push({ key: "sync", label: "Processor sync not connected", detail: "Fees, settlements and disputes aren't synced from Stripe yet", count: null, severity: "unknown", href: q({ tab: "reconciliation" }) });
  return out;
}

// ---------- Transactions ----------

export type Txn = {
  id: number; wp_id: number | null; product_type: string; order_ref: string; amount_minor: number; currency: string; provider: string; provider_ref: string | null;
  paid_at: string | null; created_at: string; fulfillment: string; refund_state: string; service: string; payment_state: string; settlement_state: string; dispute_state: string;
  marketplace: boolean; booking_id: number | null; ticket_order_id: number | null; platform_fee_minor: number | null; provider_allocation_minor: number | null;
  refunded_minor: number; processor_fee_minor: number | null; tax_minor: number | null; payout_state: string | null; transfer_state: string | null;
  payer: string | null; payer_id: string | null; payer_email: string | null; provider_name: string | null; settlement_ref: string;
};
export const TXN_COLS = sql`f.*, u.name payer, u.id payer_id, u.email payer_email, pu.name provider_name`;
export const TXN_FROM = sql`finance_payments f left join "user" u on u.id = f.user_id left join gig_providers gp on gp.id = f.provider_id left join "user" pu on pu.id = gp.user_id`;

export type TxnFilter = { q: string; service: string; pay: string; settle: string; provider: string; refund: string; dispute: string; sort: string; all: boolean };
export function txnFilter(sp: Record<string, string | undefined>): TxnFilter {
  const pick = (v: string | undefined, ok: Record<string, unknown> | string[]) => (v && (Array.isArray(ok) ? ok.includes(v) : v in ok) ? v : "");
  return {
    q: (sp.q ?? "").trim().slice(0, 80), service: pick(sp.svc, SERVICES), pay: pick(sp.pay, PAY), settle: pick(sp.settle, SETTLE),
    provider: pick(sp.proc, ["stripe", "paystack", "internal"]), refund: pick(sp.refund, ["any", ...Object.keys(REFUND_STATE)]), dispute: pick(sp.dispute, ["any", ...Object.keys(DISPUTE)]),
    sort: pick(sp.sort, ["oldest", "amount_desc", "amount_asc"]), all: sp.range === "all",
  };
}
/** Shared WHERE for the table, CSV export and report totals, so they always agree. */
export function txnWhere(s: Scope, f: TxnFilter) {
  const like = `%${f.q}%`;
  const a = f.all ? null : s.per.start.toISOString(); const b = f.all ? null : s.per.end.toISOString();
  return sql`f.currency = ${s.cur}
    and (${a}::timestamptz is null or (coalesce(f.paid_at, f.created_at) >= ${a}::timestamptz and coalesce(f.paid_at, f.created_at) < ${b}::timestamptz))
    and (${f.q} = '' or f.id::text = ${f.q} or ('TXN-' || f.id) ilike ${f.q} or f.order_ref = ${f.q} or f.provider_ref = ${f.q} or u.name ilike ${like} or u.email ilike ${like} or pu.name ilike ${like})
    and (${f.service} = '' or f.service = ${f.service}) and (${f.pay} = '' or f.payment_state = ${f.pay}) and (${f.settle} = '' or f.settlement_state = ${f.settle})
    and (${f.provider} = '' or f.provider = ${f.provider})
    and (${f.refund} = '' or (${f.refund} = 'any' and f.refund_state <> 'none') or f.refund_state = ${f.refund})
    and (${f.dispute} = '' or (${f.dispute} = 'any' and f.dispute_state <> 'none') or f.dispute_state = ${f.dispute})`;
}
export function txnOrder(f: TxnFilter) {
  return f.sort === "oldest" ? sql`coalesce(f.paid_at, f.created_at) asc, f.id asc` : f.sort === "amount_desc" ? sql`f.amount_minor desc, f.id desc`
    : f.sort === "amount_asc" ? sql`f.amount_minor asc, f.id asc` : sql`coalesce(f.paid_at, f.created_at) desc, f.id desc`;
}

/** Where the record that a payment paid for lives in the portal. */
export function sourceLink(t: Pick<Txn, "service" | "order_ref" | "booking_id" | "ticket_order_id" | "product_type">): { href: string; label: string } | null {
  if (t.booking_id) return { href: `/manage/gigs/?open=${t.booking_id}`, label: `Booking GB-${t.booking_id}` };
  if (t.ticket_order_id) return { href: `/manage/events/?tab=orders&open=${t.ticket_order_id}`, label: `Ticket order #${t.ticket_order_id}` };
  if (!t.order_ref) return null;
  if (t.service === "directory") return { href: `/manage/directory/?q=${encodeURIComponent(t.order_ref)}`, label: `${t.product_type.replace(/_/g, " ")} #${t.order_ref}` };
  if (t.service === "jobs") return { href: `/manage/jobs/?q=${encodeURIComponent(t.order_ref)}`, label: `Job order #${t.order_ref}` };
  if (t.service === "events") return { href: `/manage/events/?q=${encodeURIComponent(t.order_ref)}`, label: `Event order #${t.order_ref}` };
  if (t.service === "artists") return { href: `/manage/artists/?q=${encodeURIComponent(t.order_ref)}`, label: `Artist order #${t.order_ref}` };
  return null;
}

// ---------- Reconciliation ----------

const fmt = (minor: number, cur: string) => `${(minor / 100).toFixed(2)} ${cur.toUpperCase()}`;
type Candidate = { key: string; category: string; severity: "high" | "medium" | "low"; payment_id: number | null; source_type: string; source_id: string; internal: unknown; external: unknown; amount_minor: number | null; currency: string; detail: string };

/**
 * Runs every comparison the app can make with the data it has and records the run. Exceptions are keyed by category
 * and a stable reference, so a rerun refreshes them instead of adding duplicates. Resolved exceptions stay resolved;
 * open ones that are no longer detected become "no longer detected" (kept for the audit trail). Nothing is written off
 * and no amount is changed. Processor-side comparisons are recorded as not run.
 */
export async function reconcile(staff: Staff) {
  const c: Candidate[] = [];
  const paidNoProc = (await sql`select id, product_type, order_ref, amount_minor, currency, provider, paid_at from payments
    where paid_at is not null and amount_minor > 0 and (provider = 'internal' or provider_ref is null)`) as { id: number; product_type: string; order_ref: string; amount_minor: number; currency: string; provider: string; paid_at: string }[];
  for (const p of paidNoProc) c.push({ key: `internal_unconfirmed:${p.id}`, category: "internal_unconfirmed", severity: "high", payment_id: p.id, source_type: "payment", source_id: String(p.id),
    internal: { payment: p.id, product: p.product_type, order: p.order_ref, amount_minor: p.amount_minor, currency: p.currency, provider: p.provider, paid_at: p.paid_at }, external: {}, amount_minor: Number(p.amount_minor), currency: p.currency,
    detail: `Payment #${p.id} is marked paid with no processor reference.` });
  const dups = (await sql`select product_type, order_ref, currency, count(*)::int n, sum(amount_minor)::bigint total, (sum(amount_minor) - max(amount_minor))::bigint extra, array_agg(id order by id) ids from payments
    where paid_at is not null and order_ref <> '' and amount_minor > 0 group by product_type, order_ref, currency having count(*) > 1`) as { product_type: string; order_ref: string; currency: string; n: number; total: string; extra: string; ids: number[] }[];
  for (const d of dups) c.push({ key: `duplicate_reference:${d.product_type}:${d.order_ref}`, category: "duplicate_reference", severity: "high", payment_id: d.ids[0] ?? null, source_type: d.product_type, source_id: d.order_ref,
    internal: { payments: d.ids.map((i) => `TXN-${i}`), count: d.n, total: fmt(Number(d.total), d.currency) }, external: {}, amount_minor: Number(d.extra), currency: d.currency, detail: `${d.n} paid payments for ${d.product_type.replace(/_/g, " ")} order ${d.order_ref}; the difference is the charge beyond the first.` });
  const market = (await sql`select f.id, f.product_type, f.order_ref, f.amount_minor, f.currency, f.booking_id, f.ticket_order_id,
      b.total_minor b_total, b.currency b_cur, o.total_minor o_total, o.currency o_cur
    from finance_payments f left join gig_bookings b on b.id = f.booking_id left join ticket_orders o on o.id = f.ticket_order_id
    where f.marketplace and f.paid_at is not null`) as { id: number; product_type: string; order_ref: string; amount_minor: number; currency: string; booking_id: number | null; ticket_order_id: number | null; b_total: number | null; b_cur: string | null; o_total: number | null; o_cur: string | null }[];
  for (const m of market) {
    const linked = m.booking_id ?? m.ticket_order_id;
    if (!linked && Number(m.amount_minor) > 0) c.push({ key: `missing_source:${m.id}`, category: "missing_source", severity: "medium", payment_id: m.id, source_type: m.product_type, source_id: m.order_ref,
      internal: { payment: m.id, order: m.order_ref, amount_minor: m.amount_minor }, external: {}, amount_minor: Number(m.amount_minor), currency: m.currency, detail: `No ${m.product_type === "ticket" ? "ticket order" : "booking"} matches order ${m.order_ref || "(none)"}.` });
    const total = m.booking_id ? m.b_total : m.o_total; const cur = m.booking_id ? m.b_cur : m.o_cur;
    if (linked && total != null && (Number(total) !== Number(m.amount_minor) || cur !== m.currency)) c.push({ key: `amount_mismatch:${m.id}`, category: "amount_mismatch", severity: "high", payment_id: m.id,
      source_type: m.booking_id ? "gig_booking" : "ticket_order", source_id: String(linked), internal: { payment_amount_minor: m.amount_minor, payment_currency: m.currency },
      external: { record_total_minor: total, record_currency: cur }, amount_minor: Math.abs(Number(total) - Number(m.amount_minor)), currency: m.currency,
      detail: `Payment ${fmt(Number(m.amount_minor), m.currency)} vs ${m.booking_id ? "booking" : "order"} total ${fmt(Number(total), cur ?? m.currency)}.` });
  }
  const refunds = (await sql`select r.id, r.payment_id, r.amount_minor, r.currency, r.provider_ref, p.refund_state from refund_requests r join payments p on p.id = r.payment_id
    where r.status = 'refunded' and r.provider_ref = ''
    union all select null, p.id, p.amount_minor, p.currency, '', p.refund_state from payments p
    where p.refund_state = 'refunded' and not exists (select 1 from refund_requests r where r.payment_id = p.id and r.status = 'refunded')`) as { id: number | null; payment_id: number; amount_minor: number; currency: string; provider_ref: string; refund_state: string }[];
  for (const r of refunds) c.push({ key: `missing_refund:${r.id ? `r${r.id}` : `p${r.payment_id}`}`, category: "missing_refund", severity: "medium", payment_id: r.payment_id, source_type: r.id ? "refund_request" : "payment",
    source_id: String(r.id ?? r.payment_id), internal: { refund_request: r.id, payment: r.payment_id, payment_refund_state: r.refund_state, processor_ref: r.provider_ref || null }, external: {},
    amount_minor: Number(r.amount_minor), currency: r.currency, detail: r.id ? `Refund #${r.id} is marked made but has no processor refund reference.` : `Payment #${r.payment_id} says refunded but no completed refund is recorded.` });
  const payouts = (await sql`select b.id, b.payout_state, b.transfer_state, b.payment_state, b.total_minor, b.platform_fee_minor, b.refunded_minor, b.currency from gig_bookings b
    where b.transfer_state = 'failed' or b.payout_state = 'failed' or (b.payout_state = 'paid' and b.payment_state in ('refunded','failed','abandoned'))`) as { id: number; payout_state: string; transfer_state: string; payment_state: string; total_minor: number; platform_fee_minor: number; refunded_minor: number; currency: string }[];
  for (const p of payouts) c.push({ key: `payout_discrepancy:${p.id}`, category: "payout_discrepancy", severity: "high", payment_id: null, source_type: "gig_booking", source_id: String(p.id),
    internal: { booking: p.id, payment_state: p.payment_state, payout_state: p.payout_state, transfer_state: p.transfer_state }, external: {},
    amount_minor: Number(p.total_minor) - Number(p.platform_fee_minor) - Number(p.refunded_minor), currency: p.currency,
    detail: p.payout_state === "paid" ? `Booking GB-${p.id} was paid out but its payment is ${p.payment_state}.` : `Booking GB-${p.id}: ${p.transfer_state === "failed" ? "transfer" : "payout"} failed.` });

  const [scope] = (await sql`select count(*)::int paid, min(paid_at) a, max(paid_at) b from payments where paid_at is not null and amount_minor > 0`) as { paid: number; a: string | null; b: string | null }[];
  const flagged = new Set(c.filter((x) => x.payment_id).map((x) => x.payment_id));
  const summary: Record<string, { count: number; amounts: Record<string, number> }> = {};
  for (const x of c) { const s = (summary[x.category] ??= { count: 0, amounts: {} }); s.count++; if (x.amount_minor != null) s.amounts[x.currency] = (s.amounts[x.currency] ?? 0) + x.amount_minor; }
  const sources = {
    compared: ["Internal payments", "Gig bookings", "Ticket orders", "Refund requests", "Provider payout records"],
    not_available: ["Stripe payments and balance transactions", "Processor fees", "Processor settlements and bank deposits", "Paystack transactions"],
    note: PROCESSOR_NOTE,
  };
  const [run] = (await sql`insert into finance_recon_runs (ran_by, period_from, period_to, matched, unmatched, failures, sources, summary)
    values (${staff.id}, ${scope!.a}, ${scope!.b}, ${Math.max(0, scope!.paid - flagged.size)}, ${c.length}, 0, ${JSON.stringify(sources)}::jsonb, ${JSON.stringify(summary)}::jsonb) returning id`) as { id: number }[];
  for (const x of c) {
    await sql`insert into finance_exceptions (key, category, severity, payment_id, source_type, source_id, internal, external, amount_minor, currency, detail, run_id)
      values (${x.key}, ${x.category}, ${x.severity}, ${x.payment_id}, ${x.source_type}, ${x.source_id}, ${JSON.stringify(x.internal)}::jsonb, ${JSON.stringify(x.external)}::jsonb, ${x.amount_minor}, ${x.currency}, ${x.detail}, ${run!.id})
      on conflict (key) do update set internal = excluded.internal, external = excluded.external, amount_minor = excluded.amount_minor, detail = excluded.detail, last_seen = now(), run_id = excluded.run_id,
        status = case when finance_exceptions.status = 'cleared' then 'open' else finance_exceptions.status end`;
  }
  const keys = c.map((x) => x.key);
  await sql`update finance_exceptions set status = 'cleared', version = version + 1 where status in ('open','investigating') and not (key = any(${keys}))`;
  return { id: run!.id, found: c.length };
}

// ---------- Reports ----------

export type SummaryRow = { service: string; n: number; gross: number; refunds: number; fees: number | null; net: number; earnings: number; unknown: number };
/** Per-service summary for the period and currency. Same definitions as the Overview cards; rows add up to the cards. */
export async function serviceSummary(s: Scope): Promise<SummaryRow[]> {
  const a = s.per.start.toISOString(); const b = s.per.end.toISOString();
  const rows = (await sql`with g as (
      select service, count(*)::int n, sum(amount_minor)::bigint gross, sum(processor_fee_minor)::bigint fees, count(processor_fee_minor)::int fees_n,
        coalesce(sum(platform_fee_minor), 0)::bigint earnings, count(*) filter (where platform_fee_minor is null)::int unknown
      from finance_payments where currency = ${s.cur} and amount_minor > 0 and paid_at >= ${a}::timestamptz and paid_at < ${b}::timestamptz group by service),
    r as (
      select f.service, sum(r.amount_minor)::bigint amt from refund_requests r join finance_payments f on f.id = r.payment_id
        where r.status = 'refunded' and r.currency = ${s.cur} and coalesce(r.processed_at, r.decided_at) >= ${a}::timestamptz and coalesce(r.processed_at, r.decided_at) < ${b}::timestamptz group by f.service
      union all select 'gigs', sum(amount_minor)::bigint from gig_refunds where status = 'recorded' and currency = ${s.cur} and decided_at >= ${a}::timestamptz and decided_at < ${b}::timestamptz
      union all select 'events', sum(amount_minor)::bigint from event_refunds where status = 'recorded' and currency = ${s.cur} and decided_at >= ${a}::timestamptz and decided_at < ${b}::timestamptz),
    rr as (select service, sum(amt)::bigint amt from r where amt is not null group by service)
    select coalesce(g.service, rr.service) service, coalesce(g.n, 0) n, coalesce(g.gross, 0)::bigint gross, coalesce(rr.amt, 0)::bigint refunds,
      case when coalesce(g.fees_n, 0) > 0 then g.fees end fees, coalesce(g.earnings, 0)::bigint earnings, coalesce(g.unknown, 0) unknown
    from g full join rr on rr.service = g.service order by 3 desc`) as { service: string; n: number; gross: string; refunds: string; fees: string | null; earnings: string; unknown: number }[];
  return rows.map((r) => {
    const fees = r.fees == null ? null : Number(r.fees);
    return { service: r.service, n: r.n, gross: Number(r.gross), refunds: Number(r.refunds), fees, net: Number(r.gross) - Number(r.refunds) - (fees ?? 0), earnings: Number(r.earnings), unknown: r.unknown };
  });
}
