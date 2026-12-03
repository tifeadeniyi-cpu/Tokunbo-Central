import type { Metadata } from "next";
import { requireCap, can } from "@/lib/admin/permissions";
import { money } from "@/lib/admin/format";
import { Flash } from "@/lib/admin/work";
import { link } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { PRESETS } from "@/lib/admin/dashboard";
import { ZONES, zonedDay } from "@/lib/admin/tz";
import { BASE, scopeFrom, metrics, scopeParams } from "@/lib/admin/finance";
import { Overview } from "./overview";
import { Transactions, TxnPanel } from "./transactions";
import { Refunds } from "./refunds";
import { Payouts } from "./payouts";
import { Reconciliation, ExceptionPanel } from "./reconciliation";
import { Reports } from "./reports";

export const metadata: Metadata = { title: "Finance & Reports" };
type SP = Record<string, string | undefined>;
const TABS: [string, string, Parameters<typeof can>[1]][] = [
  ["overview", "Overview", "finance.view"], ["transactions", "Transactions", "finance.transactions"], ["refunds", "Refunds", "finance.transactions"],
  ["payouts", "Payouts", "payouts.view"], ["reconciliation", "Reconciliation", "finance.reconcile"], ["reports", "Reports", "finance.view"],
];

export default async function Finance({ searchParams }: { searchParams: Promise<SP> }) {
  const staff = await requireCap("finance.view", BASE);
  const sp = await searchParams;
  const tabs = TABS.filter(([, , cap]) => can(staff, cap));
  const tab = tabs.some(([k]) => k === sp.tab) ? sp.tab! : "overview";
  const s = await scopeFrom(sp);
  const m = await metrics(s);
  const g = scopeParams(sp);
  const open = sp.open && /^\d{1,12}$/.test(sp.open) && can(staff, "finance.transactions") && ["overview", "transactions"].includes(tab) ? sp.open : null;
  const ex = sp.x && tab === "reconciliation" ? sp.x.slice(0, 200) : null;
  const here = link(BASE, sp);
  const close = link(BASE, sp, { open: undefined, x: undefined });
  const cur = s.cur.toUpperCase();
  const label = `${s.per.label} · ${s.per.preset === "custom" ? `${s.per.from} to ${s.per.to}` : `${zonedDay(s.per.start, s.per.tz)} to ${zonedDay(new Date(s.per.end.getTime() - 1), s.per.tz)}`}`;
  const change = m.prev && m.prev.gross > 0 ? ((m.gross - m.prev.gross) / m.prev.gross) * 100 : null;

  return (
    <>
      <div className="adm-head">
        <div><h1>Finance &amp; Reports</h1><p>Track collections, review refunds and reconcile every payment.</p></div>
        <div className="actions">
          {can(staff, "finance.view") && <a className="btn-a wine" href={link(BASE, g, { tab: "reports" })}><Icon name="upload" size={18} /> Export report</a>}
          {can(staff, "finance.transactions") && <a className="btn-a" href={link(BASE, g, { tab: "transactions" })}><Icon name="layers" size={18} /> View transactions</a>}
        </div>
      </div>
      <form method="get" className="filters fin-scope" aria-label="Reporting period and currency" data-auto>
        <input type="hidden" name="tab" value={tab} />
        <select name="p" defaultValue={s.per.preset} aria-label="Date range">{Object.entries(PRESETS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <input type="date" name="from" defaultValue={s.per.from} aria-label="From (custom range)" />
        <input type="date" name="to" defaultValue={s.per.to} aria-label="To (custom range)" />
        <select name="tz" defaultValue={s.per.tz} aria-label="Reporting time zone">{ZONES.map((z) => <option key={z} value={z}>{z.replace("_", " ")}</option>)}</select>
        <select name="cur" defaultValue={s.cur} aria-label="Currency">{s.currencies.map((c) => <option key={c} value={c}>{c.toUpperCase()}</option>)}</select>
        <button className="btn-a ghost">Apply</button>
        <span className="small muted">{label} · {s.per.tz.replace("_", " ")} · one currency at a time, never converted</span>
      </form>
      <Flash ok={sp.ok} err={sp.err} />

      <section className="grid g4" aria-label="Finance summary">
        <a className="panel kpi" href={link(BASE, g, { tab: "transactions", pay: "paid" })}><span>
          <span className="lbl">Gross sales</span><span className="val">{money(m.gross, s.cur)}</span>
          <span className="sub">{m.grossN} confirmed charge{m.grossN === 1 ? "" : "s"} · before refunds</span>
          <span className="sub">{change == null ? "Too few charges to compare periods" : `${change >= 0 ? "▲" : "▼"} ${Math.abs(change).toFixed(1)}% vs previous period`}</span></span></a>
        <a className="panel kpi" href={link(BASE, g, { tab: "refunds", rv: "refunded" })}><span>
          <span className="lbl">Refunds</span><span className="val" style={{ color: m.refunds ? "var(--a-wine)" : undefined }}>{money(m.refunds, s.cur)}</span>
          <span className="sub">{m.refundsN} confirmed by the processor in this period</span></span></a>
        <a className="panel kpi" href={link(BASE, g, { tab: "reconciliation" })}><span>
          <span className="lbl">Processor fees</span><span className="val">{m.fees == null ? "Not reported" : money(m.fees, s.cur)}</span>
          <span className="sub">{m.fees == null ? "Stripe fees aren't synced to this app yet" : `Reported on ${m.feesReported} of ${m.grossN} charges`}</span></span></a>
        <div className="panel kpi"><span>
          <span className="lbl">Net receipts</span><span className="val">{money(m.net, s.cur)}</span>
          <span className="sub">{m.fees == null ? "Gross − refunds, before fees (not reported)" : m.feesReported < m.grossN ? `Gross − refunds − fees reported on ${m.feesReported} of ${m.grossN}` : "Gross − refunds − fees"}</span><span className="sub">Not profit or bank balance</span></span></div>
      </section>

      <nav className="tabs fin-tabs" aria-label="Finance sections">{tabs.map(([k, l]) => <a key={k} href={link(BASE, g, { tab: k })} aria-current={tab === k ? "page" : undefined}>{l}</a>)}</nav>

      {tab === "overview" && <Overview staff={staff} s={s} m={m} sp={sp} open={open} here={here} close={close} />}
      {tab === "transactions" && (
        <div className={open ? "split" : ""}>
          <Transactions s={s} sp={sp} open={open} />
          {open && <TxnPanel staff={staff} id={open} here={here} close={close} />}
        </div>
      )}
      {tab === "refunds" && <Refunds staff={staff} s={s} sp={sp} here={here} />}
      {tab === "payouts" && <Payouts s={s} sp={sp} />}
      {tab === "reconciliation" && (
        <div className={ex ? "split" : ""}>
          <Reconciliation staff={staff} sp={sp} here={here} open={ex} />
          {ex && <ExceptionPanel staff={staff} k={ex} here={here} close={close} />}
        </div>
      )}
      {tab === "reports" && <Reports staff={staff} s={s} m={m} sp={sp} />}
      <p className="small muted fin-foot">{cur} only · Gross sales and collections include provider and organizer funds on gig bookings and tickets; platform earnings are reported separately. Figures come from the records this app holds; nothing is estimated.</p>
    </>
  );
}
