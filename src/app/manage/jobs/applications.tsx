import { Fragment } from "react";
import { randomUUID } from "node:crypto";
import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";
import { day, when } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { STAGES, STAGE_LABEL, DELIVERY_LABEL } from "@/lib/admin/jobs";
import { OUTBOX_LABEL } from "@/lib/admin/outbox";
import { retryNotification, assistedStage, jobNote } from "./actions";

type SP = Record<string, string | undefined>;
const BASE = "/manage/jobs/";
const PER = 25;
const Pill = ({ v }: { v: [string, string] }) => <span className={`pill ${v[1]}`}>{v[0]}</span>;

export async function Applications({ sp, staff }: { sp: SP; staff: Staff }) {
  if (!can(staff, "applications.view")) return <div className="empty"><b>Applications need the View Applications permission.</b>Ask an owner to add it in Settings.</div>;
  const page = pageNum(sp.page);
  const q = (sp.q ?? "").trim().slice(0, 80);
  const like = `%${q}%`;
  const showCand = can(staff, "candidates.view");
  const f = {
    stage: STAGES.includes(sp.stage as (typeof STAGES)[number]) ? sp.stage! : "", delivery: sp.delivery === "failed" ? "failed" : DELIVERY_LABEL[sp.delivery ?? ""] ? sp.delivery! : "",
    from: /^\d{4}-\d{2}-\d{2}$/.test(sp.from ?? "") ? sp.from! : "", to: /^\d{4}-\d{2}-\d{2}$/.test(sp.to ?? "") ? sp.to! : "", month: sp.month === "1",
    job: /^\d{1,12}$/.test(sp.job ?? "") ? sp.job! : "", reported: sp.reported === "1",
  };
  const rows = (await sql`select a.id, a.job_id, a.stage, a.delivery, a.submitted_at, j.title, j.company_name, j.hiring_entity, e.name employer, c.name candidate, c.id cid
    from job_applications a join jobs j on j.id = a.job_id left join "user" e on e.id = j.employer_user_id left join "user" c on c.id = a.candidate_user_id
    where (${q} = '' or j.title ilike ${like} or coalesce(e.name, '') ilike ${like} or j.company_name ilike ${like} or (${showCand} and coalesce(c.name, '') ilike ${like}) or a.id::text = ${q})
      and (${f.stage} = '' or a.stage = ${f.stage}) and (${f.delivery} = '' or (${f.delivery} = 'failed' and a.delivery in ('notification_failed','notification_not_sent')) or a.delivery = ${f.delivery})
      and (${f.from} = '' or a.submitted_at >= ${f.from || null}::date) and (${f.to} = '' or a.submitted_at < ${f.to || null}::date + 1)
      and (not ${f.month} or a.submitted_at >= date_trunc('month', now() at time zone 'UTC') at time zone 'UTC') and (${f.job} = '' or a.job_id::text = ${f.job})
      and (not ${f.reported} or exists (select 1 from moderation_flags m where m.content_type = 'job_application' and m.content_id::text = a.id::text))
    order by a.submitted_at desc limit ${PER + 1} offset ${(page - 1) * PER}`) as { id: number; job_id: number; stage: string; delivery: string; submitted_at: string; title: string; company_name: string; hiring_entity: string; employer: string | null; candidate: string | null; cid: string | null }[];
  const shown = rows.slice(0, PER);
  const filtered = Object.values(f).some(Boolean) || q;
  return (
    <>
      <p className="small muted">Support view. The hiring stage belongs to the employer; delivery is the technical state of the application and its emails. A failed email never means the application failed.</p>
      <form className="filters" method="get">
        <input type="hidden" name="tab" value="applications" />
        <input type="search" name="q" defaultValue={q} placeholder={showCand ? "Job, employer, candidate or application ID" : "Job, employer or application ID"} aria-label="Search applications" />
        <select name="stage" defaultValue={f.stage} aria-label="Hiring stage"><option value="">Any hiring stage</option>{STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}</select>
        <select name="delivery" defaultValue={f.delivery} aria-label="Delivery status"><option value="">Any delivery status</option><option value="failed">Email failed or not sent</option>{Object.entries(DELIVERY_LABEL).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select>
        <button className="btn-a ghost">Apply</button>
        {filtered && <a className="btn-a ghost" href={link(BASE, { tab: "applications" })}>Clear</a>}
        <details className="more" open={Boolean(f.from || f.to || f.job || f.reported)}><summary>More filters</summary><div>
          <input name="job" defaultValue={f.job} placeholder="Job ID" aria-label="Job ID" inputMode="numeric" />
          <label className="sr-only" htmlFor="af">Submitted from</label><input id="af" type="date" name="from" defaultValue={f.from} title="Submitted from" />
          <label className="sr-only" htmlFor="at">Submitted to</label><input id="at" type="date" name="to" defaultValue={f.to} title="Submitted to" />
          <select name="reported" defaultValue={f.reported ? "1" : ""} aria-label="Reported issue"><option value="">Any</option><option value="1">Has a reported issue</option></select>
        </div></details>
      </form>
      {f.month && <p className="small muted">Showing applications submitted this calendar month (UTC). <a href={link(BASE, { tab: "applications" })}>Show all</a></p>}
      {shown.length === 0 ? <div className="empty"><b>{filtered ? "No applications match." : "No applications yet."}</b>{filtered ? "Try clearing a filter." : "WordPress has no applications to import yet."}</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Application</th><th>Employer</th><th>Candidate</th><th>Stage</th><th>Delivery</th><th><span className="sr-only">Open</span></th></tr></thead>
          <tbody>{shown.map((a) => (
            <tr key={a.id} className={sp.open === String(a.id) ? "sel" : undefined}>
              <td><a className="ttl" href={link(BASE, sp, { open: String(a.id) })}>#{a.id} · {a.title}</a><span className="sub">Submitted {day(a.submitted_at)}</span></td>
              <td className="small">{a.hiring_entity === "household" ? "Private household" : a.company_name || "—"}<span className="sub">{a.employer ?? ""}</span></td>
              <td className="small">{showCand ? a.candidate ?? "Member not copied" : `Candidate ref. ${a.cid ? a.cid.slice(-6) : "—"}`}</td>
              <td><span className="pill muted">{STAGE_LABEL[a.stage]}</span></td>
              <td><Pill v={DELIVERY_LABEL[a.delivery]!} /></td>
              <td><a className="btn-a ghost sm" href={link(BASE, sp, { open: String(a.id) })}>Open</a></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <div className="pager"><span>Showing {shown.length ? (page - 1) * PER + 1 : 0}–{(page - 1) * PER + shown.length}</span>
        {page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}
        {rows.length > PER && <a className="btn-a sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}
      </div>
    </>
  );
}

export async function ApplicationPanel({ id, sp, staff }: { id: string; sp: SP; staff: Staff }) {
  const close = link(BASE, sp, { open: undefined });
  if (!can(staff, "applications.view") || !/^\d{1,12}$/.test(id)) return <aside className="panel drawer"><div className="empty"><b>Not available.</b><a href={close}>Close</a></div></aside>;
  const [a] = (await sql`select a.*, j.title, j.employer_user_id, e.name employer, c.name candidate from job_applications a join jobs j on j.id = a.job_id
    left join "user" e on e.id = j.employer_user_id left join "user" c on c.id = a.candidate_user_id where a.id = ${id}`) as { id: number; job_id: number; stage: string; delivery: string; delivery_note: string; job_snapshot: Record<string, string>; materials: { note?: string; resume_file?: string; used_builder?: boolean }; contact: Record<string, string>; submitted_at: string; title: string; employer: string | null; candidate: string | null; candidate_user_id: string | null }[];
  if (!a) return <aside className="panel drawer"><div className="empty"><b>Application not found.</b><a href={close}>Close</a></div></aside>;
  const here = link(BASE, sp, {});
  const resumes = can(staff, "candidates.resumes");
  if (resumes) await audit(staff, { action: "application.materials_viewed", type: "job_application", id: a.id });
  const [stages, msgs, cases] = await Promise.all([
    sql`select s.stage, s.assisted, s.reason, s.created_at, u.name from job_application_stages s left join "user" u on u.id = s.by_user where s.application_id = ${id} order by s.created_at desc` as unknown as Promise<{ stage: string; assisted: boolean; reason: string; created_at: string; name: string | null }[]>,
    sql`select id, subject, status, status_note, created_at, sent_at from admin_messages where object_type = 'job_application' and object_id = ${id} order by created_at desc` as unknown as Promise<{ id: number; subject: string; status: "not_sent" | "queued" | "sent" | "failed"; status_note: string; created_at: string; sent_at: string | null }[]>,
    a.candidate_user_id ? (sql`select id, subject, status from support_messages where user_id = ${a.candidate_user_id} and (subject ilike '%application%' or subject ilike '%job%') order by received_at desc limit 5` as unknown as Promise<{ id: number; subject: string; status: string }[]>) : Promise.resolve([]),
  ]);
  return (
    <aside className="panel drawer" aria-label="Application details">
      <div className="drawer-h">
        <span className="thumb" style={{ width: 52, height: 52 }}><Icon name="send" /></span>
        <div style={{ minWidth: 0 }}>
          <div className="muted small">Application #{a.id} · submitted {when(a.submitted_at)}</div>
          <h2>{a.title}</h2>
          <div className="muted small">{a.employer ?? "No employer account"} · {can(staff, "candidates.view") ? a.candidate ?? "Member not copied" : "Candidate hidden"}</div>
          <div className="states"><span className="pill">Hiring stage: {STAGE_LABEL[a.stage]}</span><Pill v={DELIVERY_LABEL[a.delivery]!} /></div>
        </div>
        <div className="x"><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div>
      </div>
      <div className="row-actions" style={{ marginTop: 0, flexWrap: "wrap" }}>
        <a className="btn-a ghost sm" href={link(BASE, {}, { open: String(a.job_id) })}>Open job</a>
        {a.candidate_user_id && can(staff, "candidates.view") && <a className="btn-a ghost sm" href={link(BASE, {}, { tab: "candidates", open: a.candidate_user_id })}>Candidate profile</a>}
      </div>
      <h3>Job snapshot at submission</h3>
      <dl className="kv">{Object.entries(a.job_snapshot).map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{String(v ?? "—")}</dd></Fragment>)}</dl>
      <h3>Submitted materials</h3>
      {resumes ? (
        <dl className="kv">
          <dt>Name</dt><dd>{a.contact.name || "—"}</dd><dt>Email</dt><dd>{a.contact.email || "—"}</dd><dt>Phone</dt><dd>{a.contact.phone || "—"}</dd>
          <dt>Cover note</dt><dd style={{ whiteSpace: "pre-line" }}>{a.materials.note || "—"}</dd>
          <dt>Resume</dt><dd>{a.materials.used_builder ? <>Resume-builder document {a.candidate_user_id && <a href={`/manage/jobs/resume/${encodeURIComponent(a.candidate_user_id)}/`} target="_blank" rel="noopener">(open)</a>}</> : null}{a.materials.resume_file ? <div className="small muted">Uploaded file on WordPress private storage (not copied yet).</div> : null}{!a.materials.used_builder && !a.materials.resume_file ? "None" : null}</dd>
        </dl>
      ) : <p className="small muted">Materials and contact details need the Access Resumes permission.</p>}
      <h3>Employer access</h3>
      <p className="small">{a.employer ? `${a.employer} and their authorised team can see this application in the employer dashboard.` : "No employer account is linked, so nobody outside staff can see it."}</p>
      <h3>Hiring-stage history</h3>
      {stages.length ? <ul className="timeline">{stages.map((s, i) => <li key={i}><b>{STAGE_LABEL[s.stage]}</b>{s.assisted ? ` · assisted by ${s.name ?? "staff"}: ${s.reason}` : s.name ? ` · ${s.name}` : ""}<span className="muted">{when(s.created_at)}</span></li>)}</ul> : <p className="muted small">Stage changes made on WordPress weren&apos;t timestamped; current stage: {STAGE_LABEL[a.stage]}.</p>}
      <h3>Communication delivery</h3>
      {msgs.length ? <ul className="list">{msgs.map((m) => <li key={m.id}><span className="grow"><b>{m.subject}</b><span>{when(m.sent_at ?? m.created_at)}{m.status_note ? ` · ${m.status_note}` : ""}</span></span><Pill v={[OUTBOX_LABEL[m.status].text, OUTBOX_LABEL[m.status].tone]} /></li>)}</ul> : <p className="muted small">No emails recorded in the new app. WordPress sent the original employer email with wp_mail and kept no delivery log.</p>}
      {a.delivery_note && <p className="small muted">Last delivery note: {a.delivery_note}</p>}
      {can(staff, "applications.support") && (
        <>
          <details style={{ marginTop: 8 }} open={a.delivery.startsWith("notification")}><summary className="small"><b>Diagnose Delivery Issue</b></summary>
            <ul className="small" style={{ marginTop: 6 }}>
              <li>Employer account: {a.employer ? "linked" : "missing, so there is no one to notify"}</li>
              <li>Last email: {msgs[0] ? `${OUTBOX_LABEL[msgs[0].status].text}${msgs[0].status_note ? ` (${msgs[0].status_note})` : ""}` : "none recorded here"}</li>
              <li>The hiring stage is unaffected by delivery problems.</li>
            </ul>
            <form action={retryNotification}><input type="hidden" name="application" value={a.id} /><input type="hidden" name="return" value={here} /><input type="hidden" name="nonce" value={randomUUID()} />
              <button className="btn-a ghost sm"><Icon name="refresh" size={14} /> Retry Failed Notification</button></form>
          </details>
          <details style={{ marginTop: 8 }}><summary className="small"><b>Exceptional assisted stage change</b></summary>
            <form action={assistedStage} style={{ marginTop: 8 }} data-warn><input type="hidden" name="application" value={a.id} /><input type="hidden" name="return" value={here} />
              <p className="small muted">Only when the employer asks staff to do it. Staff never shortlist, reject or hire on their own judgment.</p>
              <div className="field"><label htmlFor="as">New stage</label><select id="as" name="stage" defaultValue={a.stage}>{STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}</select></div>
              <div className="field"><label htmlFor="ar">Employer&apos;s request (reason)</label><textarea id="ar" name="reason" required minLength={10} maxLength={1000} style={{ minHeight: 60 }} /></div>
              <label className="small" style={{ display: "flex", gap: 6, marginBottom: 8 }}><input type="checkbox" name="confirm" required /> The employer asked for this change. It&apos;s recorded in the audit log.</label>
              <button className="btn-a ghost sm">Change stage</button></form></details>
        </>
      )}
      <h3 style={{ marginTop: 12 }}>Support cases</h3>
      {cases.length ? <ul className="list">{cases.map((s) => <li key={s.id}><span className="grow"><a href={`/manage/support/?open=${s.id}`}><b>{s.subject}</b></a></span><span className="pill muted">{s.status}</span></li>)}</ul> : <p className="muted small">None linked. <a href="/manage/support/">Open Related Support Case</a></p>}
      <p className="small"><a href={`/manage/community/?tab=reports&q=${a.id}`}>Review Reported Abuse</a> · <a href={`/manage/settings/?tab=audit&q=job_application:${a.id}`}>Inspect Authorized Activity History</a></p>
      <h3>Audit activity</h3>
      <form action={jobNote}><input type="hidden" name="type" value="job_application" /><input type="hidden" name="id" value={a.id} /><input type="hidden" name="return" value={here} />
        <div className="field note-mode"><label htmlFor="anote">Internal note <span className="muted">(staff only)</span></label><textarea id="anote" name="note" required minLength={2} maxLength={5000} style={{ minHeight: 60 }} /></div>
        <button className="btn-a ghost sm">Add note</button></form>
      <RecordTimeline type="job_application" id={String(a.id)} />
    </aside>
  );
}
