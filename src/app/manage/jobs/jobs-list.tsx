import { Fragment } from "react";
import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { ago, day, when, plain, maskEmail, money } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { RecordMessages } from "@/components/admin/Messages";
import {
  PUBLICATION, PUB_LABEL, SAFETY, SAFETY_LABEL, ENT_LABEL, ARRANGEMENT, HOUSEHOLD_ROLE, PAY_FREQ, EMPLOYMENT_TYPES, CATEGORIES, STAGE_LABEL, FLAG_LABEL, ENTRY_LABEL, POOL_LABEL,
  isExpiringSoon, locationLabel, payLabel, restrictionsFor, type Job, type Publication, type Safety, type Entitlement,
} from "@/lib/admin/jobs";
import { saveJob, setJobStatus, runChecks, requestReview, jobNote } from "./actions";

type SP = Record<string, string | undefined>;
const BASE = "/manage/jobs/";
const PER = 25;
const SORTS: Record<string, string> = { posted: "Newest first", expiry: "Ending soonest", apps: "Most applications", title: "Title A–Z" };
const Pill = ({ v }: { v: [string, string] }) => <span className={`pill ${v[1]}`}>{v[0]}</span>;

export async function JobsList({ sp, staff, soon }: { sp: SP; staff: Staff; soon: number }) {
  const page = pageNum(sp.page);
  const q = (sp.q ?? "").trim().slice(0, 80);
  const like = `%${q}%`;
  const f = {
    pub: PUBLICATION.includes(sp.pub as Publication) ? sp.pub! : "", safety: SAFETY.includes(sp.safety as Safety) ? sp.safety! : "",
    country: (sp.country ?? "").slice(0, 80), city: (sp.city ?? "").slice(0, 80), arr: ARRANGEMENT[sp.arr ?? ""] ? sp.arr! : "",
    type: (sp.type ?? "").slice(0, 40), entity: ["business", "household"].includes(sp.entity ?? "") ? sp.entity! : "", cat: (sp.cat ?? "").slice(0, 80),
    posted: ["7", "30", "90"].includes(sp.posted ?? "") ? Number(sp.posted) : 0,
    exp_from: /^\d{4}-\d{2}-\d{2}$/.test(sp.exp_from ?? "") ? sp.exp_from! : "", exp_to: /^\d{4}-\d{2}-\d{2}$/.test(sp.exp_to ?? "") ? sp.exp_to! : "",
    exc: sp.exc === "1", soon: sp.soon === "1",
  };
  const sort = SORTS[sp.sort ?? ""] ? sp.sort! : "posted";
  const rows = (await sql`select * from (
      select j.*, u.name employer_name, (select count(*)::int from job_applications a where a.job_id = j.id) apps
      from jobs j left join "user" u on u.id = j.employer_user_id) x
    where (${q} = '' or x.title ilike ${like} or x.company_name ilike ${like} or coalesce(x.employer_name, '') ilike ${like} or x.description ilike ${like} or x.id::text = ${q})
      and (${f.pub} = '' or x.publication = ${f.pub}) and (${f.safety} = '' or x.safety = ${f.safety})
      and (${f.country} = '' or x.country = ${f.country}) and (${f.city} = '' or x.city ilike ${f.city} or x.region ilike ${f.city})
      and (${f.arr} = '' or x.work_arrangement = ${f.arr}) and (${f.type} = '' or x.employment_type = ${f.type}) and (${f.entity} = '' or x.hiring_entity = ${f.entity})
      and (${f.cat} = '' or x.category = ${f.cat}) and (${f.posted} = 0 or x.created_at > now() - make_interval(days => ${f.posted}))
      and (${f.exp_from} = '' or x.expires_at >= ${f.exp_from || null}::date) and (${f.exp_to} = '' or x.expires_at < ${f.exp_to || null}::date + 1)
      and (not ${f.exc} or (x.publication in ('awaiting_review','scheduled','live') and x.entitlement = 'none') or x.entitlement = 'legacy_unknown'
           or exists (select 1 from job_credit_ledger l where l.job_id = x.id and l.entry = 'reserved' and l.created_at < now() - interval '7 days' and not exists (select 1 from job_credit_ledger y where y.reference = 'reservation:' || l.id)))
      and (not ${f.soon} or (x.publication = 'live' and x.expires_at between now() and now() + make_interval(days => ${soon})))
    order by ${sort === "expiry" ? sql`x.expires_at asc nulls last` : sort === "apps" ? sql`x.apps desc` : sort === "title" ? sql`lower(x.title)` : sql`x.created_at desc`}, x.id desc
    limit ${PER + 1} offset ${(page - 1) * PER}`) as (Job & { employer_name: string | null; apps: number })[];
  const [countries, cats] = await Promise.all([
    sql`select country, count(*)::int n from jobs where country <> '' group by country order by n desc limit 60` as unknown as Promise<{ country: string; n: number }[]>,
    sql`select category, count(*)::int n from jobs where category <> '' group by category order by n desc limit 60` as unknown as Promise<{ category: string; n: number }[]>,
  ]);
  const shown = rows.slice(0, PER);
  const filtered = Object.values(f).some(Boolean) || q;

  return (
    <>
      <form className="filters" method="get">
        <input type="search" name="q" defaultValue={q} placeholder="Job title, employer, keyword or ID" aria-label="Search jobs" />
        <select name="pub" defaultValue={f.pub} aria-label="Publication status"><option value="">Any publication</option>{PUBLICATION.map((p) => <option key={p} value={p}>{PUB_LABEL[p][0]}</option>)}</select>
        <select name="safety" defaultValue={f.safety} aria-label="Safety review status"><option value="">Any safety status</option>{SAFETY.map((s) => <option key={s} value={s}>{SAFETY_LABEL[s][0]}</option>)}</select>
        <select name="country" defaultValue={f.country} aria-label="Country"><option value="">All countries</option>{countries.map((c) => <option key={c.country} value={c.country}>{c.country} ({c.n})</option>)}</select>
        <button className="btn-a ghost">Apply</button>
        {filtered && <a className="btn-a ghost" href={BASE}>Clear</a>}
        <details className="more" open={Boolean(f.city || f.arr || f.type || f.entity || f.cat || f.posted || f.exp_from || f.exp_to || f.exc || sp.sort)}><summary>More filters</summary><div>
          <input name="city" defaultValue={f.city} placeholder="City or region" aria-label="City or region" />
          <select name="arr" defaultValue={f.arr} aria-label="Work arrangement"><option value="">Remote, on-site or hybrid</option>{Object.entries(ARRANGEMENT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <select name="type" defaultValue={f.type} aria-label="Employment type"><option value="">Any employment type</option>{EMPLOYMENT_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
          <select name="entity" defaultValue={f.entity} aria-label="Hiring entity"><option value="">Business or household</option><option value="business">Business</option><option value="household">Private household</option></select>
          <select name="cat" defaultValue={f.cat} aria-label="Category"><option value="">All categories</option>{cats.map((c) => <option key={c.category} value={c.category}>{c.category} ({c.n})</option>)}</select>
          <select name="posted" defaultValue={f.posted || ""} aria-label="Date posted"><option value="">Posted any time</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select>
          <label className="sr-only" htmlFor="jef">Expires from</label><input id="jef" type="date" name="exp_from" defaultValue={f.exp_from} title="Expires from" />
          <label className="sr-only" htmlFor="jet">Expires to</label><input id="jet" type="date" name="exp_to" defaultValue={f.exp_to} title="Expires to" />
          <select name="exc" defaultValue={f.exc ? "1" : ""} aria-label="Payment or entitlement exceptions"><option value="">Any payment state</option><option value="1">Payment or entitlement exceptions</option></select>
          <select name="sort" defaultValue={sort} aria-label="Sort">{Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </div></details>
      </form>
      {f.soon && <p className="small muted">Showing live jobs ending within {soon} days. <a href={BASE}>Show all</a></p>}
      {shown.length === 0 ? <div className="empty"><b>{filtered ? "No jobs match these filters." : "No jobs yet."}</b>{filtered ? "Try clearing a filter." : "WordPress has no job posts to import yet. Jobs created here or imported later appear in this list."}</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Job</th><th>Employer</th><th className="wide-only">Location</th><th>Applications</th><th>Status</th><th className="wide-only">Expiry</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{shown.map((j) => (
            <tr key={j.id} className={sp.open === String(j.id) ? "sel" : undefined}>
              <td><a className="ttl" href={link(BASE, sp, { open: String(j.id), jtab: undefined, edit: undefined, new: undefined })}>{j.title}</a><span className="sub">#{j.id}{j.wp_id ? ` · WP ${j.wp_id}` : ""} · {j.employment_type || "Type not set"}<span className="split-only"> · {locationLabel(j)}</span></span></td>
              <td className="small">{j.hiring_entity === "household" ? "Private household" : j.company_name || "—"}<span className="sub">{j.employer_name ?? "No linked member"}</span></td>
              <td className="small wide-only">{locationLabel(j)}</td>
              <td>{j.apps}</td>
              <td><Pill v={PUB_LABEL[j.publication]} />{j.safety !== "passed" && <span className="sub"><Pill v={SAFETY_LABEL[j.safety]} /></span>}{isExpiringSoon(j, soon) && <span className="sub t-warn">Expiring soon</span>}</td>
              <td className="small wide-only nowrap">{j.expires_at ? day(j.expires_at) : "—"}</td>
              <td><details className="menu"><summary className="btn-a ghost sm" aria-label={`Actions for ${j.title}`}><Icon name="dots" size={16} /></summary>
                <div className="menu-pop right">
                  <a href={link(BASE, sp, { open: String(j.id) })}><Icon name="eye" size={16} /> Open</a>
                  {can(staff, "jobs.edit") && <a href={link(BASE, sp, { edit: String(j.id), open: undefined })}><Icon name="pencil" size={16} /> Edit job</a>}
                  <a href={link(BASE, sp, { open: String(j.id), jtab: "applications" })}><Icon name="users" size={16} /> Applications</a>
                  <a href={link(BASE, sp, { open: String(j.id), jtab: "billing" })}><Icon name="card" size={16} /> Billing</a>
                  <a href={link(BASE, sp, { open: String(j.id), jtab: "activity" })}><Icon name="history" size={16} /> Activity</a>
                </div></details></td>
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

type JRow = Job & { employer_name: string | null; employer_email: string | null; listing_name: string | null; created_by_name: string | null; apps: number };

export async function JobPanel({ id, sp, staff, expanded, soon }: { id: string; sp: SP; staff: Staff; expanded: boolean; soon: number }) {
  const close = link(BASE, sp, { open: undefined, jtab: undefined, expand: undefined });
  const [j] = (/^\d{1,12}$/.test(id) ? await sql`select j.*, u.name employer_name, u.email employer_email, l.name listing_name, c.name created_by_name,
      (select count(*)::int from job_applications a where a.job_id = j.id) apps
    from jobs j left join "user" u on u.id = j.employer_user_id left join listings l on l.wp_id = j.business_listing_wp_id left join "user" c on c.id = j.created_by_staff
    where j.id = ${id}` : []) as JRow[];
  if (!j) return <aside className="panel drawer"><div className="empty"><b>Job not found.</b><a href={close}>Close</a></div></aside>;
  const jtab = ["applications", "billing", "activity"].includes(sp.jtab ?? "") ? sp.jtab! : "overview";
  const here = link(BASE, sp, {});
  const H = () => <><input type="hidden" name="job" value={j.id} /><input type="hidden" name="return" value={here} /></>;
  const pii = can(staff, "members.pii");
  const rs = await restrictionsFor(j.employer_user_id);
  return (
    <aside className={`panel ${expanded ? "" : "drawer"}`} aria-label="Job details">
      <div className="drawer-h">
        <span className="thumb" style={{ width: 52, height: 52 }}><Icon name="briefcase" /></span>
        <div style={{ minWidth: 0 }}>
          <div className="muted small">Job #{j.id}{j.wp_id ? ` · WordPress ${j.wp_id}` : ""} · {j.hiring_entity === "household" ? "Private household" : "Business"}</div>
          <h2>{j.title}</h2>
          <div className="muted small">{j.hiring_entity === "household" ? "Private household" : j.company_name || "No company name"} · {locationLabel(j)}</div>
          <div className="states"><Pill v={PUB_LABEL[j.publication]} /><Pill v={SAFETY_LABEL[j.safety]} /><Pill v={ENT_LABEL[j.entitlement]} />{isExpiringSoon(j, soon) && <span className="pill warn">Expiring soon</span>}</div>
        </div>
        <div className="x">
          <a href={link(BASE, sp, { expand: expanded ? undefined : "1" })} aria-label={expanded ? "Back to list" : "Expand"} title={expanded ? "Back to list" : "Expand"}><Icon name="external" size={16} /></a>
          <a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a>
        </div>
      </div>
      <div className="row-actions" style={{ marginTop: 0, flexWrap: "wrap" }}>
        {can(staff, "jobs.edit") && <a className="btn-a sm" href={link(BASE, sp, { edit: String(j.id), open: undefined })}><Icon name="pencil" size={14} /> Edit Job</a>}
        {j.publication === "live" && j.slug && <span className="btn-a ghost sm" title="The public job board is still on WordPress" aria-disabled="true">Public listing on WordPress</span>}
        {j.safety !== "passed" && can(staff, "jobs.safety") && <a className="btn-a ghost sm" href={link(BASE, {}, { tab: "safety", job: String(j.id) })}><Icon name="shield" size={14} /> Review Safety Hold</a>}
      </div>
      {(rs.new_posting || rs.existing_jobs) && <p className="banner small">The employer&apos;s hiring access is restricted{rs.existing_jobs ? ": their jobs are hidden from the public board" : " for new posts"}.</p>}
      {j.publication_reason && <p className="small muted">Status reason: {j.publication_reason}</p>}
      <nav className="tabs" aria-label="Job sections">
        {[["overview", "Overview"], ["applications", `Applications (${j.apps})`], ["billing", "Billing"], ["activity", "Activity"]].map(([k, t]) => <a key={k} href={link(BASE, sp, { jtab: k === "overview" ? undefined : k })} aria-current={jtab === k ? "page" : undefined}>{t}</a>)}
      </nav>
      {jtab === "overview" && <Overview j={j} pii={pii} staff={staff} H={H} />}
      {jtab === "applications" && <JobApplications id={j.id} />}
      {jtab === "billing" && <Billing j={j} staff={staff} />}
      {jtab === "activity" && (
        <>
          <form action={jobNote}><input type="hidden" name="type" value="job" /><input type="hidden" name="id" value={j.id} /><input type="hidden" name="return" value={here} />
            <div className="field note-mode"><label htmlFor="jnote">Internal note <span className="muted">(staff only, never sent to the employer)</span></label><textarea id="jnote" name="note" required minLength={2} maxLength={5000} style={{ minHeight: 60 }} /></div>
            <button className="btn-a ghost sm">Add note</button></form>
          <h3 style={{ marginTop: 12 }}>Messages to the employer</h3>
          <RecordMessages type="job" id={String(j.id)} />
          <h3 style={{ marginTop: 12 }}>History</h3>
          <JobEvents id={j.id} />
          <RecordTimeline type="job" id={String(j.id)} />
        </>
      )}
      {expanded && null}
      {jtab === "overview" && <Actions j={j} staff={staff} H={H} />}
      {pii && j.employer_email ? null : j.employer_email ? <p className="small muted">Employer contact: {maskEmail(j.employer_email)}</p> : null}
    </aside>
  );
}

function Overview({ j, pii, staff, H }: { j: JRow; pii: boolean; staff: Staff; H: () => React.ReactElement }) {
  void staff; void H;
  const rows: [string, React.ReactNode][] = [
    ["Employer", <>{j.employer_user_id ? <a href={link(BASE, {}, { tab: "employers", open: j.employer_user_id })}>{j.employer_name ?? j.employer_user_id}</a> : "No linked member"}{j.employer_email ? <span className="muted"> · {pii ? j.employer_email : maskEmail(j.employer_email)}</span> : null}</>],
    ["Directory listing", j.business_listing_wp_id ? <a href={`/manage/directory/?open=${j.business_listing_wp_id}`}>{j.listing_name ?? `#${j.business_listing_wp_id}`}</a> : "None"],
    ["Category", j.category || "—"], ["Employment type", j.employment_type || "—"], ["Work arrangement", ARRANGEMENT[j.work_arrangement] ?? j.work_arrangement],
    ["Location", <>{[j.city, j.region, j.country].filter(Boolean).join(", ") || "—"}{j.location_text && j.location_text !== [j.city, j.country].filter(Boolean).join(", ") ? <span className="muted"> · as posted: {j.location_text}</span> : null}</>],
    ["Pay", <>{payLabel(j)}{j.salary_min || j.salary_max ? <span className="muted"> · {j.currency}</span> : null}</>],
    ["Schedule", j.schedule || "—"],
  ];
  if (j.hiring_entity === "household") rows.push(["Household role", HOUSEHOLD_ROLE[j.household_role] ?? "—"], ["Live-in", j.live_in === "live_in" ? "Live-in" : j.live_in === "live_out" ? "Live-out" : "—"], ["Working hours", j.working_hours || "—"]);
  rows.push(["Published", j.activated_at ? when(j.activated_at) : "Not yet"], ["Expires", j.expires_at ? `${when(j.expires_at)}` : "—"], ["Posting length", `${j.duration_days} days`],
    ["Applications", j.application_method === "external" ? <>External link: <a href={j.application_url} target="_blank" rel="noopener nofollow">{j.application_url}</a></> : "Through Tokunbo Jobs (employer email never shown)"],
    ["Created", `${when(j.created_at)} · ${j.created_via === "portal" ? `in the portal by ${j.created_by_name ?? "staff"}` : j.created_via === "wordpress" ? "on WordPress" : "on the site"}`]);
  return (
    <>
      <dl className="kv">{rows.map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{v}</dd></Fragment>)}</dl>
      <h3>Description</h3><div className="quote" style={{ whiteSpace: "pre-line" }}>{plain(j.description, 4000) || <span className="muted">No description.</span>}</div>
      {j.responsibilities && <><h3>Responsibilities</h3><p style={{ whiteSpace: "pre-line" }}>{j.responsibilities}</p></>}
      {j.requirements && <><h3>Requirements</h3><p style={{ whiteSpace: "pre-line" }}>{j.requirements}</p></>}
      {j.benefits && <><h3>Benefits</h3><p style={{ whiteSpace: "pre-line" }}>{j.benefits}</p></>}
      {j.hiring_entity === "household" && (j.household_duties || j.household_requirements) && <><h3>Household duties and requirements</h3><p style={{ whiteSpace: "pre-line" }}>{[j.household_duties, j.household_requirements].filter(Boolean).join("\n\n")}</p></>}
      <HiringActivity id={j.id} />
      <SafetySummary id={j.id} />
    </>
  );
}

async function HiringActivity({ id }: { id: number }) {
  const rows = (await sql`select stage, count(*)::int n from job_applications where job_id = ${id} group by stage`) as { stage: string; n: number }[];
  const total = rows.reduce((a, r) => a + r.n, 0);
  return (
    <>
      <h3>Hiring activity</h3>
      {total ? <div className="states">{rows.map((r) => <span key={r.stage} className="pill muted">{STAGE_LABEL[r.stage] ?? r.stage}: {r.n}</span>)}<span className="pill">Total: {total}</span></div> : <p className="muted small">No applications yet.</p>}
    </>
  );
}

async function SafetySummary({ id }: { id: number }) {
  const rows = (await sql`select s.id, s.status, s.flags, s.source, s.decision_reason, s.received_at, s.decided_at, u.name reviewer from job_safety_reviews s left join "user" u on u.id = s.reviewer_id where s.job_id = ${id} order by s.received_at desc`) as { id: number; status: string; flags: string[]; source: string; decision_reason: string; received_at: string; decided_at: string | null; reviewer: string | null }[];
  return (
    <>
      <h3>Safety review</h3>
      {rows.length ? <ul className="list">{rows.map((r) => (
        <li key={r.id}><span className="grow"><a href={link(BASE, {}, { tab: "safety", open: String(r.id) })}><b>Review #{r.id}</b></a>
          <span>{r.source} · {r.flags.map((f) => FLAG_LABEL[f] ?? f).join(", ") || "no automated flags"} · {day(r.received_at)}{r.reviewer ? ` · ${r.reviewer}` : ""}{r.decision_reason ? ` · “${r.decision_reason}”` : ""}</span></span>
          <span className={`pill ${r.status === "approved" ? "ok" : ["open", "escalated"].includes(r.status) ? "warn" : "muted"}`}>{r.status.replace("_", " ")}</span></li>
      ))}</ul> : <p className="muted small">No safety reviews yet. Every job needs one before it can be published.</p>}
    </>
  );
}

function Actions({ j, staff, H }: { j: JRow; staff: Staff; H: () => React.ReactElement }) {
  const pub = j.publication;
  const mayClose = can(staff, "jobs.close");
  return (
    <>
      <h3 style={{ marginTop: 14 }}>Actions</h3>
      <form action={setJobStatus} data-warn><H />
        <div className="field"><label htmlFor="jreason">Reason <span className="muted">(needed to close early, suspend, archive or restore; kept in history)</span></label><input id="jreason" name="reason" maxLength={600} /></div>
        <div className="row-actions" style={{ flexWrap: "wrap" }}>
          {can(staff, "jobs.publish") && ["awaiting_review", "scheduled", "draft"].includes(pub) && <button className="btn-a sm" name="op" value="publish" disabled={j.safety !== "passed" || j.entitlement === "none"} title={j.safety !== "passed" ? "Needs a passed safety review" : j.entitlement === "none" ? "Needs a payment, credit, plan or waiver" : undefined} data-confirm="Publish this job now?">Publish</button>}
          {mayClose && pub === "live" && <button className="btn-a ghost sm" name="op" value="close_early" data-confirm="Close this listing? It leaves job search; applications are kept.">Close Listing</button>}
          {mayClose && !["suspended", "archived"].includes(pub) && <button className="btn-a ghost sm" name="op" value="suspend" data-confirm="Suspend this job?">Suspend</button>}
          {mayClose && pub !== "archived" && pub !== "live" && <button className="btn-a ghost sm" name="op" value="archive" data-confirm="Archive this job? Nothing is deleted.">Archive</button>}
          {mayClose && ["suspended", "archived", "closed", "expired"].includes(pub) && <button className="btn-a ghost sm" name="op" value="restore">Restore</button>}
        </div>
        <label className="small" style={{ display: "flex", gap: 6 }}><input type="checkbox" name="notify" /> Email the employer about this change</label>
        {(j.safety !== "passed" || j.entitlement === "none") && ["awaiting_review", "awaiting_payment", "draft"].includes(pub) && <p className="small muted">Publishing unlocks when {j.safety !== "passed" ? "the safety review passes" : ""}{j.safety !== "passed" && j.entitlement === "none" ? " and " : ""}{j.entitlement === "none" ? "the posting is paid for (payment, credit, plan or authorised waiver)" : ""}.</p>}
      </form>
      {mayClose && ["live", "expired", "closed"].includes(pub) && j.safety === "passed" && (
        <details style={{ marginTop: 10 }}><summary className="small"><b>Renew</b></summary>
          <form action={setJobStatus} style={{ marginTop: 8 }}><H /><input type="hidden" name="op" value="renew" />
            <p className="small muted">Renewing extends this same listing by {j.duration_days} days (from its current end date if it&apos;s still live). Applications and history stay; candidates aren&apos;t alerted again. Paid renewals go through the employer&apos;s checkout on WordPress.</p>
            <div className="field"><label htmlFor="rfund">Paid with</label><select id="rfund" name="funding"><option value="pack">Employer&apos;s pack credit</option><option value="growth">Employer&apos;s Growth credit</option><option value="subscription">Employer&apos;s Business plan allowance</option>{can(staff, "plans.manage") && <option value="waived">Free renewal (needs a reason)</option>}</select></div>
            <div className="field"><label htmlFor="rreason">Reason</label><input id="rreason" name="reason" maxLength={600} /></div>
            <label className="small" style={{ display: "flex", gap: 6, marginBottom: 8 }}><input type="checkbox" name="notify" /> Email the employer</label>
            <button className="btn-a ghost sm">Renew</button>
          </form></details>
      )}
      {can(staff, "jobs.edit") && (
        <details style={{ marginTop: 10 }}><summary className="small"><b>More Actions</b></summary>
          <form action={runChecks} style={{ marginTop: 8 }}><H /><button className="btn-a ghost sm"><Icon name="refresh" size={14} /> Re-run automated checks</button></form>
          <form action={requestReview} style={{ marginTop: 8 }}><H />
            <div className="field"><label htmlFor="rflag">Raise a safety concern</label><select id="rflag" name="flag">{Object.entries(FLAG_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
            <div className="field"><label htmlFor="rfind">What you noticed</label><textarea id="rfind" name="findings" minLength={5} maxLength={2000} style={{ minHeight: 60 }} /></div>
            <label className="small" style={{ display: "flex", gap: 6, marginBottom: 8 }}><input type="checkbox" name="pull" /> Take it off the board while it&apos;s reviewed</label>
            <button className="btn-a ghost sm">Open safety review</button>
          </form>
        </details>
      )}
    </>
  );
}

async function JobApplications({ id }: { id: number }) {
  const rows = (await sql`select a.id, a.stage, a.delivery, a.submitted_at, u.name from job_applications a left join "user" u on u.id = a.candidate_user_id where a.job_id = ${id} order by a.submitted_at desc limit 100`) as { id: number; stage: string; delivery: string; submitted_at: string; name: string | null }[];
  if (!rows.length) return <p className="muted small">No applications for this job.</p>;
  return (
    <ul className="list">{rows.map((a) => (
      <li key={a.id}><span className="grow"><a href={link(BASE, {}, { tab: "applications", open: String(a.id) })}><b>Application #{a.id}</b></a><span>{a.name ?? "Member not copied"} · {day(a.submitted_at)}</span></span>
        <span className="pill muted">{STAGE_LABEL[a.stage]}</span>{a.delivery.startsWith("notification") && <span className="pill warn">Email issue</span>}</li>
    ))}</ul>
  );
}

async function Billing({ j, staff }: { j: JRow; staff: Staff }) {
  const [ledger, pay] = await Promise.all([
    sql`select id, pool, entry, credits, reason, reference, created_at from job_credit_ledger where job_id = ${j.id} order by created_at` as unknown as Promise<{ id: number; pool: string; entry: string; credits: number; reason: string; reference: string; created_at: string }[]>,
    j.payment_id && can(staff, "finance.view") ? (sql`select product_type, amount_minor, currency, paid_at, provider_ref, refund_state from payments where id = ${j.payment_id}` as unknown as Promise<{ product_type: string; amount_minor: number; currency: string; paid_at: string | null; provider_ref: string | null; refund_state: string }[]>) : Promise.resolve([]),
  ]);
  return (
    <>
      <h3>Posting entitlement</h3>
      <dl className="kv">
        <dt>Type</dt><dd><Pill v={ENT_LABEL[j.entitlement as Entitlement]} /></dd>
        <dt>Duration</dt><dd>{j.duration_days} days{j.duration_days >= 365 ? " (Business plan)" : ""}</dd>
        <dt>Effective</dt><dd>{j.activated_at ? `${day(j.activated_at)} to ${day(j.expires_at)}` : "Starts when it goes live"}</dd>
        <dt>Reference</dt><dd>{j.entitlement_ref || "—"}</dd>
        <dt>Linked order</dt><dd>{pay[0] ? <>{money(pay[0].amount_minor, pay[0].currency)} · {pay[0].product_type} · {pay[0].paid_at ? `paid ${day(pay[0].paid_at)}` : "unpaid"}{pay[0].refund_state !== "none" ? ` · refund ${pay[0].refund_state}` : ""}</> : j.payment_id ? (can(staff, "finance.view") ? "Payment record not found" : "Needs the Finance permission to view") : "None recorded"}</dd>
      </dl>
      <h3>Credit transactions</h3>
      {ledger.length ? <ul className="list">{ledger.map((l) => <li key={l.id}><span className="grow"><b>{ENTRY_LABEL[l.entry]} · {POOL_LABEL[l.pool]}</b><span>{l.reason}{l.reference ? ` · ${l.reference}` : ""} · {when(l.created_at)}</span></span><span className="pill muted">{l.entry === "adjusted" && l.credits > 0 ? "+" : ""}{l.credits}</span></li>)}</ul> : <p className="muted small">No credit transactions for this job.</p>}
      <p className="small muted">Refunds are handled in Finance and need the Refunds permission. Credits are never restored automatically; a manual adjustment in Plans &amp; Credits records the reason.</p>
    </>
  );
}

async function JobEvents({ id }: { id: number }) {
  const rows = (await sql`select e.type, e.detail, e.created_at, u.name from job_events e left join "user" u on u.id = e.actor_id where e.job_id = ${id} order by e.created_at desc limit 50`) as { type: string; detail: string; created_at: string; name: string | null }[];
  if (!rows.length) return null;
  return <ul className="timeline">{rows.map((r, i) => <li key={i}><b>{r.type.replace(/[._]/g, " ")}</b> · {r.detail}<span className="muted">{when(r.created_at)}</span></li>)}</ul>;
}

export async function JobForm({ sp, staff, expanded }: { sp: SP; staff: Staff; expanded: boolean }) {
  const editing = sp.edit && /^\d{1,12}$/.test(sp.edit) ? sp.edit : null;
  const [j] = (editing ? await sql`select j.*, u.email employer_email from jobs j left join "user" u on u.id = j.employer_user_id where j.id = ${editing}` : []) as (Job & { employer_email: string | null })[];
  const close = link(BASE, sp, { new: undefined, edit: undefined, expand: undefined, open: editing ?? undefined });
  if (editing && !j) return <aside className="panel drawer"><div className="empty"><b>Job not found.</b><a href={close}>Close</a></div></aside>;
  const v = (k: keyof Job) => (j ? String(j[k] ?? "") : "");
  const household = (sp.entity ?? v("hiring_entity")) === "household";
  const here = link(BASE, sp, {});
  return (
    <aside className={`panel ${expanded ? "" : "drawer"}`} aria-label={editing ? "Edit job" : "Create job"}>
      <div className="drawer-h">
        <div style={{ minWidth: 0 }}><div className="muted small">{editing ? `Job #${editing}` : "New job"}</div><h2>{editing ? "Edit job" : "Create job"}</h2></div>
        <div className="x">
          <a href={link(BASE, sp, { expand: expanded ? undefined : "1" })} aria-label={expanded ? "Smaller view" : "Expand"} title={expanded ? "Smaller view" : "Expand"}><Icon name="external" size={16} /></a>
          <a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a>
        </div>
      </div>
      <form action={saveJob} data-warn>
        <input type="hidden" name="return" value={here} />
        {j && <><input type="hidden" name="job" value={j.id} /><input type="hidden" name="version" value={j.version} /></>}
        <fieldset className="field"><legend>Hiring entity</legend>
          <div className="row-actions" style={{ marginTop: 4 }}>
            <a className={`btn-a sm ${household ? "ghost" : ""}`} href={link(BASE, sp, { entity: "business" })} aria-current={!household ? "true" : undefined}>Business</a>
            <a className={`btn-a sm ${household ? "" : "ghost"}`} href={link(BASE, sp, { entity: "household" })} aria-current={household ? "true" : undefined}>Private household</a>
          </div>
          <input type="hidden" name="hiring_entity" value={household ? "household" : "business"} />
          {household && <span className="hint">Household listings show only a city or service area, never a home address or personal contact details. Applications go through the platform.</span>}
        </fieldset>
        <div className="grid g2" style={{ gap: 10 }}>
          <div className="field"><label htmlFor="fe">Employer (member email or username){j ? <span className="muted"> · current: {j.employer_email ? maskEmail(j.employer_email) : "none"}</span> : null}</label><input id="fe" name="employer" maxLength={200} required={!j} placeholder={j ? "Leave blank to keep" : "employer@example.com"} /></div>
          {!household && <div className="field"><label htmlFor="fl">Linked directory listing # <span className="muted">(optional)</span></label><input id="fl" name="business_listing_wp_id" inputMode="numeric" defaultValue={v("business_listing_wp_id")} /></div>}
        </div>
        <div className="field"><label htmlFor="ft">Job title</label><input id="ft" name="title" required minLength={4} maxLength={160} defaultValue={v("title")} /></div>
        {!household && <div className="field"><label htmlFor="fc">Company name</label><input id="fc" name="company_name" maxLength={160} defaultValue={v("company_name")} /></div>}
        <div className="grid g2" style={{ gap: 10 }}>
          <div className="field"><label htmlFor="fcat">Category</label><select id="fcat" name="category" defaultValue={v("category")}><option value="">Choose…</option>{[...new Set([...CATEGORIES, ...(v("category") ? [v("category")] : [])])].map((c) => <option key={c}>{c}</option>)}</select></div>
          <div className="field"><label htmlFor="fty">Employment type</label><select id="fty" name="employment_type" defaultValue={v("employment_type")}><option value="">Choose…</option>{[...new Set([...EMPLOYMENT_TYPES, ...(v("employment_type") ? [v("employment_type")] : [])])].map((t) => <option key={t}>{t}</option>)}</select></div>
        </div>
        {household && (
          <div className="grid g2" style={{ gap: 10 }}>
            <div className="field"><label htmlFor="fhr">Household role</label><select id="fhr" name="household_role" defaultValue={v("household_role")} required><option value="">Choose…</option>{Object.entries(HOUSEHOLD_ROLE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
            <div className="field"><label htmlFor="fli">Live-in or live-out</label><select id="fli" name="live_in" defaultValue={v("live_in")}><option value="">Not specified</option><option value="live_in">Live-in</option><option value="live_out">Live-out</option></select></div>
          </div>
        )}
        <div className="grid g2" style={{ gap: 10 }}>
          <div className="field"><label htmlFor="fco">Country</label><input id="fco" name="country" maxLength={80} defaultValue={v("country")} /></div>
          <div className="field"><label htmlFor="frg">Region / state</label><input id="frg" name="region" maxLength={100} defaultValue={v("region")} /></div>
          <div className="field"><label htmlFor="fci">{household ? "City or service area" : "City"}</label><input id="fci" name="city" maxLength={100} defaultValue={v("city")} /></div>
          <div className="field"><label htmlFor="fwa">Work arrangement</label><select id="fwa" name="work_arrangement" defaultValue={v("work_arrangement") || "onsite"}>{Object.entries(ARRANGEMENT).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        </div>
        <div className="grid g2" style={{ gap: 10 }}>
          <div className="field"><label htmlFor="fmin">Pay minimum</label><input id="fmin" name="salary_min" inputMode="decimal" defaultValue={v("salary_min")} /></div>
          <div className="field"><label htmlFor="fmax">Pay maximum</label><input id="fmax" name="salary_max" inputMode="decimal" defaultValue={v("salary_max")} /></div>
          <div className="field"><label htmlFor="fcur">Currency</label><input id="fcur" name="currency" maxLength={3} defaultValue={v("currency") || "USD"} /></div>
          <div className="field"><label htmlFor="fpf">Pay frequency</label><select id="fpf" name="pay_frequency" defaultValue={v("pay_frequency")}><option value="">Not stated</option>{Object.entries(PAY_FREQ).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        </div>
        <div className="field"><label htmlFor="fsch">{household ? "Schedule" : "Schedule"}</label><input id="fsch" name="schedule" maxLength={300} defaultValue={v("schedule")} placeholder="e.g. Mon–Fri, 9–5" /></div>
        {household && <div className="field"><label htmlFor="fwh">Working hours</label><input id="fwh" name="working_hours" maxLength={300} defaultValue={v("working_hours")} /></div>}
        <div className="field"><label htmlFor="fd">Description</label><textarea id="fd" name="description" required minLength={30} maxLength={20000} defaultValue={j ? plain(j.description, 20000) : ""} style={{ minHeight: 120 }} /></div>
        <div className="field"><label htmlFor="fr">Responsibilities</label><textarea id="fr" name="responsibilities" maxLength={8000} defaultValue={v("responsibilities")} /></div>
        <div className="field"><label htmlFor="frq">Requirements</label><textarea id="frq" name="requirements" maxLength={8000} defaultValue={v("requirements")} /></div>
        <div className="field"><label htmlFor="fb">Benefits</label><textarea id="fb" name="benefits" maxLength={4000} defaultValue={v("benefits")} /></div>
        {household && <>
          <div className="field"><label htmlFor="fhd">Duties</label><textarea id="fhd" name="household_duties" maxLength={4000} defaultValue={v("household_duties")} /></div>
          <div className="field"><label htmlFor="fhq">Household requirements</label><textarea id="fhq" name="household_requirements" maxLength={4000} defaultValue={v("household_requirements")} placeholder="e.g. CPR certified, non-smoker, comfortable with pets" /></div>
        </>}
        <div className="grid g2" style={{ gap: 10 }}>
          <div className="field"><label htmlFor="fam">How people apply</label><select id="fam" name="application_method" defaultValue={v("application_method") || "platform"}><option value="platform">Through Tokunbo Jobs</option><option value="external">Employer&apos;s own https link</option></select><span className="hint">Applications through the platform never reveal the employer&apos;s email.</span></div>
          <div className="field"><label htmlFor="fau">External application link</label><input id="fau" name="application_url" type="url" maxLength={500} defaultValue={v("application_url")} placeholder="https://" /></div>
        </div>
        <div className="field"><label htmlFor="fdur">Posting length (days)</label><input id="fdur" name="duration_days" inputMode="numeric" defaultValue={v("duration_days") || "90"} /><span className="hint">90 days for single posts and packs, 365 for the Business plan. Expiry is counted from when the job actually goes live.</span></div>
        {!j ? (
          <fieldset className="field"><legend>Payment</legend>
            <select name="funding" defaultValue="pay" aria-label="How this posting is paid for">
              <option value="draft">Save as draft</option>
              <option value="pay">Employer pays at checkout (awaiting payment)</option>
              <option value="pack_credit">Use one of the employer&apos;s pack credits</option>
              <option value="growth_credit">Use one of the employer&apos;s Growth credits</option>
              <option value="subscription">Use the employer&apos;s Business plan allowance</option>
              {can(staff, "plans.manage") && <option value="waived">Waive the fee (needs a reason)</option>}
            </select>
            <input name="waiver_reason" maxLength={500} placeholder="Waiver reason (audited)" aria-label="Waiver reason" style={{ marginTop: 6 }} />
            <span className="hint">Credits are reserved now and used when the job goes live; they&apos;re released if it&apos;s rejected or archived first. Every job still needs a safety review before publishing.</span>
          </fieldset>
        ) : (
          <div className="field"><label htmlFor="fer">Reason for the edit <span className="muted">(optional, kept with the revision)</span></label><input id="fer" name="edit_reason" maxLength={300} /><span className="hint">Changes to the title, text, pay or application link of a held or live job go back for a safety recheck.</span></div>
        )}
        <div className="row-actions"><button className="btn-a">{j ? "Save changes" : "Create job"}</button><a className="btn-a ghost" href={close}>Cancel</a></div>
      </form>
    </aside>
  );
}
