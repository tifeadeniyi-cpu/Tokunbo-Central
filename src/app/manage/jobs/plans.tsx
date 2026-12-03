import { randomUUID } from "node:crypto";
import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { day, when, money } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { POOL_LABEL, ENTRY_LABEL } from "@/lib/admin/jobs";
import { adjustCredits, expireNow } from "./actions";

type SP = Record<string, string | undefined>;
const BASE = "/manage/jobs/";
const PER = 30;

export async function Plans({ sp, staff }: { sp: SP; staff: Staff }) {
  const page = pageNum(sp.page);
  const emp = (sp.emp ?? "").trim().slice(0, 80);
  const [products, ledger, balances, orders] = await Promise.all([
    sql`select p.*, (select min(effective_from) from job_product_prices x where x.product_key = p.key and x.price_minor = p.price_minor) since from job_products p order by p.kind, p.price_minor` as unknown as Promise<{ key: string; name: string; kind: string; price_minor: number; currency: string; credits: number | null; credit_pool: string | null; credit_validity_days: number | null; posting_days: number | null; renewal: string; usage_limit: string; entitlements: string; source_option: string; active: boolean; since: string | null }[]>,
    sql`select l.*, u.name employer, c.name by_name from job_credit_ledger l join "user" u on u.id = l.employer_user_id left join "user" c on c.id = l.created_by
      where (${emp} = '' or u.name ilike ${`%${emp}%`} or u.email ilike ${`%${emp}%`}) order by l.created_at desc limit ${PER + 1} offset ${(page - 1) * PER}` as unknown as Promise<{ id: number; employer: string; employer_user_id: string; pool: string; entry: string; credits: number; job_id: number | null; reason: string; reference: string; expires_at: string | null; created_at: string; by_name: string | null }[]>,
    sql`select b.*, u.name from job_credit_balances b join "user" u on u.id = b.employer_user_id where (${emp} = '' or u.name ilike ${`%${emp}%`} or u.email ilike ${`%${emp}%`}) order by u.name, b.pool limit 100` as unknown as Promise<{ employer_user_id: string; name: string; pool: string; issued: number; reserved: number; consumed: number; released: number; expired: number; adjusted: number; available: number; expires_at: string | null }[]>,
    can(staff, "finance.view") ? (sql`select product_type, count(*)::int n, sum(amount_minor)::bigint total, currency from payments where product_type in ('job','job_renew','job_pack','job_pack10','job_growth','hire_monthly','featured_job','search7','search30','search30_enh') and paid_at is not null group by product_type, currency` as unknown as Promise<{ product_type: string; n: number; total: number; currency: string }[]>) : Promise.resolve(null),
  ]);
  const here = link(BASE, sp, {});
  return (
    <>
      <h3 style={{ marginTop: 0 }}>Products and current prices</h3>
      <p className="small muted">Read from WordPress&apos;s price settings (the catalog the live checkout uses). Changing a price on WordPress and re-importing adds a dated price row; past orders keep what they paid.</p>
      {products.length === 0 ? <div className="empty"><b>No products imported.</b>Run db/160 after the WordPress options copy.</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Product</th><th>Price</th><th>Credits</th><th className="wide-only">Posting</th><th className="wide-only">Renewal and limits</th></tr></thead>
          <tbody>{products.map((p) => (
            <tr key={p.key}>
              <td><span className="ttl">{p.name}</span><span className="sub">{p.entitlements}</span></td>
              <td className="nowrap">{money(p.price_minor, p.currency)}{p.kind === "subscription" ? " / month" : ""}<span className="sub">{p.since ? `since ${day(p.since)}` : ""} · {p.source_option}</span></td>
              <td className="small">{p.credits ? `${p.credits} ${p.credit_pool === "subscription" ? "per period" : "credits"}` : "—"}{p.credit_validity_days ? <span className="sub">valid {p.credit_validity_days} days</span> : null}</td>
              <td className="small wide-only">{p.posting_days ? `${p.posting_days} days` : "—"}</td>
              <td className="small wide-only">{p.renewal}{p.usage_limit ? <span className="sub">{p.usage_limit}</span> : null}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <details className="small" style={{ marginTop: 8 }}><summary><b>Credit rules (as WordPress applies them today)</b></summary>
        <ul>
          <li>Order used when a job is posted: Growth credits first, then the Business plan allowance, then pack credits, then card payment.</li>
          <li>Pack credits: buying a pack adds its credits and resets the expiry of the whole pack balance to 12 months. No rollover beyond that.</li>
          <li>Growth: 5 featured posts to use within 30 days; buying again adds 5 and resets the 30 days.</li>
          <li>Business plan: up to 20 posts per paid monthly period, no rollover; jobs posted with it run 365 days. Cancelling keeps the allowance to the end of the paid period.</li>
          <li>Here, a credit is reserved when a job is created and used when it goes live. It&apos;s released if the job is rejected or archived before going live. Credits are never restored automatically after that; an adjustment with a reason is needed.</li>
          <li>Payment callbacks are deduplicated by the Stripe session id (one payment per session) and by a unique ledger key, so a repeated callback can&apos;t add credits twice.</li>
          <li>Refunds need the Finance Refunds permission and are handled in Finance.</li>
        </ul>
      </details>

      <h3>Balances</h3>
      <form className="filters" method="get"><input type="hidden" name="tab" value="plans" /><input type="search" name="emp" defaultValue={emp} placeholder="Employer name or email" aria-label="Filter by employer" /><button className="btn-a ghost">Apply</button>{emp && <a className="btn-a ghost" href={link(BASE, { tab: "plans" })}>Clear</a>}</form>
      {balances.length ? (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Employer</th><th>Pool</th><th>Issued</th><th>Reserved</th><th>Used</th><th className="wide-only">Released</th><th className="wide-only">Expired</th><th className="wide-only">Adjusted</th><th>Available</th></tr></thead>
          <tbody>{balances.map((b) => (
            <tr key={`${b.employer_user_id}${b.pool}`}><td><a href={link(BASE, {}, { tab: "employers", open: b.employer_user_id })}>{b.name}</a></td><td className="small">{POOL_LABEL[b.pool]}{b.expires_at ? <span className="sub">expires {day(b.expires_at)}</span> : null}</td>
              <td>{b.issued}</td><td>{b.reserved}</td><td>{b.consumed}</td><td className="wide-only">{b.released}</td><td className="wide-only">{b.expired}</td><td className="wide-only">{b.adjusted}</td><td><b>{b.available}</b></td></tr>
          ))}</tbody>
        </table></div>
      ) : <div className="empty"><b>No credit balances.</b>No employer holds pack, Growth or Business plan credits on WordPress right now.</div>}

      <h3>Credit ledger</h3>
      {ledger.length ? (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>When</th><th>Employer</th><th>Entry</th><th>Credits</th><th className="wide-only">Reason and reference</th></tr></thead>
          <tbody>{ledger.slice(0, PER).map((l) => (
            <tr key={l.id}><td className="small nowrap">{when(l.created_at)}</td><td className="small">{l.employer}</td><td className="small">{ENTRY_LABEL[l.entry]}<span className="sub">{POOL_LABEL[l.pool]}{l.job_id ? ` · job #${l.job_id}` : ""}</span></td>
              <td>{l.entry === "adjusted" && l.credits > 0 ? "+" : ""}{l.credits}</td><td className="small wide-only">{l.reason}{l.reference ? <span className="sub">{l.reference}</span> : null}{l.by_name ? <span className="sub">by {l.by_name}</span> : null}</td></tr>
          ))}</tbody>
        </table></div>
      ) : <p className="muted small">No ledger entries yet.</p>}
      <div className="pager"><span>Showing {ledger.length ? (page - 1) * PER + 1 : 0}–{(page - 1) * PER + Math.min(ledger.length, PER)}</span>
        {page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}
        {ledger.length > PER && <a className="btn-a sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}
      </div>

      <h3>Related orders</h3>
      {orders === null ? <p className="small muted">Order totals need the Finance permission.</p> : orders.length ? <ul className="list">{orders.map((o) => <li key={o.product_type + o.currency}><span className="grow"><b>{o.product_type}</b><span>{o.n} paid order{o.n === 1 ? "" : "s"}</span></span><span className="pill muted">{money(o.total, o.currency)}</span></li>)}</ul> : <p className="small muted">No paid job orders recorded. <a href="/manage/finance/">Finance</a></p>}

      {can(staff, "credits.adjust") && (
        <details style={{ marginTop: 12 }}><summary className="small"><b>Record a manual credit adjustment</b></summary>
          <form action={adjustCredits} style={{ marginTop: 8 }} data-warn><input type="hidden" name="return" value={here} /><input type="hidden" name="nonce" value={randomUUID()} />
            <div className="grid g2" style={{ gap: 10 }}>
              <div className="field"><label htmlFor="ae">Employer email or username</label><input id="ae" name="employer" required maxLength={200} /></div>
              <div className="field"><label htmlFor="ap">Pool</label><select id="ap" name="pool">{Object.entries(POOL_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
              <div className="field"><label htmlFor="ac">Credits (+ or −)</label><input id="ac" name="credits" inputMode="numeric" required placeholder="e.g. 1 or -1" /></div>
              <div className="field"><label htmlFor="ar">Reference <span className="muted">(order, ticket)</span></label><input id="ar" name="reference" maxLength={200} /></div>
            </div>
            <div className="field"><label htmlFor="arr">Reason</label><textarea id="arr" name="reason" required minLength={10} maxLength={600} style={{ minHeight: 60 }} /></div>
            <p className="small muted">Adds a ledger entry; balances are never edited. Check the purchased terms before restoring a used credit.</p>
            <button className="btn-a ghost sm">Record adjustment</button>
          </form></details>
      )}
      {can(staff, "jobs.close") && (
        <form action={expireNow} style={{ marginTop: 12 }}><input type="hidden" name="return" value={here} />
          <p className="small muted">Live jobs leave public search automatically at their end date. Their status changes to Expired when the expiry run happens (no scheduled run is set up on the new app yet).</p>
          <button className="btn-a ghost sm">Run expiry now</button></form>
      )}
    </>
  );
}
