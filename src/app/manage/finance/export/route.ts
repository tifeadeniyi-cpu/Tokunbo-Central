import { sql } from "@/lib/db";
import { getStaff } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";
import { maskEmail } from "@/lib/admin/format";
import { SERVICES, TXN_COLS, TXN_FROM, scopeFrom, serviceSummary, txnFilter, txnWhere, txnOrder, type Txn } from "@/lib/admin/finance";

export const dynamic = "force-dynamic";

const cell = (v: unknown) => { const s = v instanceof Date ? v.toISOString() : String(v ?? ""); return /[",\n]/.test(s) || /^[=+\-@\t\r]/.test(s) ? `"${s.replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"` : s; };
const amt = (minor: number | string | null | undefined) => (minor == null ? "" : (Number(minor) / 100).toFixed(2));
const mask = (r: string | null | undefined) => (!r ? "" : r.length <= 12 ? r : `${r.slice(0, r.indexOf("_") + 1 || 3)}…${r.slice(-6)}`);
const MAX = 20000;

/**
 * CSV exports for Finance & Reports. Needs finance.export, checked here and not only in the UI. Every download is
 * audited with its filters and row count. Customer emails and processor references are masked; no card or bank data
 * exists in these tables. Amounts are in major units of the one selected currency.
 */
export async function GET(req: Request) {
  const staff = await getStaff();
  if (!staff || !staff.caps.has("finance.export")) return new Response("You don't have permission to export finance data.", { status: 403 });
  const u = new URL(req.url);
  const sp = Object.fromEntries(u.searchParams.entries());
  const report = ["summary", "transactions", "refunds", "payouts", "exceptions"].includes(sp.report ?? "") ? sp.report! : "summary";
  const s = await scopeFrom(sp);
  const a = s.per.start.toISOString(); const b = s.per.end.toISOString();
  let cols: string[] = []; let rows: unknown[][] = [];

  if (report === "summary") {
    const r = await serviceSummary(s);
    cols = ["service", "currency", "charges", "gross_sales", "refunds", "processor_fees", "net_receipts", "platform_earnings", "payments_with_unknown_split"];
    rows = r.map((x) => [SERVICES[x.service], s.cur, x.n, amt(x.gross), amt(x.refunds), x.fees == null ? "not reported" : amt(x.fees), amt(x.net), amt(x.earnings), x.unknown]);
  } else if (report === "transactions") {
    const f = txnFilter(sp);
    const r = (await sql`select ${TXN_COLS} from ${TXN_FROM} where ${txnWhere(s, f)} order by ${txnOrder(f)} limit ${MAX}`) as Txn[];
    cols = ["transaction", "date", "service", "product", "order", "currency", "amount", "payment", "settlement", "refund", "dispute", "fulfillment", "platform_fee", "provider_allocation", "refunded", "processor_fee", "tax", "processor", "processor_ref", "customer", "customer_email", "provider"];
    rows = r.map((t) => [`TXN-${t.id}`, t.paid_at ?? t.created_at, SERVICES[t.service], t.product_type, t.order_ref, t.currency, amt(t.amount_minor), t.payment_state, t.settlement_state, t.refund_state, t.dispute_state, t.fulfillment,
      t.platform_fee_minor == null ? "unknown" : amt(t.platform_fee_minor), t.platform_fee_minor == null ? "unknown" : amt(t.provider_allocation_minor), amt(t.refunded_minor),
      t.processor_fee_minor == null ? "not reported" : amt(t.processor_fee_minor), t.tax_minor == null ? "not recorded" : amt(t.tax_minor), t.provider, mask(t.provider_ref), t.payer ?? "", t.payer_email ? maskEmail(t.payer_email) : "", t.provider_name ?? ""]);
  } else if (report === "refunds") {
    const r = (await sql`select * from (
        select 'finance' source, r.id, 'TXN-' || r.payment_id record, r.amount_minor, r.currency, r.reason, r.status, r.decision_reason, r.provider_ref, r.failure, r.requested_at, r.decided_at, r.processed_at, a.name requester, d.name decider
        from refund_requests r left join "user" a on a.id = r.requested_by left join "user" d on d.id = r.decided_by
        union all select 'gigs', g.id, 'GB-' || g.booking_id, g.amount_minor, g.currency, g.reason, g.status, '', g.provider_ref, g.failure, g.created_at, g.decided_at, null, a.name, d.name
        from gig_refunds g left join "user" a on a.id = g.requested_by left join "user" d on d.id = g.decided_by
        union all select 'events', e.id, 'Order ' || e.order_id, e.amount_minor, e.currency, e.reason, e.status, '', e.provider_ref, '', e.created_at, e.decided_at, null, a.name, d.name
        from event_refunds e left join "user" a on a.id = e.requested_by left join "user" d on d.id = e.decided_by) x
      where currency = ${s.cur} and requested_at >= ${a}::timestamptz and requested_at < ${b}::timestamptz order by requested_at limit ${MAX}`) as Record<string, string | number | null>[];
    cols = ["source", "request", "record", "currency", "amount", "reason", "status", "decision_note", "processor_ref", "failure", "requested_at", "requested_by", "decided_at", "decided_by", "processed_at"];
    rows = r.map((x) => [x.source, x.id, x.record, x.currency, amt(x.amount_minor), x.reason, x.status, x.decision_reason, mask(x.provider_ref as string), x.failure, x.requested_at, x.requester, x.decided_at, x.decider, x.processed_at]);
  } else if (report === "payouts") {
    const r = (await sql`select b.id, b.status, b.payment_state, b.payout_state, b.transfer_state, b.payout_ref, b.gateway, b.total_minor, b.platform_fee_minor, b.refunded_minor, b.currency, b.created_at, pu.name provider
      from gig_bookings b left join gig_providers gp on gp.id = b.provider_id left join "user" pu on pu.id = gp.user_id
      where b.currency = ${s.cur} and b.payment_state in ('paid','partially_refunded','refunded') and b.created_at >= ${a}::timestamptz and b.created_at < ${b}::timestamptz order by b.created_at limit ${MAX}`) as Record<string, string | number | null>[];
    cols = ["booking", "created_at", "provider", "currency", "customer_total", "platform_fee", "refunded", "provider_allocation", "booking_status", "payment", "payout", "transfer", "gateway", "payout_ref"];
    rows = r.map((x) => [`GB-${x.id}`, x.created_at, x.provider, x.currency, amt(x.total_minor), amt(x.platform_fee_minor), amt(x.refunded_minor), amt(Number(x.total_minor) - Number(x.platform_fee_minor) - Number(x.refunded_minor)), x.status, x.payment_state, x.payout_state, x.transfer_state, x.gateway, mask(x.payout_ref as string)]);
  } else {
    const xs = ["open", "investigating", "resolved", "cleared"].includes(sp.ex ?? "") ? sp.ex! : "all";
    const r = (await sql`select e.*, o.name owner, rv.name resolver from finance_exceptions e left join "user" o on o.id = e.owner_id left join "user" rv on rv.id = e.resolved_by
      where (${xs} = 'all' or e.status = ${xs} or (${xs} = 'open' and e.status = 'investigating')) and (${sp.cat ?? ""} = '' or e.category = ${sp.cat ?? ""}) order by e.first_seen limit ${MAX}`) as Record<string, string | number | null>[];
    cols = ["category", "severity", "status", "payment", "source_type", "source_id", "currency", "difference", "detail", "owner", "explanation", "resolution", "resolved_by", "resolved_at", "first_seen", "last_seen"];
    rows = r.map((x) => [x.category, x.severity, x.status, x.payment_id ? `TXN-${x.payment_id}` : "", x.source_type, x.source_id, x.currency, amt(x.amount_minor), x.detail, x.owner, x.explanation, x.resolution, x.resolver, x.resolved_at, x.first_seen, x.last_seen]);
  }

  const body = [cols.join(","), ...rows.map((r) => r.map(cell).join(","))].join("\n");
  await audit(staff, { action: "finance.export", type: "finance_report", id: report, after: { rows: rows.length, currency: s.cur, from: s.per.from, to: s.per.to, filters: Object.fromEntries(Object.entries(sp).filter(([k]) => !["report"].includes(k))) } });
  const name = `tokunbo-finance-${report}-${s.cur}-${s.per.from}-to-${s.per.to}.csv`;
  return new Response(body, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${name}"`, "cache-control": "no-store" } });
}
