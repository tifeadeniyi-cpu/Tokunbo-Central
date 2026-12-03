import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { day, when, plain, dueLabel } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { FLAG_LABEL, PUB_LABEL, SAFETY_LABEL, ENT_LABEL, payLabel, locationLabel, type Job } from "@/lib/admin/jobs";
import { safetyDecision, appealReview } from "./actions";

type SP = Record<string, string | undefined>;
const BASE = "/manage/jobs/";
const PER = 25;
const STATUS: Record<string, [string, string]> = { open: ["Open", "warn"], escalated: ["Escalated", "bad"], approved: ["Approved", "ok"], changes_requested: ["Changes requested", "warn"], rejected: ["Rejected", "muted"] };
const Pill = ({ v }: { v: [string, string] }) => <span className={`pill ${v[1]}`}>{v[0]}</span>;

/** Due time: the admin_work override, else the 'job' service commitment from Settings when it's switched on. */
const DUE = () => sql`coalesce(w.due_at, case when sl.active then admin_due(s.received_at, sl.hours) end)`;

export async function SafetyQueue({ sp, staff }: { sp: SP; staff: Staff }) {
  void staff;
  const page = pageNum(sp.page);
  const st = STATUS[sp.status ?? ""] ? sp.status! : sp.status === "all" ? "all" : "";
  const flag = FLAG_LABEL[sp.flag ?? ""] ? sp.flag! : "";
  const job = /^\d{1,12}$/.test(sp.job ?? "") ? sp.job! : "";
  const rows = (await sql`select s.id, s.job_id, s.flags, s.source, s.status, s.received_at, j.title, j.company_name, j.hiring_entity, e.name employer,
      coalesce(w.priority, 'normal') priority, a.name assignee, ${DUE()} due_at
    from job_safety_reviews s join jobs j on j.id = s.job_id left join "user" e on e.id = j.employer_user_id
    left join admin_work w on w.object_type = 'job' and w.object_id = s.id::text left join "user" a on a.id = w.assignee_id left join admin_sla sl on sl.type = 'job'
    where (${st} = 'all' or (${st} = '' and s.status in ('open','escalated')) or s.status = ${st}) and (${flag} = '' or ${flag} = any(s.flags)) and (${job} = '' or s.job_id::text = ${job})
    order by (s.status = 'escalated') desc, ${DUE()} asc nulls last, s.received_at limit ${PER + 1} offset ${(page - 1) * PER}`) as { id: number; job_id: number; flags: string[]; source: string; status: string; received_at: string; title: string; company_name: string; hiring_entity: string; employer: string | null; priority: string; assignee: string | null; due_at: string | null }[];
  const shown = rows.slice(0, PER);
  return (
    <>
      <p className="small muted">Automated flags are review signals, not decisions. These reviews also appear in the <a href="/manage/inbox/?type=job">Approval Inbox</a> (assign, prioritise and escalate there). Payment never skips a hold.</p>
      <form className="filters" method="get">
        <input type="hidden" name="tab" value="safety" />
        <select name="status" defaultValue={st} aria-label="Review status"><option value="">Open and escalated</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}<option value="all">All reviews</option></select>
        <select name="flag" defaultValue={flag} aria-label="Flag reason"><option value="">Any flag reason</option>{Object.entries(FLAG_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button className="btn-a ghost">Apply</button>
      </form>
      {shown.length === 0 ? <div className="empty"><b>No safety reviews here.</b>{st ? "Try another status." : "Nothing is waiting for review."}</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Job</th><th>Flag reason</th><th>Priority</th><th className="wide-only">Reviewer</th><th>Due</th><th>Status</th></tr></thead>
          <tbody>{shown.map((r) => { const d = dueLabel(r.due_at); return (
            <tr key={r.id} className={sp.open === String(r.id) ? "sel" : undefined}>
              <td><a className="ttl" href={link(BASE, sp, { open: String(r.id) })}>{r.title}</a><span className="sub">Review #{r.id} · job #{r.job_id} · {r.hiring_entity === "household" ? "Private household" : r.company_name || r.employer || "—"} · received {day(r.received_at)}</span></td>
              <td className="small">{r.flags.map((f) => FLAG_LABEL[f] ?? f).join(", ") || (r.source === "appeal" ? "Appeal" : r.source === "recheck" ? "Recheck after edit" : "Staff concern")}</td>
              <td className="small">{r.priority}</td>
              <td className="small wide-only">{r.assignee ?? "Unassigned"}</td>
              <td className="small nowrap"><span className={`pill ${d.tone === "bad" ? "bad" : d.tone === "warn" ? "warn" : "muted"}`}>{d.text}</span></td>
              <td><Pill v={STATUS[r.status]!} /></td>
            </tr>
          ); })}</tbody>
        </table></div>
      )}
      <div className="pager"><span>Showing {shown.length ? (page - 1) * PER + 1 : 0}–{(page - 1) * PER + shown.length}</span>
        {page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}
        {rows.length > PER && <a className="btn-a sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}
      </div>
    </>
  );
}

export async function SafetyPanel({ id, sp, staff }: { id: string; sp: SP; staff: Staff }) {
  const close = link(BASE, sp, { open: undefined });
  const [r] = (/^\d{1,12}$/.test(id) ? await sql`select s.*, u.name reviewer from job_safety_reviews s left join "user" u on u.id = s.reviewer_id where s.id = ${id}` : []) as { id: number; job_id: number; source: string; flags: string[]; findings: string; evidence: string; status: string; decision_reason: string; reviewer: string | null; appeal_of: number | null; received_at: string; decided_at: string | null }[];
  if (!r) return <aside className="panel drawer"><div className="empty"><b>Review not found.</b><a href={close}>Close</a></div></aside>;
  const [j] = (await sql`select j.*, e.name employer from jobs j left join "user" e on e.id = j.employer_user_id where j.id = ${r.job_id}`) as (Job & { employer: string | null })[];
  const [history, revisions, emp] = await Promise.all([
    sql`select s.id, s.status, s.flags, s.decision_reason, s.received_at, u.name from job_safety_reviews s left join "user" u on u.id = s.reviewer_id where s.job_id = ${r.job_id} and s.id <> ${r.id} order by s.received_at desc` as unknown as Promise<{ id: number; status: string; flags: string[]; decision_reason: string; received_at: string; name: string | null }[]>,
    sql`select version, snapshot, reason, created_at from job_revisions where job_id = ${r.job_id} order by version desc limit 2` as unknown as Promise<{ version: number; snapshot: Record<string, unknown>; reason: string; created_at: string }[]>,
    j?.employer_user_id ? (sql`select (select count(*)::int from jobs where employer_user_id = ${j.employer_user_id}) jobs,
        (select count(*)::int from job_safety_reviews s join jobs x on x.id = s.job_id where x.employer_user_id = ${j.employer_user_id} and s.status = 'rejected') rejected,
        (select count(*)::int from employer_restrictions where employer_user_id = ${j.employer_user_id} and lifted_at is null) restrictions,
        (select verification from employer_profiles where user_id = ${j.employer_user_id}) verification` as unknown as Promise<{ jobs: number; rejected: number; restrictions: number; verification: string | null }[]>) : Promise.resolve([]),
  ]);
  const here = link(BASE, sp, {});
  const open = ["open", "escalated"].includes(r.status);
  const diff = revisions.length === 2 ? Object.keys(revisions[0]!.snapshot).filter((k) => JSON.stringify(revisions[0]!.snapshot[k]) !== JSON.stringify(revisions[1]!.snapshot[k])) : [];
  return (
    <aside className="panel drawer" aria-label="Safety review">
      <div className="drawer-h">
        <span className="thumb" style={{ width: 52, height: 52 }}><Icon name="shield" /></span>
        <div style={{ minWidth: 0 }}>
          <div className="muted small">Safety review #{r.id} · {r.source}{r.appeal_of ? ` of review #${r.appeal_of}` : ""} · received {when(r.received_at)}</div>
          <h2>{j?.title ?? `Job #${r.job_id}`}</h2>
          <div className="muted small">{j ? `${j.hiring_entity === "household" ? "Private household" : j.company_name || "—"} · ${locationLabel(j)}` : ""}</div>
          <div className="states"><Pill v={STATUS[r.status]!} />{j && <><Pill v={PUB_LABEL[j.publication]} /><Pill v={SAFETY_LABEL[j.safety]} /><Pill v={ENT_LABEL[j.entitlement]} /></>}</div>
        </div>
        <div className="x"><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div>
      </div>
      <div className="row-actions" style={{ marginTop: 0 }}><a className="btn-a ghost sm" href={link(BASE, {}, { open: String(r.job_id) })}>Open job</a><a className="btn-a ghost sm" href={`/manage/inbox/?type=job&open=${r.id}`}>Assign in Approval Inbox</a></div>
      <h3>Automated-check findings</h3>
      {r.flags.length ? <div className="states">{r.flags.map((f) => <span key={f} className="pill warn">{FLAG_LABEL[f] ?? f}</span>)}</div> : null}
      <p className="small" style={{ whiteSpace: "pre-line" }}>{r.findings || "No findings recorded."}</p>
      {j && (
        <>
          <h3>Full job content</h3>
          <dl className="kv"><dt>Employer</dt><dd>{j.employer ?? "—"}</dd><dt>Pay</dt><dd>{payLabel(j)}</dd><dt>Applications</dt><dd>{j.application_method === "external" ? j.application_url : "Through Tokunbo Jobs"}</dd></dl>
          <div className="quote" style={{ whiteSpace: "pre-line" }}>{plain(j.description, 6000)}</div>
          {[["Responsibilities", j.responsibilities], ["Requirements", j.requirements], ["Benefits", j.benefits], ["Household duties", j.household_duties], ["Household requirements", j.household_requirements]].filter(([, v]) => v).map(([k, v]) => <div key={k}><h4>{k}</h4><p style={{ whiteSpace: "pre-line" }}>{v}</p></div>)}
          {diff.length > 0 && <p className="small"><b>Changed in the latest revision:</b> {diff.join(", ")} <span className="muted">(original kept as revision {revisions[1]!.version})</span></p>}
        </>
      )}
      <h3>Employer history</h3>
      {emp[0] ? <p className="small">{emp[0].jobs} job{emp[0].jobs === 1 ? "" : "s"} posted · {emp[0].rejected} rejected before · {emp[0].restrictions} active restriction{emp[0].restrictions === 1 ? "" : "s"} · verification: {emp[0].verification ?? "not recorded"}</p> : <p className="small muted">No linked employer account.</p>}
      <h3>Supporting evidence</h3>
      <p className="small" style={{ whiteSpace: "pre-line" }}>{r.evidence || <span className="muted">None added.</span>}</p>
      {r.decided_at && <p className="small"><b>Decision:</b> {STATUS[r.status]![0]} by {r.reviewer ?? "staff"} on {when(r.decided_at)}{r.decision_reason ? ` · “${r.decision_reason}”` : ""}</p>}
      {can(staff, "jobs.safety") && (open ? (
        <form action={safetyDecision} data-warn><input type="hidden" name="review" value={r.id} /><input type="hidden" name="return" value={here} />
          <div className="field"><label htmlFor="sev">Add evidence <span className="muted">(what you checked)</span></label><textarea id="sev" name="evidence" maxLength={2000} style={{ minHeight: 50 }} /></div>
          <div className="field"><label htmlFor="sre">Decision reason <span className="muted">(required for changes, rejection or escalation; sent to the employer for changes and rejection)</span></label><textarea id="sre" name="reason" maxLength={1000} style={{ minHeight: 60 }} /></div>
          <div className="field note-mode"><label htmlFor="sin">Private note <span className="muted">(staff only)</span></label><textarea id="sin" name="internal" maxLength={5000} style={{ minHeight: 50 }} /></div>
          <label className="small" style={{ display: "flex", gap: 6 }}><input type="checkbox" name="notify" defaultChecked /> Email the employer about the decision</label>
          {can(staff, "employers.restrict") && <label className="small" style={{ display: "flex", gap: 6 }}><input type="checkbox" name="restrict" /> Also restrict this employer from new posts</label>}
          <div className="row-actions" style={{ flexWrap: "wrap", marginTop: 8 }}>
            <button className="btn-a sm" name="decision" value="approve">Approve</button>
            <button className="btn-a wine sm" name="decision" value="changes">Request Changes</button>
            <button className="btn-a ghost sm" name="decision" value="reject" data-confirm="Reject this job? A live job is suspended. The employer can appeal.">Reject</button>
            {r.status !== "escalated" && <button className="btn-a ghost sm" name="decision" value="escalate">Escalate</button>}
          </div>
          <p className="small muted">Approving a paid job that was waiting on review publishes it. Rejecting a live job suspends the existing listing. Nothing is deleted.</p>
        </form>
      ) : (
        <div className="row-actions" style={{ flexWrap: "wrap" }}>
          {["rejected", "changes_requested"].includes(r.status) && (
            <form action={appealReview} className="filters" style={{ margin: 0 }}><input type="hidden" name="review" value={r.id} /><input type="hidden" name="return" value={here} />
              <input name="reason" placeholder="What the employer said in their appeal" aria-label="Appeal" required minLength={5} /><button className="btn-a ghost sm">Log appeal</button></form>
          )}
          <form action={safetyDecision}><input type="hidden" name="review" value={r.id} /><input type="hidden" name="return" value={here} /><input type="hidden" name="decision" value="reopen" />
            <input name="reason" placeholder="Why reopen" aria-label="Reason to reopen" required minLength={3} /><button className="btn-a ghost sm">Reopen</button></form>
        </div>
      ))}
      <h3 style={{ marginTop: 12 }}>Review history</h3>
      {history.length ? <ul className="list">{history.map((h) => <li key={h.id}><span className="grow"><a href={link(BASE, sp, { open: String(h.id) })}><b>Review #{h.id}</b></a><span>{day(h.received_at)}{h.name ? ` · ${h.name}` : ""}{h.decision_reason ? ` · “${h.decision_reason}”` : ""}</span></span><Pill v={STATUS[h.status]!} /></li>)}</ul> : <p className="muted small">No earlier reviews for this job.</p>}
      <RecordTimeline type="job_review" id={String(r.id)} />
    </aside>
  );
}
