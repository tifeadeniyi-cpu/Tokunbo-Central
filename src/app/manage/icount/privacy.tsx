import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { when, day } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { BASE, PER, VERIFY, PROCESS, PUBIMPACT, STAGES, ref, unref } from "@/lib/admin/icount";
import { recordWithdrawal, withdrawalAction, retentionAction } from "./actions";
import { Pill, Banner } from "./ui";

type SP = Record<string, string | undefined>;
type WD = { id: number; received_at: string; channel: string; verification: string; processing: string; publication: string; stages: Record<string, { state: string; at?: string; detail?: string }>;
  affected: number[]; assignee: string | null; assignee_id: string | null; reason: string; notes: string; completed_at: string | null; version: number };

export async function Privacy({ staff, sp, here }: { staff: Staff; sp: SP; here: string }) {
  if (!can(staff, "icount.withdrawals") && !can(staff, "icount.retention")) return <div className="panel empty"><b>The privacy workspace needs the iCount withdrawal or retention permission.</b>Ask the iCount privacy steward.</div>;
  const sub = ["requests", "retention", "activity"].includes(sp.sub ?? "") ? sp.sub! : can(staff, "icount.withdrawals") ? "requests" : "retention";
  const [k] = (await sql`select
      count(*) filter (where processing in ('awaiting_verification','ready','queued','retry'))::int open,
      count(*) filter (where processing = 'processing')::int processing,
      count(*) filter (where processing = 'completed' and completed_at >= date_trunc('month', now()))::int done_month,
      count(*) filter (where publication in ('review_needed','replacement_pending'))::int pub
    from icount.withdrawal_requests`) as Record<string, number>[];
  return (
    <>
      <Banner title="Restricted privacy workspace">Verify requests using withdrawal credentials. Member identities and survey answers stay hidden.</Banner>
      <section className="grid g4">
        <a className="panel kpi" href={link(BASE, { tab: "privacy" }, { proc: "open" })}><span className="ico"><Icon name="file" /></span><span><span className="lbl">Open requests</span><span className="val">{k!.open}</span><span className="sub">Awaiting verification, ready, queued or retry</span></span></a>
        <a className="panel kpi" href={link(BASE, { tab: "privacy" }, { proc: "processing" })}><span className="ico"><Icon name="refresh" /></span><span><span className="lbl">Processing</span><span className="val">{k!.processing}</span><span className="sub">Removal job running now</span></span></a>
        <a className="panel kpi" href={link(BASE, { tab: "privacy" }, { proc: "completed" })}><span className="ico"><Icon name="check" /></span><span><span className="lbl">Completed this month</span><span className="val">{k!.done_month}</span><span className="sub">Active-store removal confirmed</span></span></a>
        <a className="panel kpi" href={link(BASE, { tab: "privacy" }, { pub: "review_needed" })}><span className="ico"><Icon name="layers" /></span><span><span className="lbl">Publication updates</span><span className="val">{k!.pub}</span><span className="sub">Requests whose releases need review (can overlap the cards above)</span></span></a>
      </section>
      <nav className="seg" aria-label="Privacy views" style={{ margin: "16px 0 12px" }}>{[["requests", "Withdrawal requests"], ["retention", "Retention & deletion"], ["activity", "Privacy activity"]].map(([kk, l]) => <a key={kk} href={link(BASE, { tab: "privacy" }, { sub: kk })} aria-current={sub === kk ? "page" : undefined}>{l}</a>)}</nav>
      {sub === "requests" && can(staff, "icount.withdrawals") && <Requests staff={staff} sp={sp} here={here} />}
      {sub === "retention" && <Retention staff={staff} here={here} />}
      {sub === "activity" && <Activity />}
      <p className="small muted">No member-account lookup · no individual-answer export · completed removals can&apos;t be undone. Updating our releases can&apos;t recall copies already downloaded by others.</p>
    </>
  );
}

async function Requests({ staff, sp, here }: { staff: Staff; sp: SP; here: string }) {
  const open = unref(sp.wd, "WD");
  const page = pageNum(sp.page);
  const q = unref(sp.q, "WD");
  const ver = sp.ver && sp.ver in VERIFY ? sp.ver : "";
  const proc = sp.proc === "open" ? "open" : sp.proc && sp.proc in PROCESS ? sp.proc : "";
  const pub = sp.pub && sp.pub in PUBIMPACT ? sp.pub : "";
  const who = ["me", "none"].includes(sp.who ?? "") ? sp.who! : "";
  const where = sql`(${q}::bigint is null or w.id = ${q}) and (${ver} = '' or w.verification = ${ver})
    and (${proc} = '' or (${proc} = 'open' and w.processing in ('awaiting_verification','ready','queued','retry')) or w.processing = ${proc}) and (${pub} = '' or w.publication = ${pub})
    and (${who} = '' or (${who} = 'me' and w.assignee_id = ${staff.id}) or (${who} = 'none' and w.assignee_id is null))`;
  const n = ((await sql`select count(*)::int n from icount.withdrawal_requests w where ${where}`) as { n: number }[])[0]?.n ?? 0;
  const rows = (await sql`select w.id, w.received_at, w.verification, w.processing, w.publication, u.name assignee from icount.withdrawal_requests w left join "user" u on u.id = w.assignee_id
    where ${where} order by w.received_at desc limit ${PER} offset ${(page - 1) * PER}`) as WD[];
  return (
    <div className={open ? "split" : ""}>
      <div style={{ display: "grid", gap: 20 }}>
        <section className="panel">
          <div className="panel-h"><h2>Withdrawal requests</h2></div>
          <details className="menu" style={{ marginBottom: 10 }}><summary className="btn-a sm"><Icon name="plus" size={14} /> Record a withdrawal request</summary>
            <div className="menu-pop" style={{ minWidth: 320 }}><form action={recordWithdrawal} style={{ display: "grid", gap: 8 }} autoComplete="off">
              <input type="hidden" name="return" value={here} />
              <label className="small" htmlFor="cred">Withdrawal code the participant provided</label>
              <input id="cred" name="credential" type="password" autoComplete="off" spellCheck={false} placeholder="XXXXX-XXXXX" required />
              <button className="btn-a sm">Verify and record</button>
              <span className="small muted">Checked on the server, never stored, logged or shown again. No reason is asked of the participant. If they lost the code, record nothing and escalate: we don&apos;t look up responses by member.</span>
            </form></div></details>
          <form method="get" className="filters" data-auto>
            <input type="hidden" name="tab" value="privacy" />
            <input name="q" defaultValue={sp.q ?? ""} placeholder="Search request reference" aria-label="Request reference" />
            <select name="ver" defaultValue={ver} aria-label="Verification"><option value="">All verification</option>{Object.entries(VERIFY).map(([kk, v]) => <option key={kk} value={kk}>{v[0]}</option>)}</select>
            <select name="proc" defaultValue={proc} aria-label="Processing"><option value="">All processing</option><option value="open">Open</option>{Object.entries(PROCESS).map(([kk, v]) => <option key={kk} value={kk}>{v[0]}</option>)}</select>
            <select name="pub" defaultValue={pub} aria-label="Publication impact"><option value="">All publication states</option>{Object.entries(PUBIMPACT).map(([kk, v]) => <option key={kk} value={kk}>{v[0]}</option>)}</select>
            <select name="who" defaultValue={who} aria-label="Assignee"><option value="">Any assignee</option><option value="me">Mine</option><option value="none">Unassigned</option></select>
            <button className="btn-a ghost">Apply</button>
          </form>
          {rows.length === 0 ? <div className="empty"><b>No withdrawal requests{q || ver || proc || pub || who ? " match these filters" : ""}.</b>Participants withdraw on the WordPress iCount page, which deletes the response there; requests recorded here are escalations and removals from this app&apos;s copy.</div> : (
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>Request</th><th>Received</th><th>Verification</th><th>Processing</th><th>Publication</th><th className="wide-only">Assigned</th></tr></thead>
              <tbody>{rows.map((w) => (
                <tr key={w.id} className={open === w.id ? "sel" : undefined}>
                  <td><a className="ttl" href={link(BASE, sp, { wd: ref.wd(w.id) })} data-open>{ref.wd(w.id)}</a></td><td>{day(w.received_at)}</td>
                  <td><Pill m={VERIFY} k={w.verification} /></td><td><Pill m={PROCESS} k={w.processing} /></td><td><Pill m={PUBIMPACT} k={w.publication} /></td><td className="wide-only">{w.assignee ?? <span className="muted">—</span>}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
          <div className="pager"><span>Showing {rows.length} of {n} request{n === 1 ? "" : "s"}</span>
            {page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}
            {page * PER < n && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}</div>
        </section>
        <section className="panel">
          <h2>Removal coverage</h2>
          <ul className="list">
            <li><span className="ico"><Icon name="layers" size={18} /></span><span className="grow"><b>Active survey store</b><span>Excluded at once, then the response row is deleted</span></span></li>
            <li><span className="ico"><Icon name="chart" size={18} /></span><span className="grow"><b>Draft aggregates</b><span>Marked stale and rebuilt; checks must run again</span></span></li>
            <li><span className="ico"><Icon name="file" size={18} /></span><span className="grow"><b>Published snapshots</b><span>Reviewed, then replaced or removed. Immutable, so never edited in place</span></span></li>
            <li><span className="ico"><Icon name="history" size={18} /></span><span className="grow"><b>Backups</b><span>Age out on the configured schedule; a restore re-applies the deletion marker</span></span></li>
            <li><span className="ico"><Icon name="alert" size={18} /></span><span className="grow"><b>WordPress</b><span>Not reachable from this app. A withdrawal made on WordPress must also be removed here (see Retention)</span></span></li>
          </ul>
          <p className="small"><a href={link(BASE, { tab: "privacy" }, { sub: "retention" })}>View retention policy →</a></p>
        </section>
      </div>
      {open && <RequestPanel staff={staff} id={open} sp={sp} here={here} />}
    </div>
  );
}

async function RequestPanel({ staff, id, sp, here }: { staff: Staff; id: number; sp: SP; here: string }) {
  const [w] = (await sql`select w.id, w.received_at, w.channel, w.verification, w.processing, w.publication, w.stages, w.affected, w.assignee_id, u.name assignee, w.reason, w.notes, w.completed_at, w.version
    from icount.withdrawal_requests w left join "user" u on u.id = w.assignee_id where w.id = ${id}`) as WD[];
  const close = link(BASE, sp, { wd: undefined, wt: undefined });
  if (!w) return <aside className="panel drawer"><p>Request not found.</p><a href={close}>Close</a></aside>;
  const wt = ["overview", "processing", "activity"].includes(sp.wt ?? "") ? sp.wt! : "overview";
  const H = () => <><input type="hidden" name="wd" value={w.id} /><input type="hidden" name="version" value={w.version} /><input type="hidden" name="return" value={here} /></>;
  return (
    <aside className="panel drawer" aria-label="Withdrawal request">
      <div className="drawer-h"><div><div className="muted small">Withdrawal request</div><h2>{ref.wd(w.id)} <Pill m={VERIFY} k={w.verification} /></h2></div><div className="x"><a href={close} aria-label="Close" data-close><Icon name="close" size={18} /></a></div></div>
      <nav className="seg" style={{ marginLeft: 0 }}>{[["overview", "Overview"], ["processing", "Processing"], ["activity", "Activity"]].map(([kk, l]) => <a key={kk} href={link(BASE, sp, { wt: kk })} aria-current={wt === kk ? "page" : undefined}>{l}</a>)}</nav>
      {wt === "overview" && <>
        <dl className="kv" style={{ marginTop: 10 }}>
          <dt>Received</dt><dd>{when(w.received_at)} · {w.channel === "escalation" ? "escalation" : "form"}</dd>
          <dt>Verification</dt><dd>{w.verification === "verified" ? "Credential validated" : VERIFY[w.verification]?.[0]}</dd>
          <dt>Assigned</dt><dd>{w.assignee ?? "Unassigned"}</dd>
          <dt>Processing</dt><dd><Pill m={PROCESS} k={w.processing} /></dd>
          <dt>Publication</dt><dd><Pill m={PUBIMPACT} k={w.publication} />{w.affected.length > 0 && <span className="sub">{w.affected.length} release(s) identified (restricted)</span>}</dd>
          <dt>Reason</dt><dd>{w.reason}</dd>
          {w.notes && <><dt>Operational notes</dt><dd>{w.notes}</dd></>}
        </dl>
        <p className="small muted"><Icon name="alert" size={12} /> The credential was checked on the server. Its value is never displayed or logged here.</p>
      </>}
      {(wt === "overview" || wt === "processing") && <>
        <h3>Removal checklist</h3>
        <ol className="attn">{STAGES.map(([kk, l], i) => { const s = w.stages[kk]; return (
          <li key={kk}><span className="pill muted">{i + 1}</span><span><b>{l}</b>{wt === "processing" && s?.detail ? <span>{s.detail}{s.at ? ` · ${when(s.at)}` : ""}</span> : null}</span>
            <span className={`pill ${s?.state === "done" ? "ok" : s?.state === "failed" ? "bad" : s?.state === "not_applicable" ? "muted" : s?.state === "pending" ? "warn" : "muted"}`}>{s?.state === "done" ? "Done" : s?.state === "failed" ? "Failed" : s?.state === "not_applicable" ? "Not needed" : s?.state === "pending" ? "Required" : w.processing === "queued" ? "Queued" : "Not started"}</span></li>); })}</ol>
        {w.publication === "review_needed" && <div className="banner warn small"><Icon name="alert" size={16} /><span><b>{w.affected.length === 1 ? "1 public release needs review." : `${w.affected.length} public releases need review.`}</b> Check suppression and related totals before replacing published results. Don&apos;t compare before-and-after totals publicly: a change of one could reveal the participant. <a href={link(BASE, {}, { tab: "publication", sub: "published" })}>Open impact review →</a></span></div>}
      </>}
      {wt === "activity" && <RecordTimeline type="icount_withdrawal" id={ref.wd(w.id)} />}
      {can(staff, "icount.withdrawals") && <>
        <hr className="sep" />
        <div className="row-actions">
          {w.verification === "verified" && ["ready", "retry"].includes(w.processing) && <form action={withdrawalAction}><H /><button className="btn-a sm" name="op" value="process"><Icon name="check" size={14} /> {w.processing === "retry" ? "Retry incomplete stages" : "Process withdrawal"}</button></form>}
          {w.assignee_id !== staff.id && <form action={withdrawalAction}><H /><button className="btn-a ghost sm" name="op" value="assign">Assign to me</button></form>}
        </div>
        {w.publication === "review_needed" || w.publication === "replacement_pending" ? (
          <form action={withdrawalAction} style={{ display: "grid", gap: 6, marginTop: 10 }}><H /><input type="hidden" name="op" value="pub" />
            <input name="note" placeholder="Replacement release or removal (for example IC-PUB-004)" aria-label="Remediation note" />
            <span className="row-actions"><button className="btn-a ghost sm" name="to" value="replacement_pending">Replacement pending</button><button className="btn-a sm" name="to" value="updated">Releases updated</button></span></form>
        ) : null}
        <form action={withdrawalAction} style={{ display: "grid", gap: 6, marginTop: 10 }}><H />
          <textarea name="note" rows={2} placeholder="Operational note (no participant details)" aria-label="Operational note" />
          <span className="row-actions"><button className="btn-a ghost sm" name="op" value="note">Save note</button>{w.verification !== "verified" && <button className="btn-a ghost sm" name="op" value="escalate">Escalate</button>}</span></form>
        <p className="small muted">Processing status changes only after each stage confirms. Audit history keeps no survey answers or credentials.</p>
      </>}
    </aside>
  );
}

async function Retention({ staff, here }: { staff: Staff; here: string }) {
  const cfg = Object.fromEntries(((await sql`select key, (value #>> '{}') v from admin_settings where key like 'icount_%'`) as { key: string; v: string }[]).map((r) => [r.key, r.v]));
  const last = Object.fromEntries(((await sql`select distinct on (key) key, ran_at, outcome, removed from icount.retention_runs order by key, ran_at desc`) as { key: string; ran_at: string; outcome: string; removed: number }[]).map((r) => [r.key, r]));
  const [x] = (await sql`select (select count(*)::int from icount.responses where withdrawn_at is not null) pending_removal, (select count(*)::int from icount.deletion_markers) markers,
    (select count(*)::int from icount.verify_attempts) attempts, (select count(*)::int from icount.quality_cases where state = 'resolved') resolved_cases, (select count(*)::int from staging.wp_raw where kind in ('tbl:tc_icount','tbl:tc_icount_updates')) staging_rows`) as Record<string, number>[];
  const days = (k: string) => (cfg[k] ? `${cfg[k]} days` : "Not configured");
  const rows: [string, string, string, string, string, string, string][] = [
    ["Active response storage", "Count participation for aggregates", "Kept until the participant withdraws", "Withdrawal processing deletes the row", "icount.responses", "Per request", x!.pending_removal ? `${x!.pending_removal} withdrawn, removal pending` : "None"],
    ["Incomplete submissions", "None kept", "Not retained by the current form", "Never stored", "—", "—", "None"],
    ["Optional contact records", "Updates for participants who opted in", "Not in this app (WordPress tc_icount_updates, encrypted)", "Managed on WordPress; separate from responses", "WordPress", "Not connected", x!.staging_rows ? "Raw WordPress export rows still in staging (see below)" : "None"],
    ["Quality-case metadata", "Explain review decisions", days("icount_quality_meta_days"), "Manual review", "icount.quality_cases", "—", `${x!.resolved_cases} resolved cases`],
    ["Temporary job data", "Rate-limit credential checks", days("icount_job_data_days"), "Run below", "icount.verify_attempts", last.job_data ? when(last.job_data.ran_at) : "Never", `${x!.attempts} records`],
    ["Aggregate artifacts", "Public releases and their history", "Kept; superseded releases stay for the change log", "Remove public availability", "icount.snapshots", "—", "None"],
    ["Audit records", "Accountability", "Kept; append-only", "None (no answers or credentials stored)", "admin_audit", "—", "None"],
    ["Backups", "Disaster recovery", days("icount_backup_days"), "Provider expiry; deletion markers re-applied after a restore", "Neon point-in-time history", last.markers ? when(last.markers.ran_at) : "Never re-applied", `${x!.markers} deletion markers`],
  ];
  const edit = can(staff, "icount.retention");
  return (
    <section className="panel">
      <div className="panel-h"><h2>Retention &amp; deletion</h2></div>
      <div className="tbl-wrap"><table className="tbl small">
        <thead><tr><th>Data</th><th>Purpose</th><th>Retention rule</th><th>Deletion mechanism</th><th>Service</th><th>Last run</th><th>Exceptions</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i}>{i === 0 ? <b>{c}</b> : c}</td>)}</tr>)}</tbody>
      </table></div>
      {(x!.staging_rows ?? 0) > 0 && <div className="banner warn small" style={{ marginTop: 10 }}><Icon name="alert" size={16} /><span><b>The raw WordPress iCount export is still in the staging schema ({x!.staging_rows} rows, including withdrawal verifiers and encrypted contact emails).</b> It isn&apos;t read by any screen, but it&apos;s a second copy that withdrawals here don&apos;t reach. Deleting it needs the owner&apos;s go-ahead.</span></div>}
      <p className="small muted">Retention periods are read from settings and are never assumed. Deletion from backups isn&apos;t immediate.</p>
      {edit && <div className="grid g2" style={{ gap: 16, marginTop: 10 }}>
        <form action={retentionAction} style={{ display: "grid", gap: 6 }}><input type="hidden" name="return" value={here} /><input type="hidden" name="op" value="config" />
          <b className="small">Set a retention period</b>
          <select name="key" aria-label="Setting"><option value="icount_backup_days">Backups</option><option value="icount_job_data_days">Temporary job data</option><option value="icount_quality_meta_days">Quality-case metadata</option></select>
          <input name="days" type="number" min={1} max={3650} placeholder="Days" aria-label="Days" /><input name="reason" placeholder="Source or reason (logged)" aria-label="Reason" />
          <button className="btn-a ghost sm">Save setting</button></form>
        <div style={{ display: "grid", gap: 8, alignContent: "start" }}>
          <form action={retentionAction}><input type="hidden" name="return" value={here} /><button className="btn-a ghost sm" name="op" value="run_jobdata">Remove expired temporary data</button></form>
          <form action={retentionAction}><input type="hidden" name="return" value={here} /><button className="btn-a ghost sm" name="op" value="reapply" data-confirm="Re-apply deletion markers? Any restored response that was withdrawn is deleted again.">Re-apply deletion markers (after a restore)</button></form>
        </div>
      </div>}
    </section>
  );
}

async function Activity() {
  const rows = (await sql`select at, actor_label, action, object_id, reason from admin_audit where action like 'icount.%' order by at desc limit 60`) as { at: string; actor_label: string; action: string; object_id: string; reason: string }[];
  return (
    <section className="panel">
      <div className="panel-h"><h2>Privacy activity</h2><span className="small muted">All iCount actions: withdrawals, quality decisions, rules, publication, settings, exports</span></div>
      {rows.length === 0 ? <p className="muted">No iCount activity yet.</p> : (
        <div className="tbl-wrap"><table className="tbl small"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Reference</th><th>Reason</th></tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}><td className="nowrap">{when(r.at)}</td><td>{r.actor_label}</td><td>{r.action.replace(/^icount\./, "")}</td><td>{r.object_id}</td><td>{r.reason}</td></tr>)}</tbody></table></div>
      )}
    </section>
  );
}
