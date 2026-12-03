import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { money, when, day, maskEmail } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import {
  BASE, PER, SERVICES, PAY, SETTLE, REFUND_STATE, DISPUTE, PAYOUT, TXN_COLS, TXN_FROM, txnFilter, txnWhere, txnOrder, sourceLink, scopeParams,
  type Scope, type Txn,
} from "@/lib/admin/finance";
import { setFulfillment, requestRefund } from "./actions";
import { randomUUID } from "node:crypto";

type SP = Record<string, string | undefined>;
export const Pill = ({ m, k }: { m: Record<string, [string, string]>; k: string | null | undefined }) => {
  const v = m[k ?? ""];
  return v ? <span className={`pill ${v[1]}`}>{v[0]}</span> : <span className="muted">—</span>;
};
/** Processor references are shown shortened: enough to search Stripe, not the full id. */
export const maskRef = (r: string | null | undefined) => (!r ? "—" : r.length <= 12 ? r : `${r.slice(0, r.indexOf("_") + 1 || 3)}…${r.slice(-6)}`);

export function TxnTable({ rows, sp, open, compact = false }: { rows: Txn[]; sp: SP; open: string | null; compact?: boolean }) {
  return (
    <div className="tbl-wrap"><table className="tbl">
      <thead><tr><th>Transaction</th><th>Customer</th><th>Service</th><th className="num">Amount</th><th>Payment</th><th>Settlement</th>{!compact && <th>Refund</th>}{!compact && <th>Date</th>}</tr></thead>
      <tbody>{rows.map((t) => (
        <tr key={t.id} className={open === String(t.id) ? "sel" : undefined}>
          <td><a className="ttl" href={link(BASE, sp, { open: String(t.id) })} data-open>TXN-{t.id}</a><span className="sub">{t.product_type.replace(/_/g, " ")}{t.order_ref ? ` #${t.order_ref}` : ""}</span></td>
          <td>{t.payer ?? <span className="muted">Guest</span>}</td>
          <td>{SERVICES[t.service]}</td>
          <td className="num">{money(t.amount_minor, t.currency)}</td>
          <td><Pill m={PAY} k={t.payment_state} />{t.dispute_state !== "none" && <> <Pill m={DISPUTE} k={t.dispute_state} /></>}</td>
          <td><Pill m={SETTLE} k={t.settlement_state} /></td>
          {!compact && <td><Pill m={REFUND_STATE} k={t.refund_state} /></td>}
          {!compact && <td className="nowrap">{day(t.paid_at ?? t.created_at)}</td>}
        </tr>
      ))}</tbody>
    </table></div>
  );
}

export async function Transactions({ s, sp, open }: { s: Scope; sp: SP; open: string | null }) {
  const f = txnFilter(sp);
  const page = pageNum(sp.page);
  const where = txnWhere(s, f);
  const n = ((await sql`select count(*)::int n from ${TXN_FROM} where ${where}`) as { n: number }[])[0]?.n ?? 0;
  const rows = (await sql`select ${TXN_COLS} from ${TXN_FROM} where ${where} order by ${txnOrder(f)} limit ${PER} offset ${(page - 1) * PER}`) as Txn[];
  const quick: [string, string, SP][] = [["all", "All", { pay: undefined, refund: undefined, dispute: undefined }], ["paid", "Paid", { pay: "paid", refund: undefined, dispute: undefined }],
    ["pending", "Not confirmed", { pay: "pending", refund: undefined, dispute: undefined }], ["refund", "Refunds", { refund: "any", pay: undefined, dispute: undefined }], ["dispute", "Disputes", { dispute: "any", pay: undefined, refund: undefined }]];
  const q = f.pay ? f.pay : f.refund ? "refund" : f.dispute ? "dispute" : "all";
  const csv = link(`${BASE}export/`, { ...scopeParams(sp), report: "transactions", q: f.q || undefined, svc: f.service || undefined, pay: f.pay || undefined, settle: f.settle || undefined, proc: f.provider || undefined, refund: f.refund || undefined, dispute: f.dispute || undefined, range: f.all ? "all" : undefined });
  const filtered = Object.entries(f).some(([k, v]) => k !== "sort" && v);
  return (
    <section className="panel">
      <div className="panel-h"><h2>Transactions</h2><span className="muted small">{n} matching · {f.all ? "all dates" : s.per.label.toLowerCase()} · {s.cur.toUpperCase()}</span></div>
      <nav className="seg" aria-label="Quick filter" style={{ marginLeft: 0, marginBottom: 10 }}>{quick.map(([k, l, o]) => <a key={k} href={link(BASE, sp, { ...o, page: undefined, open: undefined })} aria-current={q === (k === "paid" ? "paid" : k === "pending" ? "pending" : k) ? "page" : undefined}>{l}</a>)}</nav>
      <form method="get" className="filters" data-auto>
        {Object.entries({ ...scopeParams(sp), tab: "transactions" }).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
        <input name="q" defaultValue={f.q} placeholder="Search ID, order, customer, provider or processor reference" aria-label="Search transactions" style={{ minWidth: 260 }} />
        <select name="svc" defaultValue={f.service} aria-label="Service"><option value="">All services</option>{Object.entries(SERVICES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select name="pay" defaultValue={f.pay} aria-label="Payment status"><option value="">Any payment status</option>{Object.entries(PAY).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select>
        <select name="settle" defaultValue={f.settle} aria-label="Settlement status"><option value="">Any settlement</option>{Object.entries(SETTLE).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select>
        <select name="proc" defaultValue={f.provider} aria-label="Processor"><option value="">Any processor</option><option value="stripe">Stripe</option><option value="paystack">Paystack</option><option value="internal">Internal (no processor)</option></select>
        <select name="refund" defaultValue={f.refund} aria-label="Refund status"><option value="">Any refund status</option><option value="any">Any refund activity</option>{Object.entries(REFUND_STATE).filter(([k]) => k !== "none").map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select>
        <select name="dispute" defaultValue={f.dispute} aria-label="Dispute status"><option value="">Any dispute status</option><option value="any">Any dispute</option>{Object.entries(DISPUTE).filter(([k]) => k !== "none").map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select>
        <select name="sort" defaultValue={f.sort} aria-label="Sort"><option value="">Newest first</option><option value="oldest">Oldest first</option><option value="amount_desc">Largest amount</option><option value="amount_asc">Smallest amount</option></select>
        <label className="small"><input type="checkbox" name="range" value="all" defaultChecked={f.all} /> All dates</label>
        <button className="btn-a ghost">Apply</button>
      </form>
      {rows.length === 0 ? (
        <div className="empty"><b>{filtered ? "No transactions match these filters." : `No transactions in ${s.per.label.toLowerCase()}.`}</b>
          {filtered ? <a href={link(BASE, { ...scopeParams(sp), tab: "transactions" })}>Clear filters</a> : <a href={link(BASE, sp, { range: "all" })}>Show all dates</a>}</div>
      ) : <TxnTable rows={rows} sp={sp} open={open} />}
      <div className="pager"><span>Page {page} of {Math.max(1, Math.ceil(n / PER))}</span>
        {page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}
        {page * PER < n && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}
        <a className="btn-a ghost sm" href={csv}><Icon name="upload" size={14} /> Export these rows</a></div>
    </section>
  );
}

export async function TxnPanel({ staff, id, here, close }: { staff: Staff; id: string; here: string; close: string }) {
  const [t] = (await sql`select ${TXN_COLS} from ${TXN_FROM} where f.id = ${id}`) as Txn[];
  if (!t) return <aside className="panel drawer"><p>Transaction not found.</p><a href={close}>Close</a></aside>;
  const [u] = (await sql`select coalesce(sum(amount_minor), 0)::bigint used from refund_requests where payment_id = ${id} and status in ('requested','approved','refunded')`) as { used: number }[];
  const reqs = (await sql`select id, amount_minor, status, reason, provider_ref, failure, requested_at from refund_requests where payment_id = ${id} order by id desc`) as { id: number; amount_minor: number; status: string; reason: string; provider_ref: string; failure: string; requested_at: string }[];
  const left = Number(t.amount_minor) - Number(u!.used);
  const src = sourceLink(t);
  const H = () => <><input type="hidden" name="payment" value={id} /><input type="hidden" name="return" value={here} /></>;
  const C = (v: number | null, c = t.currency, empty = "Not reported") => (v == null ? <span className="muted">{empty}</span> : money(v, c));
  return (
    <aside className="panel drawer" aria-label="Transaction details">
      <div className="drawer-h"><div><div className="muted small">Transaction details · TXN-{t.id}{t.wp_id ? ` · WordPress ${t.wp_id}` : ""}</div><h2>{money(t.amount_minor, t.currency)} · {SERVICES[t.service]}</h2></div>
        <div className="x"><a href={close} aria-label="Close" data-close><Icon name="close" size={18} /></a></div></div>
      <div className="states">
        <span>Customer payment <Pill m={PAY} k={t.payment_state} /></span>
        {t.marketplace && <span>Provider payout <Pill m={PAYOUT} k={t.payout_state ?? "unknown"} /></span>}
        <span>Refund <Pill m={REFUND_STATE} k={t.refund_state} /></span>
        <span>Settlement <Pill m={SETTLE} k={t.settlement_state} /></span>
        {t.dispute_state !== "none" && <span>Dispute <Pill m={DISPUTE} k={t.dispute_state} /></span>}
      </div>
      <dl className="kv">
        <dt>Source record</dt><dd>{src ? <a href={src.href}>{src.label}</a> : <span className="muted">{t.order_ref ? `${t.product_type.replace(/_/g, " ")} #${t.order_ref} (no portal page)` : "None linked"}</span>}</dd>
        <dt>Customer</dt><dd>{t.payer_id ? <a href={`/manage/members/?open=${t.payer_id}`}>{t.payer}</a> : "Guest checkout"}{t.payer_email && <span className="sub">{maskEmail(t.payer_email)}</span>}</dd>
        {t.marketplace && <><dt>Provider</dt><dd>{t.provider_name ?? <span className="muted">{t.booking_id || t.ticket_order_id ? "Not recorded" : "Unknown (no linked booking)"}</span>}</dd></>}
        <dt>Processor</dt><dd>{t.provider === "internal" ? "None (recorded internally)" : t.provider}</dd>
        <dt>Processor reference</dt><dd className="small">{maskRef(t.provider_ref)}</dd>
        <dt>{t.paid_at ? "Paid" : "Created"}</dt><dd>{when(t.paid_at ?? t.created_at)}</dd>
      </dl>
      <h3>Breakdown</h3>
      <table className="fin-break"><tbody>
        <tr><td>Customer charge</td><td>{money(t.amount_minor, t.currency)}</td></tr>
        {t.marketplace ? <>
          <tr><td>Marketplace fee (platform)</td><td>{C(t.platform_fee_minor, t.currency, "Unknown: no linked booking or order")}</td></tr>
          <tr><td>{t.service === "events" ? "Organizer allocation" : "Provider allocation"}</td><td>{C(t.platform_fee_minor == null ? null : t.provider_allocation_minor, t.currency, "Unknown")}</td></tr>
        </> : <tr><td>Platform service income</td><td>{money(t.platform_fee_minor ?? 0, t.currency)}</td></tr>}
        <tr><td>Tax</td><td>{C(t.tax_minor, t.currency, "Not recorded")}</td></tr>
        <tr><td>Processor fee</td><td>{C(t.processor_fee_minor)}</td></tr>
        <tr><td>Refunded (processor confirmed)</td><td>{money(t.refunded_minor, t.currency)}</td></tr>
        <tr className="total"><td>Net after refunds{t.processor_fee_minor == null ? " (before fees)" : " and fees"}</td><td>{money(Number(t.amount_minor) - Number(t.refunded_minor) - Number(t.processor_fee_minor ?? 0), t.currency)}</td></tr>
      </tbody></table>
      <p className="small muted">Processor fees are accounted for separately and aren&apos;t synced from Stripe yet.</p>
      <div className="row-actions" style={{ margin: "12px 0" }}>
        {src && <a className="btn-a wine sm" href={src.href}><Icon name="external" size={14} /> Open {src.label.split(" ")[0]!.toLowerCase()}</a>}
        {t.booking_id && can(staff, "payouts.view") && <a className="btn-a sm" href={link(BASE, {}, { tab: "payouts", q: `GB-${t.booking_id}` })}>Review payout</a>}
        <a className="small" href="#activity">Activity &amp; audit trail →</a>
      </div>
      {reqs.length > 0 && <>
        <h3>Refund requests</h3>
        <ul className="list">{reqs.map((r) => <li key={r.id}><span className="grow"><b>#{r.id} · {money(r.amount_minor, t.currency)}</b><span>{r.reason} · {day(r.requested_at)}{r.provider_ref ? ` · ${maskRef(r.provider_ref)}` : ""}{r.failure ? ` · ${r.failure}` : ""}</span></span>
          <a className="pill muted" href={link(BASE, {}, { tab: "refunds", rv: "all", q: String(r.id) })}>{r.status}</a></li>)}</ul>
      </>}
      {t.paid_at && can(staff, "finance.transactions") && <>
        <hr className="sep" />
        <form action={setFulfillment}><H />
          <div className="field"><label htmlFor="evidence">Fulfillment: {t.fulfillment.replace("_", " ")} · delivery evidence (needed to mark fulfilled)</label><input id="evidence" name="evidence" placeholder="Live URL, listing link or short note" /></div>
          <div className="row-actions">{["in_progress", "fulfilled", "unfulfilled"].filter((x) => x !== t.fulfillment).map((x) => <button key={x} className={`btn-a ${x === "fulfilled" ? "" : "ghost"} sm`} name="state" value={x}>{x === "in_progress" ? "In progress" : x === "fulfilled" ? "Mark fulfilled" : "Back to unfulfilled"}</button>)}</div>
        </form>
        {reqs.some((r) => r.status === "requested" || r.status === "approved") && !t.marketplace && <p className="small muted" style={{ marginTop: 10 }}>A refund request is open for this payment. Decide it in Refunds before requesting another.</p>}
        {left > 0 && !t.marketplace && !reqs.some((r) => r.status === "requested" || r.status === "approved") && (
          <form action={requestRefund} style={{ marginTop: 14 }}><H /><input type="hidden" name="idem" value={randomUUID()} />
            <div className="grid g2" style={{ gap: 10 }}>
              <div className="field"><label htmlFor="amount">Refund amount ({t.currency.toUpperCase()}) · up to {money(left, t.currency)}</label><input id="amount" name="amount" type="number" step="0.01" min="0.01" max={left / 100} defaultValue={left / 100} /></div>
              <div className="field"><label htmlFor="rreason">Reason</label><input id="rreason" name="reason" required minLength={5} /></div>
            </div>
            <button className="btn-a wine sm">Request refund</button> <span className="small muted">Goes to review. Nothing is refunded until the processor confirms it.</span>
          </form>
        )}
        {t.marketplace && <p className="small muted" style={{ marginTop: 10 }}>Refunds for {t.service === "events" ? "tickets are handled in Events & Tickets" : "gig bookings are handled in the booking's cancellation or dispute case"}, so the provider allocation is adjusted with them.</p>}
      </>}
      <h3 id="activity" style={{ marginTop: 14 }}>Activity</h3>
      <RecordTimeline type="payment" id={id} />
    </aside>
  );
}
