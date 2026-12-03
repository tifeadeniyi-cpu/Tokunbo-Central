import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { money, day, ago } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { BASE, PER, REVIEW, PROCESSING, scopeParams, type Scope } from "@/lib/admin/finance";
import { decideRefund, recordRefundResult } from "./actions";
import { Pill, maskRef } from "./transactions";

type SP = Record<string, string | undefined>;
type Row = { src: "finance" | "gigs" | "events"; id: number; payment_id: number | null; record: string; amount_minor: number; currency: string; reason: string; status: string;
  decision_reason: string; provider_ref: string; failure: string; requested_at: string; decided_at: string | null; processed_at: string | null; requested_by: string | null; requester: string | null; decider: string | null };
const RV: [string, string][] = [["requested", "Awaiting review"], ["approved", "Approved, not made"], ["failed", "Failed"], ["refunded", "Made"], ["rejected", "Declined"], ["all", "All"]];
const SRC = { finance: "Finance", gigs: "Gigs & Bookings", events: "Events & Tickets" };

/**
 * One queue for every refund request: Finance's own (direct sales) plus the Gigs and Events modules' refunds, which are
 * decided in their cases there so the provider or organizer allocation is adjusted at the same time. Review (approve or
 * decline) and processing (the processor's result) are separate columns and separate permissions.
 */
export async function Refunds({ staff, s, sp, here }: { staff: Staff; s: Scope; sp: SP; here: string }) {
  const rv = RV.some(([k]) => k === sp.rv) ? sp.rv! : "requested";
  const q = (sp.q ?? "").trim().slice(0, 40);
  const page = pageNum(sp.page);
  // Gig and event refunds map onto the same states: 'recorded' means the processor result was recorded.
  const all = sql`select * from (
      select 'finance' src, r.id, r.payment_id, replace(p.product_type, '_', ' ') || coalesce(' #' || nullif(p.order_ref, ''), '') record, r.amount_minor, r.currency, r.reason, r.status, r.decision_reason,
        r.provider_ref, r.failure, r.requested_at, r.decided_at, r.processed_at, r.requested_by, a.name requester, d.name decider
      from refund_requests r join payments p on p.id = r.payment_id left join "user" a on a.id = r.requested_by left join "user" d on d.id = r.decided_by
      union all select 'gigs', g.id, null, 'Booking GB-' || g.booking_id, g.amount_minor, g.currency, g.reason, case g.status when 'recorded' then 'refunded' else g.status end, '',
        g.provider_ref, g.failure, g.created_at, g.decided_at, case when g.status in ('recorded','failed') then g.decided_at end, g.requested_by, a.name, d.name
      from gig_refunds g left join "user" a on a.id = g.requested_by left join "user" d on d.id = g.decided_by
      union all select 'events', e.id, null, 'Ticket order #' || e.order_id, e.amount_minor, e.currency, e.reason, case e.status when 'recorded' then 'refunded' else e.status end, '',
        e.provider_ref, '', e.created_at, e.decided_at, case when e.status = 'recorded' then e.decided_at end, e.requested_by, a.name, d.name
      from event_refunds e left join "user" a on a.id = e.requested_by left join "user" d on d.id = e.decided_by) x
    where currency = ${s.cur} and (${rv} = 'all' or status = ${rv}) and (${q} = '' or id::text = ${q} or record ilike ${"%" + q + "%"} or reason ilike ${"%" + q + "%"})`;
  const n = ((await sql`select count(*)::int n from (${all}) y`) as { n: number }[])[0]?.n ?? 0;
  const rows = (await sql`${all} order by requested_at ${rv === "requested" ? sql`asc` : sql`desc`} limit ${PER} offset ${(page - 1) * PER}`) as Row[];
  const counts = (await sql`select status, count(*)::int n from (select status from refund_requests where currency = ${s.cur}
      union all select case status when 'recorded' then 'refunded' else status end from gig_refunds where currency = ${s.cur}
      union all select case status when 'recorded' then 'refunded' else status end from event_refunds where currency = ${s.cur}) z group by status`) as { status: string; n: number }[];
  const c = Object.fromEntries(counts.map((x) => [x.status, x.n]));
  const [lim] = (await sql`select (value #>> '{}')::bigint v from admin_settings where key = 'refund_second_approver_over_minor'`) as { v: number }[];
  const R = ({ id }: { id: number }) => <><input type="hidden" name="refund" value={id} /><input type="hidden" name="return" value={here} /></>;

  return (
    <section className="panel">
      <div className="panel-h"><h2>Refund queue</h2><span className="small muted">{s.cur.toUpperCase()} · oldest first while awaiting review · refunds over {money(lim?.v ?? 0, s.cur)} need a second person to approve</span></div>
      <nav className="seg" aria-label="Refund status" style={{ marginLeft: 0, marginBottom: 10 }}>{RV.map(([k, l]) => <a key={k} href={link(BASE, sp, { rv: k, page: undefined })} aria-current={rv === k ? "page" : undefined}>{l}{k !== "all" && c[k] ? ` (${c[k]})` : ""}</a>)}</nav>
      <form method="get" className="filters">
        {Object.entries({ ...scopeParams(sp), tab: "refunds", rv }).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
        <input name="q" defaultValue={q} placeholder="Request number, order or reason" aria-label="Search refunds" /><button className="btn-a ghost">Search</button>
      </form>
      {rows.length === 0 ? <div className="empty"><b>{rv === "requested" ? "No refunds are waiting for review." : "No refunds here."}</b>{rv === "requested" ? "Requests are made from a transaction's panel, or from a gig or event case." : ""}</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Request</th><th className="num">Amount</th><th>Review</th><th>Processing</th><th>Action</th></tr></thead>
          <tbody>{rows.map((r) => {
            const fin = r.src === "finance";
            const own = r.requested_by === staff.id && Number(r.amount_minor) > Number(lim?.v ?? 0);
            return (
              <tr key={r.src + r.id}>
                <td><span className="ttl">{fin && r.payment_id ? <a href={link(BASE, scopeParams(sp), { tab: "transactions", open: String(r.payment_id), range: "all" })}>{r.record}</a> : r.record}</span>
                  <span className="sub">#{r.id} · {SRC[r.src]} · “{r.reason}” · by {r.requester ?? "—"} · {day(r.requested_at)}{r.status === "requested" ? ` (${ago(r.requested_at)})` : ""}</span>
                  {r.decider && <span className="sub">{r.status === "rejected" ? "Declined" : "Approved"} by {r.decider}{r.decision_reason ? `: ${r.decision_reason}` : ""}</span>}</td>
                <td className="num">{money(r.amount_minor, r.currency)}</td>
                <td><Pill m={REVIEW} k={r.status} /></td>
                <td><Pill m={PROCESSING} k={r.status} />{r.provider_ref && <span className="sub">{maskRef(r.provider_ref)}</span>}{r.failure && <span className="sub t-bad">{r.failure}</span>}</td>
                <td>{!fin ? <a className="btn-a ghost sm" href={r.src === "gigs" ? `/manage/gigs/?open=${r.record.replace(/\D/g, "")}` : `/manage/events/?tab=orders&open=${r.record.replace(/\D/g, "")}`}>Open in {SRC[r.src]} <Icon name="arrow" size={14} /></a>
                  : r.status === "requested" && can(staff, "finance.refund") ? (
                    <form action={decideRefund} className="filters" style={{ margin: 0 }}><R id={r.id} />
                      <input name="why" placeholder="Decision note (required)" aria-label="Decision note" required minLength={3} style={{ width: 170 }} />
                      <button className="btn-a sm" name="decision" value="approved" disabled={own} title={own ? "A different person must approve this amount" : undefined}>Approve</button>
                      <button className="btn-a ghost sm" name="decision" value="rejected">Decline</button></form>
                  ) : r.status === "approved" && can(staff, "finance.refund_execute") ? (
                    <details><summary className="btn-a ghost sm">Record processor result</summary>
                      <p className="small muted">Make the refund in Stripe first. This app can&apos;t send refunds.</p>
                      <form action={recordRefundResult} style={{ display: "grid", gap: 6 }}><R id={r.id} />
                        <input name="ref" placeholder="Processor refund id (re_…)" aria-label="Processor refund id" />
                        <button className="btn-a sm" name="result" value="refunded">Processor confirmed the refund</button>
                        <input name="failure" placeholder="Processor failure message" aria-label="Failure message" />
                        <button className="btn-a ghost sm" name="result" value="failed">Processor rejected it</button></form></details>
                  ) : <span className="muted small">{r.status === "requested" ? "Needs refund approval permission" : r.status === "approved" ? "Needs refund processing permission" : r.processed_at ? day(r.processed_at) : "—"}</span>}</td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
      <div className="pager"><span>Page {page} of {Math.max(1, Math.ceil(n / PER))} · {n} request{n === 1 ? "" : "s"}</span>
        {page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}
        {page * PER < n && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}
        {can(staff, "finance.export") && <a className="btn-a ghost sm" href={link(`${BASE}export/`, { ...scopeParams(sp), report: "refunds" })}><Icon name="upload" size={14} /> Export refunds</a>}</div>
    </section>
  );
}
