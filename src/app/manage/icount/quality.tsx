import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { when, day, ago } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { BASE, PER, CATEGORY, CASE_STATE, DISPOSITION, ref, unref, countryName } from "@/lib/admin/icount";
import { audit } from "@/lib/admin/audit";
import { decideCase } from "./actions";
import { Pill, Banner } from "./ui";

type SP = Record<string, string | undefined>;
type Case = { id: number; rule_key: string; rule_version: number; category: string; run_id: number | null; state: string; assignee: string | null; assignee_id: string | null; evidence: Record<string, unknown>;
  related_case: number | null; decision: string; decision_reason: string; decider: string | null; decided_at: string | null; created_at: string; version: number; disposition: string | null; survey_version: string | null; rule_name: string; behavior: string };

export async function Quality({ staff, sp, here }: { staff: Staff; sp: SP; here: string }) {
  const view = ["needs", "resolved", "incomplete", "runs"].includes(sp.view ?? "") ? sp.view! : "needs";
  const [k] = (await sql`select
      count(*) filter (where withdrawn_at is null and disposition = 'eligible')::int eligible,
      (select count(*)::int from icount.quality_cases where state <> 'resolved') open_cases,
      (select count(distinct response_id)::int from icount.quality_cases where state <> 'resolved') open_unique,
      (select count(*)::int from icount.quality_cases where state <> 'resolved' and category = 'possible_duplicate') dups,
      (select count(*)::int from icount.quality_cases where state <> 'resolved' and category = 'invalid_location') locs
    from icount.responses`) as Record<string, number>[];
  const [last] = (await sql`select id, status, checked, flagged_unique, completed_at, started_at from icount.quality_runs order by started_at desc limit 1`) as { id: number; status: string; checked: number | null; flagged_unique: number | null; completed_at: string | null; started_at: string }[];
  const open = unref(sp.case, "QR");
  return (
    <>
      <p className="small muted">{last ? <>Last run {last.id}: <b>{last.status}</b> · {last.status === "running" ? `started ${ago(last.started_at)}` : `completed ${when(last.completed_at)}`}</> : "No quality check has run yet. Run one to build the review queue."}</p>
      <Banner title="Privacy-preserving review">Quality records show validation signals, never member identities or full survey answers.</Banner>
      <section className="grid g4">
        <div className="panel kpi"><span className="ico"><Icon name="layers" /></span><span><span className="lbl">Eligible responses</span><span className="val">{k!.eligible}</span><span className="sub">Included in internal aggregates (responses)</span></span></div>
        <a className="panel kpi" href={link(BASE, {}, { tab: "quality" })}><span className="ico"><Icon name="flag" /></span><span><span className="lbl">Open quality reviews</span><span className="val">{k!.open_cases}</span><span className="sub">Cases · {k!.open_unique} unique responses · {k!.dups} duplicate signals · {k!.locs} location flags</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { tab: "quality", view: "incomplete" })}><span className="ico"><Icon name="file" /></span><span><span className="lbl">Incomplete submissions</span><span className="val">Not retained</span><span className="sub">The form stores completed submissions only</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { tab: "quality", view: "runs" })}><span className="ico"><Icon name="check" /></span><span><span className="lbl">Responses checked</span><span className="val">{last?.checked ?? "—"}</span><span className="sub">{last ? `Run ${last.id} · ${last.flagged_unique ?? 0} unique responses flagged` : "No run yet"}</span></span></a>
      </section>
      <div className={open && view !== "runs" && view !== "incomplete" ? "split" : ""} style={{ marginTop: 20 }}>
        <section className="panel">
          <div className="panel-h"><h2>Quality review queue <span className="pill bad">{k!.open_cases}</span></h2></div>
          <nav className="seg" aria-label="Queue view" style={{ marginLeft: 0, marginBottom: 10 }}>{[["needs", `Needs review (${k!.open_cases})`], ["resolved", "Resolved"], ["incomplete", "Incomplete"], ["runs", "Check runs"]].map(([kk, l]) => <a key={kk} href={link(BASE, { tab: "quality" }, { view: kk })} aria-current={view === kk ? "page" : undefined}>{l}</a>)}</nav>
          {view === "runs" ? <Runs /> : view === "incomplete" ? (
            <div className="empty"><b>No incomplete submissions are retained.</b>The iCount form (WordPress Snippet 17) saves a response only when it&apos;s submitted complete; partially filled forms are never stored. There is no resume-survey feature and no way to contact participants from here.</div>
          ) : <Queue staff={staff} sp={sp} view={view} open={open} />}
        </section>
        {open && view !== "runs" && view !== "incomplete" && <CasePanel staff={staff} id={open} sp={sp} here={here} />}
      </div>
      <p className="small muted"><Icon name="alert" size={14} /> Flags indicate review needs; they don&apos;t prove duplicate participation or any wrongdoing.</p>
    </>
  );
}

async function Queue({ staff, sp, view, open }: { staff: Staff; sp: SP; view: string; open: number | null }) {
  const page = pageNum(sp.page);
  const q = unref(sp.q, "QR");
  const cat = sp.cat && sp.cat in CATEGORY ? sp.cat : "";
  const st = sp.st && sp.st in CASE_STATE ? sp.st : "";
  const inc = sp.inc && sp.inc in DISPOSITION ? sp.inc : "";
  const who = ["me", "none"].includes(sp.who ?? "") ? sp.who! : "";
  const run = Number(sp.run) || null;
  const where = sql`(${view} = 'resolved') = (c.state = 'resolved') and (${q}::bigint is null or c.id = ${q}) and (${cat} = '' or c.category = ${cat}) and (${st} = '' or c.state = ${st})
    and (${inc} = '' or coalesce(r.disposition, 'removed') = ${inc}) and (${who} = '' or (${who} = 'me' and c.assignee_id = ${staff.id}) or (${who} = 'none' and c.assignee_id is null))
    and (${run}::bigint is null or c.run_id = ${run})`;
  const n = ((await sql`select count(*)::int n from icount.quality_cases c left join icount.responses r on r.id = c.response_id where ${where}`) as { n: number }[])[0]?.n ?? 0;
  const rows = (await sql`select c.id, c.category, c.state, c.created_at, coalesce(r.disposition, 'removed') disposition, r.survey_version, u.name assignee
    from icount.quality_cases c left join icount.responses r on r.id = c.response_id left join "user" u on u.id = c.assignee_id
    where ${where} order by c.created_at asc, c.id asc limit ${PER} offset ${(page - 1) * PER}`) as { id: number; category: string; state: string; created_at: string; disposition: string; survey_version: string | null; assignee: string | null }[];
  return (
    <>
      <form method="get" className="filters" data-auto>
        <input type="hidden" name="tab" value="quality" /><input type="hidden" name="view" value={view} />
        <input name="q" defaultValue={sp.q ?? ""} placeholder="Search quality reference (QR-…)" aria-label="Case reference" />
        <select name="cat" defaultValue={cat} aria-label="Flag category"><option value="">All flags</option>{Object.entries(CATEGORY).map(([kk, v]) => <option key={kk} value={kk}>{v}</option>)}</select>
        <select name="st" defaultValue={st} aria-label="Review state"><option value="">All states</option>{Object.entries(CASE_STATE).map(([kk, v]) => <option key={kk} value={kk}>{v[0]}</option>)}</select>
        <select name="inc" defaultValue={inc} aria-label="Inclusion state"><option value="">Any inclusion</option>{Object.entries(DISPOSITION).map(([kk, v]) => <option key={kk} value={kk}>{v[0]}</option>)}</select>
        <select name="who" defaultValue={who} aria-label="Reviewer"><option value="">Any reviewer</option><option value="me">Assigned to me</option><option value="none">Unassigned</option></select>
        <input name="run" defaultValue={sp.run ?? ""} placeholder="Run" aria-label="Check run" style={{ width: 80 }} />
        <button className="btn-a ghost">Apply</button>
      </form>
      {rows.length === 0 ? <div className="empty"><b>{view === "resolved" ? "No resolved cases match." : "No quality cases need review."}</b>{view !== "resolved" ? "Run quality checks to look for new issues." : ""}</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Quality ref</th><th>Flag</th><th>Survey</th><th>Review state</th><th>Aggregate use</th><th className="wide-only">Reviewer</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id} className={open === r.id ? "sel" : undefined}>
              <td><a className="ttl" href={link(BASE, sp, { case: ref.case(r.id) })} data-open>{ref.case(r.id)}</a><span className="sub">{day(r.created_at)}</span></td>
              <td>{CATEGORY[r.category]}</td><td>{r.survey_version ?? "—"}</td><td><Pill m={CASE_STATE} k={r.state} /></td><td><Pill m={DISPOSITION} k={r.disposition} /></td>
              <td className="wide-only">{r.assignee ?? <span className="muted">Unassigned</span>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <div className="pager"><span>Showing {rows.length ? (page - 1) * PER + 1 : 0}–{(page - 1) * PER + rows.length} of {n}</span>
        {page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}
        {page * PER < n && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}</div>
    </>
  );
}

async function Runs() {
  const runs = (await sql`select r.*, u.name by_name from icount.quality_runs r left join "user" u on u.id = r.started_by order by r.started_at desc limit 25`) as { id: number; status: string; started_at: string; completed_at: string | null; rules: Record<string, number>; scope: string; checked: number | null; flagged_unique: number | null; cases_created: number | null; cases_existing: number | null; failure: string; by_name: string | null }[];
  if (!runs.length) return <div className="empty"><b>No check runs yet.</b></div>;
  return (
    <div className="tbl-wrap"><table className="tbl">
      <thead><tr><th>Run</th><th>Started / completed</th><th>Rules</th><th className="num">Checked</th><th className="num">Unique flagged</th><th className="num">New cases</th><th>Result</th></tr></thead>
      <tbody>{runs.map((r) => (
        <tr key={r.id}><td><a href={link(BASE, {}, { tab: "quality", run: String(r.id) })}>#{r.id}</a><span className="sub">{r.scope} · {r.by_name ?? "scheduler"}</span></td>
          <td className="small">{when(r.started_at)}<span className="sub">{r.completed_at ? when(r.completed_at) : "—"}</span></td>
          <td className="small">{Object.entries(r.rules).map(([kk, v]) => `${kk} v${v}`).join(", ") || "—"}</td>
          <td className="num">{r.checked ?? "—"}</td><td className="num">{r.flagged_unique ?? "—"}</td><td className="num">{r.cases_created ?? "—"}{r.cases_existing ? <span className="sub">{r.cases_existing} already open</span> : null}</td>
          <td><span className={`pill ${r.status === "completed" ? "ok" : r.status === "failed" ? "bad" : "warn"}`}>{r.status}</span>{r.failure && <span className="sub t-bad">{r.failure}</span>}</td></tr>
      ))}</tbody>
    </table></div>
  );
}

async function CasePanel({ staff, id, sp, here }: { staff: Staff; id: number; sp: SP; here: string }) {
  const [c] = (await sql`select c.id, c.rule_key, c.rule_version, c.category, c.run_id, c.state, c.assignee_id, u.name assignee, c.evidence, c.related_case, c.decision, c.decision_reason, d.name decider, c.decided_at, c.created_at, c.version,
      coalesce(r.disposition, 'removed') disposition, r.survey_version, ru.name rule_name, ru.behavior
    from icount.quality_cases c left join icount.responses r on r.id = c.response_id left join "user" u on u.id = c.assignee_id left join "user" d on d.id = c.decided_by
    left join icount.rules ru on ru.key = c.rule_key and ru.version = c.rule_version where c.id = ${id}`) as Case[];
  const close = link(BASE, sp, { case: undefined });
  if (!c) return <aside className="panel drawer"><p>Case not found.</p><a href={close}>Close</a></aside>;
  const ct = ["summary", "checks", "activity"].includes(sp.ct ?? "") ? sp.ct! : "summary";
  const edit = can(staff, "icount.quality");
  const H = () => <><input type="hidden" name="case" value={c.id} /><input type="hidden" name="version" value={c.version} /><input type="hidden" name="return" value={here} /></>;
  const ev = c.evidence as { fields?: Record<string, string>; matched_fields?: string[]; time_gap?: string };
  const others = (await sql`select rule_key, category, state from icount.quality_cases where response_id = (select response_id from icount.quality_cases where id = ${id}) and id <> ${id}`) as { rule_key: string; category: string; state: string }[];
  // Restricted comparison: only for icount.evidence, only the compared fields, only for a duplicate pair.
  const cmp = c.category === "possible_duplicate" && c.related_case && can(staff, "icount.evidence")
    ? ((await sql`select q.id, r.live, r.city, r.roots, r.age, r.conn from icount.quality_cases q join icount.responses r on r.id = q.response_id where q.id in (${c.id}, ${c.related_case}) order by q.id`) as { id: number; live: string; city: string; roots: string; age: string; conn: string }[]) : null;
  if (cmp) await audit(staff, { action: "icount.evidence.view", type: "icount_case", id: ref.case(c.id), after: { fields: ["live", "city", "roots", "age", "conn"] } });
  return (
    <aside className="panel drawer" aria-label="Quality review">
      <div className="drawer-h"><div><div className="muted small">Quality review</div><h2>{ref.case(c.id)}</h2></div><div className="x"><a href={close} aria-label="Close" data-close><Icon name="close" size={18} /></a></div></div>
      <div className="states"><Pill m={CASE_STATE} k={c.state} /><span>Aggregate use <Pill m={DISPOSITION} k={c.disposition} /></span></div>
      <nav className="seg" style={{ marginLeft: 0 }}>{[["summary", "Summary"], ["checks", "Checks"], ["activity", "Activity"]].map(([kk, l]) => <a key={kk} href={link(BASE, sp, { ct: kk })} aria-current={ct === kk ? "page" : undefined}>{l}</a>)}</nav>
      {ct === "summary" && <>
        <h3 style={{ marginTop: 12 }}><Icon name="flag" size={16} /> {CATEGORY[c.category]}</h3>
        <p className="small muted">{c.category === "possible_duplicate" ? "A similarity rule flagged two submissions. No automatic exclusion has been applied." : c.behavior === "hold" ? "Held out of new aggregates until a reviewer decides." : "Flag only: still counted while under review."}</p>
        <dl className="kv">
          <dt>Rule</dt><dd>{c.rule_name} v{c.rule_version}</dd><dt>Check run</dt><dd>{c.run_id ? `#${c.run_id}` : "—"}</dd><dt>Survey version</dt><dd>{c.survey_version ?? "—"}</dd>
          <dt>Assigned reviewer</dt><dd>{c.assignee ?? "Unassigned"}</dd>{c.related_case && <><dt>Linked case</dt><dd><a href={link(BASE, sp, { case: ref.case(c.related_case) })}>{ref.case(c.related_case)}</a>{cmp ? " · restricted comparison below" : ""}</dd></>}
          {c.decision && <><dt>Decision</dt><dd>{c.decision.replace(/_/g, " ")}<span className="sub">{c.decider} · {when(c.decided_at)}</span></dd></>}
          {c.decision_reason && <><dt>Reason</dt><dd>{c.decision_reason}</dd></>}
        </dl>
        <div className="banner info small"><Icon name="shield" size={14} /> Identity and survey answers are hidden in this workspace.</div>
      </>}
      {ct === "checks" && <>
        <h3 style={{ marginTop: 12 }}>Validation signals</h3>
        <ul className="attn">
          {ev.fields && Object.entries(ev.fields).map(([f, p]) => <li key={f}><Icon name="alert" size={16} /><span><b>{f.replace(/_/g, " ")}</b><span>{p}</span></span><span className="pill warn">Triggered</span></li>)}
          {ev.matched_fields && <li><Icon name="alert" size={16} /><span><b>Similarity rule</b><span>Same {ev.matched_fields.join(", ")} · {ev.time_gap}</span></span><span className="pill warn">Triggered</span></li>}
          {others.map((o) => <li key={o.rule_key}><Icon name={o.state === "resolved" ? "check" : "flag"} size={16} /><span><b>{CATEGORY[o.category]}</b><span>Another case on the same response ({o.state})</span></span></li>)}
          {!others.length && <li><Icon name="check" size={16} /><span><b>Other rules</b><span>No other open flags on this response</span></span><span className="pill ok">Valid</span></li>}
        </ul>
        {cmp && <><h3>Restricted comparison</h3><p className="small muted">Shown because you hold the restricted comparison permission. Only the compared fields; no identity, contact or timestamps.</p>
          <table className="tbl small"><thead><tr><th>Field</th>{cmp.map((x) => <th key={x.id}>{ref.case(x.id)}</th>)}</tr></thead><tbody>
            {(["live", "city", "roots", "age", "conn"] as const).map((f) => <tr key={f}><td>{{ live: "Country", city: "City", roots: "Roots", age: "Age range", conn: "Connection" }[f]}</td>{cmp.map((x) => <td key={x.id}>{f === "live" ? countryName(x[f]) : x[f] || "—"}</td>)}</tr>)}</tbody></table></>}
      </>}
      {ct === "activity" && <RecordTimeline type="icount_case" id={ref.case(c.id)} />}
      {edit && <>
        <hr className="sep" />
        <form action={decideCase} className="row-actions"><H />
          {c.assignee_id !== staff.id ? <button className="btn-a ghost sm" name="op" value="assign">Assign to me</button> : <button className="btn-a ghost sm" name="op" value="unassign">Unassign</button>}
        </form>
        <form action={decideCase} style={{ marginTop: 10 }}><H />
          <div className="field"><label htmlFor="reason">Decision reason <span className="req">*</span></label><textarea id="reason" name="reason" rows={3} placeholder="Explain the evidence and decision…" required minLength={5} /></div>
          <div className="row-actions">{c.state !== "resolved" ? <>
            <button className="btn-a sm" name="op" value="keep">Keep eligible</button>
            <button className="btn-a wine sm" name="op" value="exclude">{c.category === "possible_duplicate" ? "Exclude duplicate" : "Exclude with reason"}</button>
            {c.state !== "escalated" && <button className="btn-a ghost sm" name="op" value="escalate">Escalate review</button>}
          </> : c.decision !== "source_removed" && <button className="btn-a ghost sm" name="op" value="reopen">Reopen for review</button>}</div>
          <p className="small muted">Decisions change inclusion only and are audited. No delete, export or identity merge. Draft releases are marked stale; a published release never changes.</p>
        </form>
      </>}
    </aside>
  );
}
