import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { money } from "@/lib/admin/format";
import { link } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { BASE, SERVICES, PROCESSOR_NOTE, TXN_COLS, TXN_FROM, byService, attention, scopeParams, type Scope, type Metrics, type Txn } from "@/lib/admin/finance";
import { TxnTable, TxnPanel } from "./transactions";

type SP = Record<string, string | undefined>;

export async function Overview({ staff, s, m, sp, open, here, close }: { staff: Staff; s: Scope; m: Metrics; sp: SP; open: string | null; here: string; close: string }) {
  const measure = sp.measure === "earnings" ? "earnings" : "collections";
  const [rows, attn] = await Promise.all([byService(s, measure), attention(sp)]);
  const total = rows.reduce((a, r) => a + r.amount, 0);
  const max = Math.max(1, ...rows.map((r) => r.amount));
  const g = scopeParams(sp);
  const counted = attn.filter((a) => a.count != null).reduce((x, a) => x + (a.count ?? 0), 0);
  const showTx = can(staff, "finance.transactions");
  const recent = showTx ? ((await sql`select ${TXN_COLS} from ${TXN_FROM} where f.currency = ${s.cur} order by coalesce(f.paid_at, f.created_at) desc, f.id desc limit 5`) as Txn[]) : [];
  const shades = ["#1F5F3F", "#3E8E5A", "#57A06E", "#73B386", "#94C7A2", "#B5D9BE", "#CFE6D4", "#E1EFE4"];

  return (
    <>
      <div className="fin-2">
        <section className="panel">
          <div className="panel-h"><div><h2>{measure === "earnings" ? "Platform earnings by service" : "Collections by service"}</h2>
            <span className="small muted">{measure === "earnings" ? "Direct service income plus marketplace fees" : "Confirmed customer charges, before refunds"} · {s.cur.toUpperCase()}</span></div>
            <b>Total: {money(total, s.cur)}</b></div>
          <nav className="seg" aria-label="Measure" style={{ marginLeft: 0, marginBottom: 12 }}>
            <a href={link(BASE, sp, { measure: undefined })} aria-current={measure === "collections" ? "page" : undefined}>Collections</a>
            <a href={link(BASE, sp, { measure: "earnings" })} aria-current={measure === "earnings" ? "page" : undefined}>Platform earnings</a>
          </nav>
          {rows.length === 0 ? <div className="empty"><b>No confirmed {s.cur.toUpperCase()} charges in {s.per.label.toLowerCase()}.</b>Change the period or currency above.</div> : (
            <div className="fin-bars" role="table" aria-label="By service">{rows.map((r, i) => [
              <a key={r.service + "l"} href={link(BASE, g, { tab: "transactions", svc: r.service })}>{SERVICES[r.service]}</a>,
              <span key={r.service + "b"} className="bar" aria-hidden><i style={{ width: `${(r.amount / max) * 100}%`, background: shades[Math.min(i, shades.length - 1)] }} /></span>,
              <b key={r.service + "v"} className="num">{money(r.amount, s.cur)}{measure === "earnings" && r.unknown > 0 && <span className="info-tip" title={`${r.unknown} marketplace payment(s) without a linked booking or order: platform fee unknown, left out`}>!</span>}</b>,
              <span key={r.service + "p"} className="pct">{total ? `${((r.amount / total) * 100).toFixed(1)}%` : "—"}</span>,
            ])}</div>
          )}
          {measure === "collections" && m.gross > 0 && <p className="small muted" style={{ marginTop: 12 }}>Platform earnings in this period: <b>{money(m.earnings, s.cur)}</b>{m.unknownSplit > 0 && <> · {m.unknownSplit} marketplace payment{m.unknownSplit === 1 ? "" : "s"} ({money(m.unknownSplitAmount, s.cur)}) have no linked booking or order, so their split is unknown and left out</>}.</p>}
        </section>
        <section className="panel">
          <div className="panel-h"><h2>Needs attention {counted > 0 && <span className="pill bad">{counted}</span>}</h2></div>
          <ul className="attn">{attn.map((a) => (
            <li key={a.key}><Icon name={a.severity === "high" ? "alert" : a.severity === "unknown" ? "clock" : "flag"} size={18} />
              <span><b>{a.label}</b><span>{a.detail}</span></span><a href={a.href} aria-label={`Open: ${a.label}`}><Icon name="arrow" size={16} /></a></li>
          ))}</ul>
          <div className="fin-settle"><span><b>Next processor settlement</b><span className="small muted" style={{ display: "block" }}>Bank deposits and settlement dates come from Stripe</span></span>
            <span style={{ textAlign: "right" }}><b className="muted">Not connected</b><span className="small muted" style={{ display: "block" }}>No estimate shown</span></span></div>
        </section>
      </div>
      {showTx && (
        <div className={open ? "split" : ""}>
          <section className="panel">
            <div className="panel-h"><h2>Recent transactions</h2><a href={link(BASE, g, { tab: "transactions" })}>View all transactions →</a></div>
            {recent.length === 0 ? <div className="empty"><b>No {s.cur.toUpperCase()} transactions yet.</b></div> : <TxnTable rows={recent} sp={sp} open={open} compact />}
          </section>
          {open && <TxnPanel staff={staff} id={open} here={here} close={close} />}
        </div>
      )}
      <p className="small muted" style={{ marginTop: 12 }}>{PROCESSOR_NOTE}</p>
    </>
  );
}
