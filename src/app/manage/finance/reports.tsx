import { can, type Staff } from "@/lib/admin/permissions";
import { money } from "@/lib/admin/format";
import { link } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { PrintButton } from "@/components/admin/PrintButton";
import { BASE, SERVICES, serviceSummary, scopeParams, type Scope, type Metrics } from "@/lib/admin/finance";

type SP = Record<string, string | undefined>;
const REPORTS: [string, string, string, Parameters<typeof can>[1]][] = [
  ["summary", "Service summary", "Gross sales, confirmed refunds, reported fees, net receipts and platform earnings per service", "finance.export"],
  ["transactions", "Transactions", "Every payment in the period with its service, states and money split. Customer emails are masked", "finance.export"],
  ["refunds", "Refunds", "All refund requests with review and processing outcomes", "finance.export"],
  ["payouts", "Provider payouts", "Paid gig bookings with provider allocation and payout state", "finance.export"],
  ["exceptions", "Reconciliation exceptions", "Every exception with its status, owner, explanation and resolution", "finance.export"],
];

/**
 * Reports for the selected period and currency. Each export is checked for finance.export on the server and written to
 * the audit log. Print gives a clean copy of this summary.
 */
export async function Reports({ staff, s, m, sp }: { staff: Staff; s: Scope; m: Metrics; sp: SP }) {
  const rows = await serviceSummary(s);
  const g = scopeParams(sp);
  const anyFees = rows.some((r) => r.fees != null);
  const tot = rows.reduce((a, r) => ({ n: a.n + r.n, gross: a.gross + r.gross, refunds: a.refunds + r.refunds, fees: a.fees + (r.fees ?? 0), net: a.net + r.net, earnings: a.earnings + r.earnings }), { n: 0, gross: 0, refunds: 0, fees: 0, net: 0, earnings: 0 });
  const exp = can(staff, "finance.export");
  return (
    <>
      <section className="panel">
        <div className="panel-h"><div><h2>Service summary</h2><span className="small muted">{s.per.label} · {s.per.from} to {s.per.to} · {s.per.tz.replace("_", " ")} · {s.cur.toUpperCase()}</span></div>
          <span className="row-actions no-print"><PrintButton />{exp && <a className="btn-a" href={link(`${BASE}export/`, { ...g, report: "summary" })}><Icon name="upload" size={18} /> Export CSV</a>}</span></div>
        {rows.length === 0 ? <div className="empty"><b>No {s.cur.toUpperCase()} activity in {s.per.label.toLowerCase()}.</b></div> : (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>Service</th><th className="num">Charges</th><th className="num">Gross sales</th><th className="num">Refunds</th><th className="num">Processor fees</th><th className="num">Net receipts</th><th className="num">Platform earnings</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.service}><td>{SERVICES[r.service]}</td><td className="num">{r.n}</td><td className="num">{money(r.gross, s.cur)}</td><td className="num">{money(r.refunds, s.cur)}</td>
                  <td className="num">{r.fees == null ? <span className="muted">Not reported</span> : money(r.fees, s.cur)}</td><td className="num">{money(r.net, s.cur)}</td>
                  <td className="num">{money(r.earnings, s.cur)}{r.unknown > 0 && <span className="sub">{r.unknown} with unknown split, left out</span>}</td></tr>
              ))}
              <tr><td><b>Total</b></td><td className="num"><b>{tot.n}</b></td><td className="num"><b>{money(tot.gross, s.cur)}</b></td><td className="num"><b>{money(tot.refunds, s.cur)}</b></td>
                <td className="num"><b>{anyFees ? money(tot.fees, s.cur) : "Not reported"}</b>{anyFees && rows.some((r) => r.fees == null) && <span className="sub">Partial: some services not reported</span>}</td><td className="num"><b>{money(tot.net, s.cur)}</b></td><td className="num"><b>{money(tot.earnings, s.cur)}</b></td></tr>
            </tbody>
          </table></div>
        )}
        {(tot.gross !== m.gross || tot.refunds !== m.refunds) && <p className="small t-warn">These totals differ from the summary cards. Refresh the page; if it persists, report it.</p>}
        <dl className="kv small" style={{ marginTop: 12 }}>
          <dt>Gross sales</dt><dd>Confirmed customer charges in the period, before refunds. Includes provider and organizer funds on gig bookings and tickets.</dd>
          <dt>Refunds</dt><dd>Refunds the processor confirmed in the period, from Finance, Gigs and Events.</dd>
          <dt>Processor fees</dt><dd>Fees the processor reported. Shown as not reported (never zero) until Stripe is synced.</dd>
          <dt>Net receipts</dt><dd>Gross sales minus refunds minus reported fees. Not profit, available bank balance or platform revenue.</dd>
          <dt>Platform earnings</dt><dd>Direct service income plus the platform fee on marketplace payments, from each booking or order&apos;s own fee snapshot. Before refunds and fees.</dd>
          <dt>Currency</dt><dd>One currency at a time. Amounts in different currencies are never added together.</dd>
        </dl>
      </section>
      <section className="panel no-print" style={{ marginTop: 20 }}>
        <div className="panel-h"><h2>Exports</h2><span className="small muted">CSV · {s.per.label.toLowerCase()} · {s.cur.toUpperCase()} · each download is recorded in the audit log</span></div>
        {!exp && <p className="small muted">Exports need the Finance export permission. Ask an owner to add it in Settings.</p>}
        <ul className="list">{REPORTS.map(([k, l, d]) => (
          <li key={k}><span className="ico"><Icon name="file" size={18} /></span><span className="grow"><b>{l}</b><span>{d}</span></span>
            {exp ? <a className="btn-a ghost sm" href={link(`${BASE}export/`, { ...g, report: k })}>Download CSV</a> : <span className="muted small">No permission</span>}</li>
        ))}</ul>
      </section>
    </>
  );
}
