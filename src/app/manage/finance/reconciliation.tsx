import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { money, when, day, ago } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { BASE, PER, CATEGORY, EX_STATUS, NEEDS_PROCESSOR, PROCESSOR_NOTE, scopeParams } from "@/lib/admin/finance";
import { runReconciliation, updateException } from "./actions";
import { Pill } from "./transactions";

type SP = Record<string, string | undefined>;
type Run = { id: number; ran_at: string; ran_by_name: string | null; period_from: string | null; period_to: string | null; matched: number; unmatched: number; failures: number;
  sources: { compared?: string[]; not_available?: string[] }; summary: Record<string, { count: number; amounts: Record<string, number> }> };
type Ex = { key: string; category: string; severity: string; payment_id: number | null; source_type: string; source_id: string; internal: Record<string, unknown>; external: Record<string, unknown>;
  amount_minor: number | null; currency: string; detail: string; status: string; owner_id: string | null; owner: string | null; explanation: string; resolution: string; resolver: string | null;
  resolved_at: string | null; first_seen: string; last_seen: string; version: number };
const XS: [string, string][] = [["open", "Open"], ["investigating", "Investigating"], ["resolved", "Resolved"], ["cleared", "No longer detected"], ["all", "All"]];

export async function Reconciliation({ staff, sp, here, open }: { staff: Staff; sp: SP; here: string; open: string | null }) {
  const xs = XS.some(([k]) => k === sp.ex) ? sp.ex! : "open";
  const cat = sp.cat && sp.cat in CATEGORY ? sp.cat : "";
  const page = pageNum(sp.page);
  const [run] = (await sql`select r.*, u.name ran_by_name from finance_recon_runs r left join "user" u on u.id = r.ran_by order by r.ran_at desc limit 1`) as Run[];
  const runs = (await sql`select r.id, r.ran_at, r.matched, r.unmatched, u.name ran_by_name from finance_recon_runs r left join "user" u on u.id = r.ran_by order by r.ran_at desc limit 5`) as Run[];
  const where = sql`(${xs} = 'all' or e.status = ${xs} or (${xs} = 'open' and e.status = 'investigating')) and (${cat} = '' or e.category = ${cat})`;
  const n = ((await sql`select count(*)::int n from finance_exceptions e where ${where}`) as { n: number }[])[0]?.n ?? 0;
  const rows = (await sql`select e.*, o.name owner from finance_exceptions e left join "user" o on o.id = e.owner_id where ${where}
    order by case e.severity when 'high' then 0 when 'medium' then 1 else 2 end, e.first_seen asc limit ${PER} offset ${(page - 1) * PER}`) as Ex[];
  const cats = (await sql`select category, count(*)::int n from finance_exceptions where status in ('open','investigating') group by category`) as { category: string; n: number }[];
  const catN = Object.fromEntries(cats.map((c) => [c.category, c.n]));

  return (
    <section className="panel">
      <div className="panel-h"><h2>Reconciliation</h2>
        {can(staff, "finance.reconcile") && <form action={runReconciliation}><input type="hidden" name="return" value={link(BASE, scopeParams(sp), { tab: "reconciliation" })} /><button className="btn-a sm"><Icon name="refresh" size={14} /> Run reconciliation now</button></form>}</div>
      {!run ? <div className="banner info small"><Icon name="clock" size={16} /> <span>Reconciliation has never run, so unmatched payments aren&apos;t counted yet. Run it to compare internal payments with bookings, ticket orders, refunds and payout records.</span></div> : (
        <div className="figs" style={{ marginBottom: 12 }}>
          <div><span><span className="v">{run.matched}</span><span className="l">Matched</span><span className="s">Paid records with no exception</span></span></div>
          <div><span><span className="v">{run.unmatched}</span><span className="l">Exceptions found</span><span className="s">In run #{run.id}</span></span></div>
          <div><span><span className="v">{ago(run.ran_at)}</span><span className="l">Last run</span><span className="s">{when(run.ran_at)} by {run.ran_by_name ?? "—"}</span></span></div>
          <div><span><span className="v">{run.period_from ? day(run.period_from) : "—"}</span><span className="l">Records from</span><span className="s">to {run.period_to ? day(run.period_to) : "—"}</span></span></div>
        </div>
      )}
      <div className="grid g2" style={{ gap: 12, marginBottom: 12 }}>
        <div><b className="small">Compared</b><p className="small muted" style={{ margin: "4px 0" }}>{(run?.sources.compared ?? ["Internal payments", "Gig bookings", "Ticket orders", "Refund requests", "Provider payout records"]).join(" · ")}</p></div>
        <div><b className="small">Not available yet</b><p className="small muted" style={{ margin: "4px 0" }}>{(run?.sources.not_available ?? ["Stripe payments and balance transactions", "Processor fees", "Processor settlements and bank deposits", "Paystack transactions"]).join(" · ")}. Checks that need them ({NEEDS_PROCESSOR.map((c) => CATEGORY[c]!.toLowerCase()).join("; ")}) don&apos;t run.</p></div>
      </div>
      <nav className="seg" aria-label="Exception status" style={{ marginLeft: 0, marginBottom: 10 }}>{XS.map(([k, l]) => <a key={k} href={link(BASE, sp, { ex: k, page: undefined, x: undefined })} aria-current={xs === k ? "page" : undefined}>{l}</a>)}</nav>
      <form method="get" className="filters" data-auto>
        {Object.entries({ ...scopeParams(sp), tab: "reconciliation", ex: xs }).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
        <select name="cat" defaultValue={cat} aria-label="Category"><option value="">All categories</option>{Object.entries(CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}{catN[k] ? ` (${catN[k]} open)` : NEEDS_PROCESSOR.includes(k) ? " (not checked)" : ""}</option>)}</select>
        <button className="btn-a ghost">Apply</button>
      </form>
      {rows.length === 0 ? <div className="empty"><b>{run ? (xs === "open" ? "No open exceptions from the checks that ran." : "Nothing here.") : "No exceptions yet."}</b>{run ? "Processor-side checks aren't included until Stripe is connected." : ""}</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Exception</th><th className="num">Difference</th><th>Status</th><th>Owner</th><th>Age</th></tr></thead>
          <tbody>{rows.map((e) => (
            <tr key={e.key} className={open === e.key ? "sel" : undefined}>
              <td><a className="ttl" href={link(BASE, sp, { x: e.key })} data-open>{CATEGORY[e.category]}</a><span className="sub">{e.detail}</span></td>
              <td className="num">{e.amount_minor == null ? "—" : money(e.amount_minor, e.currency)}</td>
              <td><Pill m={EX_STATUS} k={e.status} /> {e.severity === "high" && e.status !== "resolved" && <span className="pill bad">High</span>}</td>
              <td>{e.owner ?? <span className="muted">Unassigned</span>}</td>
              <td className="nowrap">{ago(e.first_seen)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <div className="pager"><span>Page {page} of {Math.max(1, Math.ceil(n / PER))} · {n} exception{n === 1 ? "" : "s"}</span>
        {page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}
        {page * PER < n && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}
        {can(staff, "finance.export") && <a className="btn-a ghost sm" href={link(`${BASE}export/`, { report: "exceptions", ex: xs, cat: cat || undefined })}><Icon name="upload" size={14} /> Export exceptions</a>}</div>
      {runs.length > 1 && <><h3>Recent runs</h3><ul className="list">{runs.map((r) => <li key={r.id}><span className="grow"><b>Run #{r.id}</b><span>{when(r.ran_at)} · {r.ran_by_name ?? "—"}</span></span><span className="small">{r.matched} matched · {r.unmatched} exceptions</span></li>)}</ul></>}
      <p className="small muted">{PROCESSOR_NOTE} Exceptions are never written off automatically and no amounts are changed: each one is explained and resolved by a person.</p>
    </section>
  );
}

const Facts = ({ o }: { o: Record<string, unknown> }) => {
  const e = Object.entries(o).filter(([, v]) => v !== null && v !== "");
  return e.length === 0 ? <p className="small muted">Not available from a connected source.</p> : (
    <dl className="kv">{e.map(([k, v]) => [<dt key={k + "k"}>{k.replace(/_/g, " ")}</dt>, <dd key={k + "v"} className="small">{Array.isArray(v) ? v.join(", ") : String(v)}</dd>])}</dl>
  );
};

export async function ExceptionPanel({ staff, k, here, close }: { staff: Staff; k: string; here: string; close: string }) {
  const [e] = (await sql`select e.*, o.name owner, rv.name resolver from finance_exceptions e left join "user" o on o.id = e.owner_id left join "user" rv on rv.id = e.resolved_by where e.key = ${k}`) as Ex[];
  if (!e) return <aside className="panel drawer"><p>Exception not found.</p><a href={close}>Close</a></aside>;
  const edit = can(staff, "finance.reconcile");
  const H = () => <><input type="hidden" name="key" value={e.key} /><input type="hidden" name="version" value={e.version} /><input type="hidden" name="return" value={here} /></>;
  const live = e.status === "open" || e.status === "investigating";
  return (
    <aside className="panel drawer" aria-label="Exception">
      <div className="drawer-h"><div><div className="muted small">Reconciliation exception · first seen {day(e.first_seen)} · last detected {day(e.last_seen)}</div><h2>{CATEGORY[e.category]}</h2></div>
        <div className="x"><a href={close} aria-label="Close" data-close><Icon name="close" size={18} /></a></div></div>
      <div className="states"><Pill m={EX_STATUS} k={e.status} /><span className={`pill ${e.severity === "high" ? "bad" : e.severity === "medium" ? "warn" : "muted"}`}>{e.severity} severity</span>
        {e.amount_minor != null && <span className="pill muted">{money(e.amount_minor, e.currency)}</span>}</div>
      <p>{e.detail}</p>
      {e.payment_id && <p><a href={link(BASE, {}, { tab: "transactions", open: String(e.payment_id), range: "all", cur: e.currency || undefined })}>Open TXN-{e.payment_id}</a></p>}
      {e.source_type === "gig_booking" && <p><a href={`/manage/gigs/?open=${e.source_id}`}>Open booking GB-{e.source_id}</a></p>}
      <div className="fin-json">
        <div><h3>Internal record</h3><Facts o={e.internal} /></div>
        <div><h3>Processor or other source</h3><Facts o={e.external} /></div>
      </div>
      <dl className="kv"><dt>Owner</dt><dd>{e.owner ?? "Unassigned"}</dd>
        {e.explanation && <><dt>Explanation</dt><dd>{e.explanation}</dd></>}
        {e.resolution && <><dt>Resolution</dt><dd>{e.resolution}<span className="sub">{e.resolver} · {when(e.resolved_at)}</span></dd></>}</dl>
      {edit && <>
        <hr className="sep" />
        <form action={updateException} className="row-actions"><H />
          {e.owner_id !== staff.id ? <button className="btn-a ghost sm" name="op" value="assign">Assign to me</button> : <button className="btn-a ghost sm" name="op" value="unassign">Unassign</button>}
          {e.status === "open" && <button className="btn-a ghost sm" name="op" value="investigate">Mark investigating</button>}
        </form>
        <form action={updateException} style={{ marginTop: 10 }}><H />
          <div className="field"><label htmlFor="note">{live ? "Explanation or resolution" : "Why reopen"}</label><textarea id="note" name="note" rows={3} defaultValue={live ? e.explanation : ""} /></div>
          <div className="row-actions">
            {live ? <><button className="btn-a ghost sm" name="op" value="explain">Save explanation</button><button className="btn-a sm" name="op" value="resolve">Resolve</button></>
              : <button className="btn-a ghost sm" name="op" value="reopen">Reopen</button>}
          </div>
          <p className="small muted">Resolving records what was done (for example, a duplicate refunded in Stripe or a booking corrected in WordPress). It doesn&apos;t change any amount.</p>
        </form>
      </>}
      <h3 style={{ marginTop: 14 }}>Activity</h3>
      <RecordTimeline type="finance_exception" id={e.key} />
    </aside>
  );
}
