import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap, can } from "@/lib/admin/permissions";
import { money, when, day } from "@/lib/admin/format";
import { Flash } from "@/lib/admin/work";
import { link } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { periodFrom, reportingZone, revenue, REVENUE_DEFINITION, MARKETPLACE_TYPES } from "@/lib/admin/dashboard";
import { setFulfillment, requestRefund, decideRefund, recordRefund } from "./actions";

export const metadata: Metadata = { title: "Finance & Pricing" };
type SP = { tab?: string; open?: string; ok?: string; err?: string; p?: string; from?: string; to?: string; tz?: string };
type Pay = { id: number; wp_id: number | null; product_type: string; order_ref: string; amount_minor: number; currency: string; provider: string; provider_ref: string | null; paid_at: string | null; fulfillment: string; refund_state: string; payer: string | null };

export default async function Finance({ searchParams }: { searchParams: Promise<SP> }) {
  const staff = await requireCap("finance.view", "/manage/finance/");
  const sp = await searchParams;
  const tab = ["payments", "unfulfilled", "refunds", "subscriptions", "payouts", "disputes", "catalog"].includes(sp.tab ?? "") ? sp.tab! : "payments";
  // Same definition and period handling as the Dashboard revenue card. Without ?p= the figures are all time.
  const per = sp.p ? periodFrom(sp, await reportingZone()) : null;
  const totals = await revenue(per ? per.start : new Date(0), per ? per.end : null);
  const pStart = per ? per.start.toISOString() : null;
  const pEnd = per ? per.end.toISOString() : null;
  const pays = ["payments", "unfulfilled"].includes(tab) ? ((await sql`select p.*, u.name payer from payments p left join "user" u on u.id = p.user_id
      where (${tab} = 'payments' or (p.amount_minor > 0 and p.fulfillment in ('unfulfilled','in_progress') and p.refund_state = 'none'))
        and (${tab} <> 'payments' or ${pStart}::timestamptz is null or (p.paid_at >= ${pStart}::timestamptz and p.paid_at < ${pEnd}::timestamptz))
      order by p.paid_at desc nulls last limit 200`) as Pay[]) : [];
  const refunds = tab === "refunds" ? ((await sql`select r.*, a.name requester, d.name decider, p.product_type from refund_requests r left join "user" a on a.id = r.requested_by left join "user" d on d.id = r.decided_by join payments p on p.id = r.payment_id order by r.requested_at desc limit 100`) as { id: number; payment_id: number; amount_minor: number; currency: string; reason: string; status: string; requester: string | null; decider: string | null; requested_at: string; provider_ref: string; product_type: string }[]) : [];
  const openId = sp.open && /^\d{1,12}$/.test(sp.open) ? sp.open : null;
  const here = link("/manage/finance/", sp);

  return (
    <>
      <div className="adm-head"><div><h1>Finance &amp; Pricing</h1><p>Payments Stripe confirmed on WordPress, with fulfillment and refunds tracked as separate states.</p></div></div>
      <Flash ok={sp.ok} err={sp.err} />
      <div className="banner"><Icon name="card" /> Checkout and Stripe webhooks still run on WordPress, and the new app has no Stripe key. Nothing here charges or refunds a card: refunds are approved here, made in Stripe, then recorded.</div>
      <section className="grid g4">
        {totals.length === 0 ? <div className="panel">No payments {per ? `in ${per.label.toLowerCase()}` : "recorded"}.</div> : totals.flatMap((t) => [
          <div key={t.currency} className="panel kpi"><span className="ico"><Icon name="money" /></span><span><span className="lbl">Net platform revenue ({t.currency.toUpperCase()})</span>
            <span className="val">{money(t.net, t.currency)}</span><span className="sub">{money(t.platform_gross, t.currency)} gross · {money(t.refunded, t.currency)} refunded · {per ? `${per.label} (${per.tz})` : "all time"}</span></span></div>,
          <div key={t.currency + "m"} className="panel kpi"><span className="ico"><Icon name="users" /></span><span><span className="lbl">Gig &amp; ticket sales ({t.currency.toUpperCase()})</span>
            <span className="val">{money(t.marketplace_gross, t.currency)}</span><span className="sub">Gross booking value, mostly seller and organizer funds · not platform revenue</span></span></div>,
        ])}
      </section>
      <p className="small muted" style={{ margin: "-8px 0 0" }}>{REVENUE_DEFINITION} Marketplace product types: {MARKETPLACE_TYPES.join(", ")}.{per && <> Payments list filtered to {per.label}. <a href={link("/manage/finance/", { tab: sp.tab })}>Show all time</a></>}</p>
      <div className={openId ? "split" : ""}>
        <section className="panel">
          <nav className="tabs">{[["payments", "Payments"], ["unfulfilled", "Paid, not fulfilled"], ["refunds", "Refunds"], ["subscriptions", "Subscriptions"], ["payouts", "Seller payouts"], ["disputes", "Disputes"], ["catalog", "Product catalog"]].map(([k, l]) => (
            <a key={k} href={link("/manage/finance/", {}, { tab: k })} aria-current={tab === k ? "page" : undefined}>{l}</a>))}</nav>
          {["payments", "unfulfilled"].includes(tab) ? (pays.length === 0 ? <div className="empty"><b>{tab === "unfulfilled" ? "Every paid order has a recorded delivery." : "No payments yet."}</b></div> : (
            <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Payment</th><th className="num">Amount</th><th>Fulfillment</th><th>Refund</th><th>Paid</th></tr></thead>
              <tbody>{pays.map((p) => (
                <tr key={p.id} className={openId === String(p.id) ? "sel" : undefined}>
                  <td><a className="ttl" href={link("/manage/finance/", sp, { open: String(p.id) })}>{p.product_type.replace(/_/g, " ")} #{p.order_ref}</a><span className="sub">{p.provider}{p.payer ? ` · ${p.payer}` : ""}</span></td>
                  <td className="num">{money(p.amount_minor, p.currency)}</td>
                  <td><span className={`pill ${p.fulfillment === "fulfilled" ? "ok" : p.fulfillment === "not_required" ? "muted" : "warn"}`}>{p.fulfillment.replace("_", " ")}</span></td>
                  <td>{p.refund_state === "none" ? <span className="muted">—</span> : <span className="pill warn">{p.refund_state}</span>}</td>
                  <td>{day(p.paid_at)}</td>
                </tr>
              ))}</tbody></table></div>
          )) : tab === "refunds" ? (refunds.length === 0 ? <div className="empty"><b>No refund requests.</b>Request one from a payment&apos;s panel.</div> : (
            <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Request</th><th className="num">Amount</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>{refunds.map((r) => (
                <tr key={r.id}><td><a className="ttl" href={link("/manage/finance/", { tab: "payments" }, { open: String(r.payment_id) })}>{r.product_type} payment #{r.payment_id}</a><span className="sub">“{r.reason}” · by {r.requester ?? "—"} · {day(r.requested_at)}{r.decider ? ` · decided by ${r.decider}` : ""}</span></td>
                  <td className="num">{money(r.amount_minor, r.currency)}</td><td><span className="pill warn">{r.status}</span>{r.provider_ref && <span className="sub">{r.provider_ref}</span>}</td>
                  <td>{can(staff, "finance.refund") && r.status === "requested" ? (
                    <form action={decideRefund} className="filters" style={{ margin: 0 }}><input type="hidden" name="refund" value={r.id} /><input type="hidden" name="return" value={here} />
                      <button className="btn-a sm" name="decision" value="approved">Approve</button><button className="btn-a ghost sm" name="decision" value="rejected">Reject</button></form>
                  ) : can(staff, "finance.refund") && r.status === "approved" ? (
                    <form action={recordRefund} className="filters" style={{ margin: 0 }}><input type="hidden" name="refund" value={r.id} /><input type="hidden" name="return" value={here} />
                      <input name="ref" placeholder="Stripe refund id (re_…)" aria-label="Stripe refund id" style={{ width: 170 }} /><button className="btn-a ghost sm">Record</button></form>
                  ) : <span className="muted">—</span>}</td></tr>
              ))}</tbody></table></div>
          )) : (
            <div className="empty"><b>{{ subscriptions: "Subscriptions", payouts: "Seller payouts", disputes: "Disputes", catalog: "Product catalog" }[tab]} aren&apos;t on the new app yet.</b>
              {tab === "catalog" ? "Prices live in WordPress code today (for example the $15 claim fee, $25 gig and event listing fees, and the $100/month artist spotlight; the gig booking fee is 10% as in Snippet 235, confirmed by the owner on 2 December 2026; Snippet 252 still says 5% and needs correcting in WordPress). A versioned catalog table that both checkout and public pages read comes with the payments move." : tab === "payouts" ? "Gig payouts use Stripe Connect and Paystack on WordPress (Snippets 180, 257). Releasing payouts needs those integrations on the new app; none can be released from here." : tab === "disputes" ? "Disputes arrive by Stripe webhook, which still points at WordPress." : "Business Pro and employer plans renew through Stripe subscriptions on WordPress (Snippet 46)."}</div>
          )}
        </section>
        {openId && <PaymentPanel id={openId} close={link("/manage/finance/", sp, { open: undefined })} here={here} />}
      </div>
    </>
  );
}

async function PaymentPanel({ id, close, here }: { id: string; close: string; here: string }) {
  const [p] = (await sql`select p.*, u.name payer, u.id payer_id,
    coalesce((select sum(amount_minor) from refund_requests r where r.payment_id = p.id and r.status in ('requested','approved','refunded')), 0)::bigint used
    from payments p left join "user" u on u.id = p.user_id where p.id = ${id}`) as (Pay & { payer_id: string | null; used: number })[];
  if (!p) return <aside className="panel drawer"><p>Payment not found.</p></aside>;
  const left = Number(p.amount_minor) - Number(p.used);
  const H = () => <><input type="hidden" name="payment" value={id} /><input type="hidden" name="return" value={here} /></>;
  return (
    <aside className="panel drawer" aria-label="Payment">
      <div className="drawer-h"><div><div className="muted small">Payment #{id}{p.wp_id ? ` · WordPress ${p.wp_id}` : ""}</div><h2>{money(p.amount_minor, p.currency)} · {p.product_type.replace(/_/g, " ")}</h2></div>
        <div className="x"><a href={close} aria-label="Close"><Icon name="close" size={18} /></a></div></div>
      <div className="states"><span className="pill ok">Payment: {p.paid_at ? "settled" : "pending"}</span><span className="pill warn">Fulfillment: {p.fulfillment.replace("_", " ")}</span><span className="pill muted">Refund: {p.refund_state}</span></div>
      <dl className="kv"><dt>Order</dt><dd>{p.product_type} #{p.order_ref}</dd><dt>Payer</dt><dd>{p.payer_id ? <a href={`/manage/members/?open=${p.payer_id}`}>{p.payer}</a> : "Guest checkout"}</dd>
        <dt>Provider</dt><dd>{p.provider}</dd><dt>Reference</dt><dd className="small">{p.provider_ref ?? "—"}</dd><dt>Paid</dt><dd>{when(p.paid_at)}</dd></dl>
      <hr className="sep" />
      <form action={setFulfillment}><H />
        <div className="field"><label htmlFor="evidence">Delivery evidence (needed to mark fulfilled)</label><input id="evidence" name="evidence" placeholder="Live URL, listing link or short note" /></div>
        <div className="row-actions">{["in_progress", "fulfilled", "unfulfilled"].filter((s) => s !== p.fulfillment).map((s) => <button key={s} className={`btn-a ${s === "fulfilled" ? "" : "ghost"} sm`} name="state" value={s}>{s === "in_progress" ? "In progress" : s === "fulfilled" ? "Mark fulfilled" : "Back to unfulfilled"}</button>)}</div>
      </form>
      {left > 0 && (
        <form action={requestRefund} style={{ marginTop: 14 }}><H />
          <div className="grid g2" style={{ gap: 10 }}>
            <div className="field"><label htmlFor="amount">Refund amount ({p.currency.toUpperCase()})</label><input id="amount" name="amount" type="number" step="0.01" min="0.01" max={left / 100} defaultValue={left / 100} /></div>
            <div className="field"><label htmlFor="rreason">Reason</label><input id="rreason" name="reason" required /></div>
          </div>
          <button className="btn-a wine sm">Request refund</button>
        </form>
      )}
      <h3 style={{ marginTop: 14 }}>Activity</h3>
      <RecordTimeline type="payment" id={id} />
    </aside>
  );
}
