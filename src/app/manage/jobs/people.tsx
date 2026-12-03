import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { day, when, maskEmail, money } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { PUB_LABEL, STAGE_LABEL, POOL_LABEL, type Publication } from "@/lib/admin/jobs";
import { restrictEmployer, liftRestriction, setEmployer, employerTeam, candidateStatus, requestCorrection, jobNote } from "./actions";

type SP = Record<string, string | undefined>;
const BASE = "/manage/jobs/";
const PER = 25;
const VER: Record<string, [string, string]> = { unverified: ["Unverified", "muted"], pending: ["Verification pending", "warn"], verified: ["Verified employer", "ok"], rejected: ["Verification rejected", "bad"] };
const Pill = ({ v }: { v: [string, string] }) => <span className={`pill ${v[1]}`}>{v[0]}</span>;

// ---------- Employers ----------

export async function Employers({ sp, staff }: { sp: SP; staff: Staff }) {
  const page = pageNum(sp.page);
  const q = (sp.q ?? "").trim().slice(0, 80);
  const like = `%${q}%`;
  const f = {
    entity: ["business", "household"].includes(sp.entity ?? "") ? sp.entity! : "", ver: VER[sp.ver ?? ""] ? sp.ver! : "",
    country: (sp.country ?? "").slice(0, 80), active: sp.active === "1", restricted: sp.restricted === "1", plan: ["pack", "growth", "subscription"].includes(sp.plan ?? "") ? sp.plan! : "",
  };
  const rows = (await sql`select * from (
      select e.user_id, e.hiring_entity, e.verification, u.name, u.email, u.username,
        (select count(*)::int from jobs j where j.employer_user_id = e.user_id and j.publication = 'live' and j.expires_at > now()) live,
        (select count(*)::int from jobs j where j.employer_user_id = e.user_id) total,
        (select string_agg(distinct j.country, ', ') from jobs j where j.employer_user_id = e.user_id and j.country <> '') countries,
        (select string_agg(distinct b.pool, ',') from job_credit_balances b where b.employer_user_id = e.user_id and b.available > 0) plans,
        exists (select 1 from employer_restrictions r where r.employer_user_id = e.user_id and r.lifted_at is null) restricted
      from employer_profiles e join "user" u on u.id = e.user_id) x
    where (${q} = '' or x.name ilike ${like} or x.email ilike ${like} or coalesce(x.username, '') ilike ${like})
      and (${f.entity} = '' or x.hiring_entity = ${f.entity}) and (${f.ver} = '' or x.verification = ${f.ver})
      and (${f.country} = '' or coalesce(x.countries, '') ilike ${`%${f.country}%`}) and (not ${f.active} or x.live > 0)
      and (not ${f.restricted} or x.restricted) and (${f.plan} = '' or coalesce(x.plans, '') like ${`%${f.plan}%`})
    order by x.live desc, lower(x.name) limit ${PER + 1} offset ${(page - 1) * PER}`) as { user_id: string; hiring_entity: string; verification: string; name: string; email: string; live: number; total: number; countries: string | null; plans: string | null; restricted: boolean }[];
  const shown = rows.slice(0, PER);
  const filtered = Object.values(f).some(Boolean) || q;
  const pii = can(staff, "members.pii");
  return (
    <>
      <form className="filters" method="get">
        <input type="hidden" name="tab" value="employers" />
        <input type="search" name="q" defaultValue={q} placeholder="Employer, member or organisation" aria-label="Search employers" />
        <select name="entity" defaultValue={f.entity} aria-label="Business or household"><option value="">Businesses and households</option><option value="business">Businesses</option><option value="household">Private households</option></select>
        <select name="ver" defaultValue={f.ver} aria-label="Verification status"><option value="">Any verification</option>{Object.entries(VER).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select>
        <button className="btn-a ghost">Apply</button>
        {filtered && <a className="btn-a ghost" href={link(BASE, { tab: "employers" })}>Clear</a>}
        <details className="more" open={Boolean(f.country || f.active || f.restricted || f.plan)}><summary>More filters</summary><div>
          <input name="country" defaultValue={f.country} placeholder="Country" aria-label="Country" />
          <select name="active" defaultValue={f.active ? "1" : ""} aria-label="Active jobs"><option value="">With or without live jobs</option><option value="1">Has live jobs</option></select>
          <select name="plan" defaultValue={f.plan} aria-label="Hiring plan"><option value="">Any hiring plan</option>{Object.entries(POOL_LABEL).map(([k, v]) => <option key={k} value={k}>Has {v.toLowerCase()} credits</option>)}</select>
          <select name="restricted" defaultValue={f.restricted ? "1" : ""} aria-label="Safety restrictions"><option value="">Any restriction state</option><option value="1">Hiring restricted</option></select>
        </div></details>
      </form>
      {shown.length === 0 ? <div className="empty"><b>{filtered ? "No employers match." : "No employers yet."}</b>{filtered ? "Try clearing a filter." : "Members appear here when they post a job, buy credits or open the employer workspace."}</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Employer</th><th>Type</th><th>Verification</th><th>Live jobs</th><th className="wide-only">Credits</th><th><span className="sr-only">Open</span></th></tr></thead>
          <tbody>{shown.map((e) => (
            <tr key={e.user_id} className={sp.open === e.user_id ? "sel" : undefined}>
              <td><a className="ttl" href={link(BASE, sp, { open: e.user_id })}>{e.name}</a><span className="sub">{pii ? e.email : maskEmail(e.email)}{e.countries ? ` · ${e.countries}` : ""}</span></td>
              <td className="small">{e.hiring_entity === "household" ? "Household" : "Business"}</td>
              <td><Pill v={VER[e.verification]!} />{e.restricted && <span className="sub"><span className="pill bad">Hiring restricted</span></span>}</td>
              <td>{e.live}<span className="sub">{e.total} total</span></td>
              <td className="small wide-only">{e.plans ? e.plans.split(",").map((p) => POOL_LABEL[p]).join(", ") : "—"}</td>
              <td><a className="btn-a ghost sm" href={link(BASE, sp, { open: e.user_id })}>Open</a></td>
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

export async function EmployerPanel({ id, sp, staff }: { id: string; sp: SP; staff: Staff }) {
  const close = link(BASE, sp, { open: undefined });
  const [e] = (await sql`select e.*, u.name, u.email, u.username, u."createdAt" joined from employer_profiles e join "user" u on u.id = e.user_id where e.user_id = ${id}`) as { user_id: string; hiring_entity: string; verification: string; workspace_at: string | null; name: string; email: string; username: string | null; joined: string }[];
  if (!e) return <aside className="panel drawer"><div className="empty"><b>Employer not found.</b><a href={close}>Close</a></div></aside>;
  const here = link(BASE, sp, {});
  const pii = can(staff, "members.pii");
  const [jobs, team, rest, bal, orders, support, apps, listings] = await Promise.all([
    sql`select id, title, publication, safety, expires_at from jobs where employer_user_id = ${id} order by created_at desc limit 50` as unknown as Promise<{ id: number; title: string; publication: Publication; safety: string; expires_at: string | null }[]>,
    sql`select t.member_user_id, t.role, u.name, u.email from employer_team t join "user" u on u.id = t.member_user_id where t.employer_user_id = ${id}` as unknown as Promise<{ member_user_id: string; role: string; name: string; email: string }[]>,
    sql`select r.*, c.name by_name from employer_restrictions r left join "user" c on c.id = r.created_by where r.employer_user_id = ${id} order by r.created_at desc` as unknown as Promise<{ id: number; new_posting: boolean; existing_jobs: boolean; candidate_discovery: boolean; messaging: boolean; reason: string; created_at: string; lifted_at: string | null; lift_reason: string; by_name: string | null }[]>,
    sql`select * from job_credit_balances where employer_user_id = ${id}` as unknown as Promise<{ pool: string; available: number; issued: number; consumed: number; expires_at: string | null }[]>,
    can(staff, "finance.view") ? (sql`select product_type, amount_minor, currency, paid_at, refund_state from payments where user_id = ${id} and product_type in ('job','job_renew','job_pack','job_pack10','job_growth','hire_monthly','featured_job','search7','search30','search30_enh') order by created_at desc limit 20` as unknown as Promise<{ product_type: string; amount_minor: number; currency: string; paid_at: string | null; refund_state: string }[]>) : Promise.resolve(null),
    sql`select id, subject, status, received_at from support_messages where user_id = ${id} order by received_at desc limit 10` as unknown as Promise<{ id: number; subject: string; status: string; received_at: string }[]>,
    sql`select count(*)::int n, count(*) filter (where a.submitted_at > now() - interval '30 days')::int recent from job_applications a join jobs j on j.id = a.job_id where j.employer_user_id = ${id}` as unknown as Promise<{ n: number; recent: number }[]>,
    sql`select l.wp_id, l.name from listings l join "user" u on u."wpUserId" = l.owner_wp_user where u.id = ${id} limit 10` as unknown as Promise<{ wp_id: number; name: string }[]>,
  ]);
  const active = rest.filter((r) => !r.lifted_at);
  const scope = (r: (typeof rest)[number]) => [r.new_posting && "new posts", r.existing_jobs && "existing jobs", r.candidate_discovery && "candidate search", r.messaging && "messaging"].filter(Boolean).join(", ");
  const H = () => <><input type="hidden" name="employer" value={id} /><input type="hidden" name="return" value={here} /></>;
  return (
    <aside className="panel drawer" aria-label="Employer details">
      <div className="drawer-h">
        <span className="thumb" style={{ width: 52, height: 52 }}><Icon name={e.hiring_entity === "household" ? "home" : "briefcase"} /></span>
        <div style={{ minWidth: 0 }}>
          <div className="muted small">{e.hiring_entity === "household" ? "Private household employer" : "Business employer"} · member since {day(e.joined)}</div>
          <h2>{e.name}</h2>
          <div className="muted small">{pii ? e.email : maskEmail(e.email)}{e.username ? ` · @${e.username}` : ""}</div>
          <div className="states"><Pill v={VER[e.verification]!} />{active.length ? <span className="pill bad">Hiring restricted</span> : <span className="pill ok">Hiring allowed</span>}</div>
        </div>
        <div className="x"><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div>
      </div>
      <div className="row-actions" style={{ marginTop: 0, flexWrap: "wrap" }}>
        <a className="btn-a ghost sm" href={`/manage/members/?open=${id}`}>View Account</a>
        <a className="btn-a ghost sm" href={link(BASE, {}, { q: e.name })}>View Jobs</a>
        <a className="btn-a ghost sm" href={`/manage/support/?q=${encodeURIComponent(e.email)}`}>Open Support Case</a>
      </div>
      <dl className="kv">
        <dt>Directory</dt><dd>{listings.length ? listings.map((l) => <div key={l.wp_id}><a href={`/manage/directory/?open=${l.wp_id}`}>{l.name}</a></div>) : "No owned listings"}</dd>
        <dt>Applications</dt><dd>{apps[0]!.n} received · {apps[0]!.recent} in the last 30 days</dd>
        <dt>Employer workspace</dt><dd>{e.workspace_at ? `Opened ${day(e.workspace_at)}` : "Not opened"}</dd>
      </dl>
      <h3>Jobs</h3>
      {jobs.length ? <ul className="list">{jobs.map((j) => <li key={j.id}><span className="grow"><a href={link(BASE, {}, { open: String(j.id) })}><b>{j.title}</b></a><span>#{j.id}{j.expires_at ? ` · ends ${day(j.expires_at)}` : ""}</span></span><Pill v={PUB_LABEL[j.publication]} />{j.safety === "held" && <span className="pill bad">Held</span>}</li>)}</ul> : <p className="muted small">No jobs.</p>}
      <h3>Plan and posting credits</h3>
      {bal.length ? <ul className="list">{bal.map((b) => <li key={b.pool}><span className="grow"><b>{POOL_LABEL[b.pool]}</b><span>{b.issued} issued · {b.consumed} used{b.expires_at ? ` · expires ${day(b.expires_at)}` : ""}</span></span><span className="pill">{b.available} available</span></li>)}</ul> : <p className="muted small">No credits or plan.</p>}
      <h3>Orders</h3>
      {orders === null ? <p className="muted small">Needs the Finance permission.</p> : orders.length ? <ul className="list">{orders.map((o, i) => <li key={i}><span className="grow"><b>{o.product_type}</b><span>{o.paid_at ? `Paid ${day(o.paid_at)}` : "Unpaid"}{o.refund_state !== "none" ? ` · refund ${o.refund_state}` : ""}</span></span><span className="pill muted">{money(o.amount_minor, o.currency)}</span></li>)}</ul> : <p className="muted small">No job orders recorded.</p>}
      <h3>Support cases</h3>
      {support.length ? <ul className="list">{support.map((s) => <li key={s.id}><span className="grow"><a href={`/manage/support/?open=${s.id}`}><b>{s.subject || "(no subject)"}</b></a><span>{day(s.received_at)}</span></span><span className="pill muted">{s.status}</span></li>)}</ul> : <p className="muted small">No support cases.</p>}
      <h3>Authorised employer team</h3>
      {team.length ? <ul className="list">{team.map((t) => <li key={t.member_user_id}><span className="grow"><b>{t.name}</b><span>{t.role} · {pii ? t.email : maskEmail(t.email)}</span></span>
        {can(staff, "employers.restrict") && <form action={employerTeam}><H /><input type="hidden" name="op" value="remove" /><input type="hidden" name="member" value={t.member_user_id} /><button className="btn-a ghost sm" data-confirm={`Remove ${t.name} from this employer's team?`}>Remove</button></form>}</li>)}</ul> : <p className="muted small">Only the account holder.</p>}
      {can(staff, "employers.restrict") && (
        <details><summary className="small"><b>Manage Authorized Employer Team</b></summary>
          <form action={employerTeam} className="filters" style={{ marginTop: 8 }}><H /><input type="hidden" name="op" value="add" />
            <input name="member" placeholder="Member email or username" aria-label="Member to authorise" required /><select name="role" aria-label="Role"><option value="recruiter">Recruiter</option><option value="admin">Admin</option></select><button className="btn-a ghost sm">Add</button></form></details>
      )}
      <h3 style={{ marginTop: 12 }}>Safety actions</h3>
      {rest.length ? <ul className="list">{rest.map((r) => (
        <li key={r.id} style={{ display: "block" }}>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}><b>Blocks {scope(r)}</b><span className={`pill ${r.lifted_at ? "muted" : "bad"}`}>{r.lifted_at ? "Lifted" : "Active"}</span></div>
          <div className="small muted">{r.reason} · {r.by_name ?? "staff"} · {day(r.created_at)}{r.lifted_at ? ` · lifted ${day(r.lifted_at)}: ${r.lift_reason}` : ""}</div>
          {!r.lifted_at && can(staff, "employers.restrict") && <form action={liftRestriction} className="filters" style={{ marginTop: 6 }}><input type="hidden" name="restriction" value={r.id} /><input type="hidden" name="return" value={here} /><input name="reason" placeholder="Why it's lifted" aria-label="Reason for lifting" required /><button className="btn-a ghost sm">Restore Hiring</button></form>}
        </li>
      ))}</ul> : <p className="muted small">No restrictions.</p>}
      {can(staff, "employers.restrict") && (
        <>
          <details style={{ marginTop: 8 }}><summary className="small"><b>Restrict Hiring</b></summary>
            <form action={restrictEmployer} style={{ marginTop: 8 }} data-warn><H />
              <p className="small muted">Choose exactly what to block. This never suspends the member account; use Members for that.</p>
              {[["new_posting", "New job posts"], ["existing_jobs", "Existing jobs (hidden from the public board)"], ["candidate_discovery", "Candidate search and discovery"], ["messaging", "Messaging candidates"]].map(([k, l]) => <label key={k} className="small" style={{ display: "flex", gap: 6 }}><input type="checkbox" name={k} /> {l}</label>)}
              <div className="field" style={{ marginTop: 6 }}><label htmlFor="rr">Reason</label><textarea id="rr" name="reason" required minLength={5} maxLength={1000} style={{ minHeight: 60 }} /></div>
              <button className="btn-a wine sm">Restrict</button>
            </form></details>
          <details style={{ marginTop: 8 }}><summary className="small"><b>Review Business Link and verification</b></summary>
            <form action={setEmployer} style={{ marginTop: 8 }}><H />
              <div className="grid g2" style={{ gap: 10 }}>
                <div className="field"><label htmlFor="ev">Verification</label><select id="ev" name="verification" defaultValue={e.verification}>{Object.entries(VER).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select></div>
                <div className="field"><label htmlFor="eh">Employer type</label><select id="eh" name="hiring_entity" defaultValue={e.hiring_entity}><option value="business">Business</option><option value="household">Private household</option></select></div>
              </div>
              <div className="field"><label htmlFor="evr">How it was checked</label><input id="evr" name="reason" maxLength={600} placeholder="Registry number, call to listed number, documents seen" /></div>
              <button className="btn-a ghost sm">Save</button>
            </form></details>
        </>
      )}
      <h3 style={{ marginTop: 12 }}>Internal notes and audit history</h3>
      <form action={jobNote}><input type="hidden" name="type" value="employer" /><input type="hidden" name="id" value={id} /><input type="hidden" name="return" value={here} />
        <div className="field note-mode"><label htmlFor="enote">Internal note <span className="muted">(staff only)</span></label><textarea id="enote" name="note" required minLength={2} maxLength={5000} style={{ minHeight: 60 }} /></div>
        <button className="btn-a ghost sm">Add note</button></form>
      <RecordTimeline type="employer" id={id} />
    </aside>
  );
}

// ---------- Candidates ----------

type Prof = { headline?: string; summary?: string; skills?: string; titles?: string; city?: string; state?: string; country?: string; avail?: string; years?: string; remote?: string; relocate?: number; cats?: string[]; types?: string[]; work?: Record<string, string>[]; edu?: Record<string, string>[]; certs?: string; langs?: string; edu_level?: string; pay?: string; auth?: string };

export async function Candidates({ sp, staff }: { sp: SP; staff: Staff }) {
  const page = pageNum(sp.page);
  const q = (sp.q ?? "").trim().slice(0, 80);
  const like = `%${q}%`;
  const f = {
    vis: ["discoverable", "hidden"].includes(sp.vis ?? "") ? sp.vis! : "", status: ["active", "restricted"].includes(sp.status ?? "") ? sp.status! : "",
    loc: (sp.loc ?? "").slice(0, 80), role: (sp.role ?? "").slice(0, 80), skill: (sp.skill ?? "").slice(0, 80), avail: (sp.avail ?? "").slice(0, 40),
    updated: ["30", "90", "365"].includes(sp.updated ?? "") ? Number(sp.updated) : 0,
  };
  const rows = (await sql`select * from (
      select c.user_id, c.profile, c.discoverable, c.open_to_work, c.admin_status, c.profile_updated_at, u.name, u.username,
        (select count(*)::int from job_applications a where a.candidate_user_id = c.user_id) apps
      from candidate_profiles c join "user" u on u.id = c.user_id) x
    where (${q} = '' or x.name ilike ${like} or coalesce(x.username, '') ilike ${like})
      and (${f.vis} = '' or x.discoverable = ${f.vis === "discoverable"}) and (${f.status} = '' or x.admin_status = ${f.status})
      and (${f.loc} = '' or concat_ws(' ', x.profile->>'city', x.profile->>'state', x.profile->>'country') ilike ${`%${f.loc}%`})
      and (${f.role} = '' or concat_ws(' ', x.profile->>'titles', x.profile->>'cats', x.profile->>'headline') ilike ${`%${f.role}%`})
      and (${f.skill} = '' or coalesce(x.profile->>'skills', '') ilike ${`%${f.skill}%`}) and (${f.avail} = '' or coalesce(x.profile->>'avail', '') ilike ${`%${f.avail}%`})
      and (${f.updated} = 0 or x.profile_updated_at > now() - make_interval(days => ${f.updated}))
    order by x.profile_updated_at desc nulls last limit ${PER + 1} offset ${(page - 1) * PER}`) as { user_id: string; profile: Prof; discoverable: boolean; open_to_work: boolean; admin_status: string; profile_updated_at: string | null; name: string; apps: number }[];
  const shown = rows.slice(0, PER);
  const filtered = Object.values(f).some(Boolean) || q;
  void staff;
  return (
    <>
      <p className="small muted">For profile support and visibility. Staff see the candidate&apos;s chosen visibility; contact details and resumes need the Access Resumes permission and every view is logged. Job seekers use the site free.</p>
      <form className="filters" method="get">
        <input type="hidden" name="tab" value="candidates" />
        <input type="search" name="q" defaultValue={q} placeholder="Candidate name or username" aria-label="Search candidates" />
        <select name="vis" defaultValue={f.vis} aria-label="Discoverability preference"><option value="">Any visibility</option><option value="discoverable">Discoverable by employers</option><option value="hidden">Not discoverable</option></select>
        <select name="status" defaultValue={f.status} aria-label="Profile status"><option value="">Any profile status</option><option value="active">Active</option><option value="restricted">Restricted</option></select>
        <button className="btn-a ghost">Apply</button>
        {filtered && <a className="btn-a ghost" href={link(BASE, { tab: "candidates" })}>Clear</a>}
        <details className="more" open={Boolean(f.loc || f.role || f.skill || f.avail || f.updated)}><summary>More filters</summary><div>
          <input name="loc" defaultValue={f.loc} placeholder="Country or city" aria-label="Location" />
          <input name="role" defaultValue={f.role} placeholder="Role or category" aria-label="Role or category" />
          <input name="skill" defaultValue={f.skill} placeholder="Skill" aria-label="Skill" />
          <input name="avail" defaultValue={f.avail} placeholder="Availability" aria-label="Availability" />
          <select name="updated" defaultValue={f.updated || ""} aria-label="Last updated"><option value="">Updated any time</option><option value="30">In 30 days</option><option value="90">In 90 days</option><option value="365">In a year</option></select>
        </div></details>
      </form>
      {shown.length === 0 ? <div className="empty"><b>{filtered ? "No candidates match." : "No candidate profiles yet."}</b>{filtered ? "Try clearing a filter." : "Profiles appear when members build one on the job seeker page."}</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Candidate</th><th>Location</th><th>Visibility</th><th className="wide-only">Updated</th><th><span className="sr-only">Open</span></th></tr></thead>
          <tbody>{shown.map((c) => (
            <tr key={c.user_id} className={sp.open === c.user_id ? "sel" : undefined}>
              <td><a className="ttl" href={link(BASE, sp, { open: c.user_id })}>{c.name}</a><span className="sub">{c.profile.headline || c.profile.titles || "No headline"} · {c.apps} application{c.apps === 1 ? "" : "s"}</span></td>
              <td className="small">{[c.profile.city, c.profile.country].filter(Boolean).join(", ") || "—"}</td>
              <td><span className={`pill ${c.discoverable ? "ok" : "muted"}`}>{c.discoverable ? "Discoverable" : "Not discoverable"}</span>{c.admin_status === "restricted" && <span className="sub"><span className="pill bad">Restricted</span></span>}</td>
              <td className="small wide-only">{c.profile_updated_at ? day(c.profile_updated_at) : "—"}</td>
              <td><a className="btn-a ghost sm" href={link(BASE, sp, { open: c.user_id })}>Open</a></td>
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

export async function CandidatePanel({ id, sp, staff }: { id: string; sp: SP; staff: Staff }) {
  const close = link(BASE, sp, { open: undefined, preview: undefined });
  const [c] = (await sql`select c.*, u.name, u.username, (select length(r.html) from candidate_resumes r where r.user_id = c.user_id) resume_len,
      (select r.updated_at from candidate_resumes r where r.user_id = c.user_id) resume_at
    from candidate_profiles c join "user" u on u.id = c.user_id where c.user_id = ${id}`) as { user_id: string; profile: Prof; contact: Record<string, string>; discoverable: boolean; open_to_work: boolean; admin_status: string; restriction_reason: string; profile_updated_at: string | null; imported_at: string; name: string; username: string | null; resume_len: number | null; resume_at: string | null }[];
  if (!c) return <aside className="panel drawer"><div className="empty"><b>Candidate not found.</b><a href={close}>Close</a></div></aside>;
  const here = link(BASE, sp, {});
  const resumes = can(staff, "candidates.resumes");
  const preview = sp.preview === "employer";
  const p = c.profile;
  const [apps, support, access] = await Promise.all([
    sql`select a.id, a.stage, a.submitted_at, j.title, j.id job_id from job_applications a join jobs j on j.id = a.job_id where a.candidate_user_id = ${id} order by a.submitted_at desc limit 30` as unknown as Promise<{ id: number; stage: string; submitted_at: string; title: string; job_id: number }[]>,
    sql`select id, subject, status, received_at from support_messages where user_id = ${id} and (topic ilike '%job%' or subject ilike '%job%' or subject ilike '%resume%' or subject ilike '%profile%') order by received_at desc limit 10` as unknown as Promise<{ id: number; subject: string; status: string; received_at: string }[]>,
    sql`select at, actor_label, action from admin_audit where object_type = 'candidate' and object_id = ${id} and action like 'candidate.%' order by at desc limit 20` as unknown as Promise<{ at: string; actor_label: string; action: string }[]>,
  ]);
  const list = (v: unknown) => (Array.isArray(v) ? v.join(", ") : String(v ?? "")) || "—";
  return (
    <aside className="panel drawer" aria-label="Candidate details">
      <div className="drawer-h">
        <span className="thumb" style={{ width: 52, height: 52 }}><Icon name="user" /></span>
        <div style={{ minWidth: 0 }}>
          <div className="muted small">Candidate · member {c.username ? `@${c.username}` : c.user_id}</div>
          <h2>{c.name}</h2>
          <div className="muted small">{p.headline || "No headline"}</div>
          <div className="states"><span className={`pill ${c.discoverable ? "ok" : "muted"}`}>{c.discoverable ? "Discoverable (candidate's choice)" : "Not discoverable (candidate's choice)"}</span>{c.open_to_work && <span className="pill">Open to work</span>}{c.admin_status === "restricted" && <span className="pill bad">Restricted by staff</span>}</div>
        </div>
        <div className="x"><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div>
      </div>
      <div className="row-actions" style={{ marginTop: 0, flexWrap: "wrap" }}>
        <a className="btn-a ghost sm" href={link(BASE, sp, { preview: preview ? undefined : "employer" })}>{preview ? "Back to staff view" : "Preview Employer-Visible Profile"}</a>
        <a className="btn-a ghost sm" href={`/manage/members/?open=${id}`}>Linked member</a>
        <a className="btn-a ghost sm" href={`/manage/support/?q=${encodeURIComponent(c.name)}`}>Open Support Case</a>
      </div>
      {preview ? (
        <div className="panel" style={{ background: "var(--a-bg)" }}>
          {!c.discoverable || c.admin_status === "restricted" ? <p className="muted">Employers can&apos;t find this profile in candidate search{c.admin_status === "restricted" ? " (restricted by staff)" : " (the candidate chose not to be discoverable)"}. They only see what the candidate sends with an application.</p> : (
            <>
              <h3 style={{ marginTop: 0 }}>{c.contact.first ? `${c.contact.first} ${String(c.contact.last ?? "").slice(0, 1)}.` : c.name.split(" ")[0]}</h3>
              <p>{p.headline}</p>
              <dl className="kv"><dt>Location</dt><dd>{[p.city, p.country].filter(Boolean).join(", ") || "—"}</dd><dt>Roles</dt><dd>{list(p.titles)} · {list(p.cats)}</dd><dt>Skills</dt><dd>{p.skills || "—"}</dd><dt>Experience</dt><dd>{p.years ? `${p.years} years` : "—"}</dd><dt>Availability</dt><dd>{p.avail || "—"}</dd></dl>
              <p className="small muted">Contact details and resume are shown to employers with an active candidate-search pass only, as on WordPress.</p>
            </>
          )}
        </div>
      ) : (
        <>
          <dl className="kv">
            <dt>Summary</dt><dd style={{ whiteSpace: "pre-line" }}>{p.summary || "—"}</dd>
            <dt>Skills</dt><dd>{p.skills || "—"}</dd>
            <dt>Preferred roles</dt><dd>{list(p.titles)}</dd>
            <dt>Categories</dt><dd>{list(p.cats)}</dd>
            <dt>Work arrangement</dt><dd>{list(p.types)}{p.remote ? ` · remote: ${p.remote}` : ""}{p.relocate ? " · open to relocating" : ""}</dd>
            <dt>Availability</dt><dd>{p.avail || "—"}</dd>
            <dt>Experience</dt><dd>{p.years ? `${p.years} years` : "—"}{Array.isArray(p.work) && p.work.length ? <ul>{p.work.map((w, i) => <li key={i}>{[w.title, w.company, w.from, w.to].filter(Boolean).join(" · ")}</li>)}</ul> : null}</dd>
            <dt>Education</dt><dd>{p.edu_level || "—"}{Array.isArray(p.edu) && p.edu.length ? <ul>{p.edu.map((e, i) => <li key={i}>{Object.values(e).filter(Boolean).join(" · ")}</li>)}</ul> : null}</dd>
            <dt>Certifications</dt><dd>{p.certs || "—"}</dd>
            <dt>Location</dt><dd>{[p.city, p.state, p.country].filter(Boolean).join(", ") || "—"}</dd>
            <dt>Contact</dt><dd>{resumes ? <>{c.contact.email || "—"}{c.contact.phone ? ` · ${c.contact.phone}` : ""}</> : <span className="muted">Hidden. Needs the Access Resumes permission.</span>}</dd>
            <dt>Resume</dt><dd>{c.resume_len ? (resumes ? <a href={`/manage/jobs/resume/${encodeURIComponent(id)}/`} target="_blank" rel="noopener">Open resume-builder document</a> : <span className="muted">Builder resume on file. Needs the Access Resumes permission.</span>) : "No builder resume"}{c.resume_at ? <span className="muted"> · updated {day(c.resume_at)}</span> : null}<div className="small muted">Uploaded resume files are still on WordPress private storage and haven&apos;t been copied.</div></dd>
            <dt>Profile updated</dt><dd>{c.profile_updated_at ? when(c.profile_updated_at) : "—"}</dd>
          </dl>
          {c.admin_status === "restricted" && <p className="banner small">Restricted: {c.restriction_reason}</p>}
          <h3>Applications</h3>
          {apps.length ? <ul className="list">{apps.map((a) => <li key={a.id}><span className="grow"><a href={link(BASE, {}, { tab: "applications", open: String(a.id) })}><b>{a.title}</b></a><span>#{a.id} · {day(a.submitted_at)}</span></span><span className="pill muted">{STAGE_LABEL[a.stage]}</span></li>)}</ul> : <p className="muted small">No applications.</p>}
          <h3>Support history</h3>
          {support.length ? <ul className="list">{support.map((s) => <li key={s.id}><span className="grow"><a href={`/manage/support/?open=${s.id}`}><b>{s.subject}</b></a><span>{day(s.received_at)}</span></span><span className="pill muted">{s.status}</span></li>)}</ul> : <p className="muted small">No job-related support cases.</p>}
          <h3>Consent and access history</h3>
          <p className="small muted">Visibility is the candidate&apos;s own setting{c.profile_updated_at ? `, last saved ${day(c.profile_updated_at)}` : ""}. Staff can restrict a profile but never make it discoverable.</p>
          {access.length ? <ul className="timeline">{access.map((a, i) => <li key={i}><b>{a.actor_label}</b> {a.action.replace("candidate.", "").replace(/_/g, " ")}<span className="muted">{when(a.at)}</span></li>)}</ul> : <p className="muted small">No staff access recorded yet.</p>}
          <details style={{ marginTop: 10 }}><summary className="small"><b>Request Profile Correction</b></summary>
            <form action={requestCorrection} style={{ marginTop: 8 }}><input type="hidden" name="candidate" value={id} /><input type="hidden" name="return" value={here} />
              <div className="field"><label htmlFor="cm">Message to the candidate</label><textarea id="cm" name="message" required minLength={10} maxLength={3000} style={{ minHeight: 60 }} /></div>
              <p className="small muted">Staff don&apos;t change qualifications, history or application answers. The candidate edits their own profile.</p>
              <button className="btn-a ghost sm">Send request</button></form></details>
          {can(staff, "jobs.safety") && (
            <details style={{ marginTop: 8 }}><summary className="small"><b>{c.admin_status === "restricted" ? "Restore Profile" : "Restrict Profile"}</b></summary>
              <form action={candidateStatus} style={{ marginTop: 8 }} data-warn><input type="hidden" name="candidate" value={id} /><input type="hidden" name="return" value={here} /><input type="hidden" name="to" value={c.admin_status === "restricted" ? "active" : "restricted"} />
                <div className="field"><label htmlFor="cr">Reason</label><input id="cr" name="reason" required minLength={5} maxLength={1000} /></div>
                <button className="btn-a ghost sm">{c.admin_status === "restricted" ? "Restore" : "Restrict"}</button></form></details>
          )}
          <h3 style={{ marginTop: 12 }}>Notes</h3>
          <form action={jobNote}><input type="hidden" name="type" value="candidate" /><input type="hidden" name="id" value={id} /><input type="hidden" name="return" value={here} />
            <div className="field note-mode"><label htmlFor="cnote">Internal note <span className="muted">(staff only)</span></label><textarea id="cnote" name="note" required minLength={2} maxLength={5000} style={{ minHeight: 60 }} /></div>
            <button className="btn-a ghost sm">Add note</button></form>
          <RecordTimeline type="candidate" id={id} />
        </>
      )}
    </aside>
  );
}
