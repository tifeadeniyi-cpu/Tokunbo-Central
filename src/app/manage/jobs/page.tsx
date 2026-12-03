import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap, can } from "@/lib/admin/permissions";
import { Flash } from "@/lib/admin/work";
import { link } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { expiringDays } from "@/lib/admin/jobs";
import { JobsList, JobPanel, JobForm } from "./jobs-list";
import { Employers, EmployerPanel, Candidates, CandidatePanel } from "./people";
import { Applications, ApplicationPanel } from "./applications";
import { Plans } from "./plans";
import { SafetyQueue, SafetyPanel } from "./safety";

export const metadata: Metadata = { title: "Jobs & Careers" };
export type SP = Record<string, string | undefined>;
const BASE = "/manage/jobs/";
const TABS: [string, string][] = [["jobs", "Jobs"], ["employers", "Employers"], ["candidates", "Candidates"], ["applications", "Applications"], ["plans", "Plans & Credits"], ["safety", "Safety Reviews"]];

export default async function Jobs({ searchParams }: { searchParams: Promise<SP> }) {
  const staff = await requireCap("jobs.view", BASE);
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab! : "jobs";
  const soon = await expiringDays();
  const [kRow] = (await sql`select
      (select count(*)::int from jobs where publication = 'live' and expires_at > now()) active,
      (select count(*)::int from jobs where publication = 'live' and expires_at > now() and expires_at < now() + make_interval(days => ${soon})) expiring,
      (select count(*)::int from job_safety_reviews where status in ('open','escalated')) holds,
      (select count(*)::int from job_safety_reviews where status in ('open','escalated') and received_at < now() - interval '24 hours') holds_old,
      (select count(*)::int from candidate_profiles where discoverable and admin_status = 'active') discoverable,
      (select count(*)::int from candidate_profiles) profiles,
      (select count(*)::int from job_applications where submitted_at >= date_trunc('month', now() at time zone 'UTC') at time zone 'UTC') apps_month,
      (select count(*)::int from employer_profiles) employers,
      (select count(*)::int from job_applications) apps,
      (select count(*)::int from jobs) jobs,
      (select count(*)::int from jobs where publication in ('awaiting_review','scheduled','live') and entitlement = 'none') unpaid_exceptions,
      (select count(*)::int from job_credit_ledger l where l.entry = 'reserved' and l.created_at < now() - interval '7 days' and not exists (select 1 from job_credit_ledger x where x.reference = 'reservation:' || l.id)) stale_reservations,
      (select count(*)::int from job_applications where delivery in ('notification_failed','notification_not_sent')) failed_notices,
      (select count(*)::int from employer_profiles where verification = 'pending') verify_pending,
      (select count(*)::int from employer_restrictions where lifted_at is null) restrictions,
      (select count(*)::int from support_messages s where s.status not in ('resolved','closed','spam') and (s.topic ilike '%job%' or s.subject ilike '%job%' or s.topic ilike '%hiring%')) support_open`) as Record<string, number>[];
  const k0 = kRow as { active: number; apps: number; apps_month: number; discoverable: number; employers: number; expiring: number; failed_notices: number; holds: number; holds_old: number; jobs: number; profiles: number; restrictions: number; stale_reservations: number; support_open: number; unpaid_exceptions: number; verify_pending: number };
  const open = sp.open && /^[0-9A-Za-z_-]{1,64}$/.test(sp.open) ? sp.open : null;
  const formOpen = sp.new === "job" || Boolean(sp.edit);
  const panel = formOpen || open;
  const expanded = sp.expand === "1" && panel;
  const badge: Record<string, number> = { jobs: k0.jobs, employers: k0.employers, candidates: k0.profiles, applications: k0.apps, safety: k0.holds };

  return (
    <>
      <div className="adm-head">
        <div><h1>Jobs &amp; Careers</h1><p>Manage opportunities, employers and safe hiring across the diaspora.</p></div>
        <div className="actions">
          <a className="btn-a ghost" href={link(BASE, {}, { tab: "plans" })}><Icon name="card" size={18} /> Manage Plans</a>
          {can(staff, "jobs.edit") && <a className="btn-a" href={link(BASE, sp, { new: "job", open: undefined, edit: undefined })}><Icon name="plus" size={18} /> Create Job</a>}
        </div>
      </div>
      <Flash ok={sp.ok} err={sp.err} />
      <div className="banner info small"><Icon name="alert" size={16} /> The public job board, Post a Job checkout, application form and resume builder still run on WordPress. Records here are the new app&apos;s copy (imported from WordPress) and become the live system when the public jobs pages move across. WordPress currently has no job posts or applications, so most lists start empty.</div>
      <section className="grid g4" aria-label="Jobs summary">
        <a className="panel kpi" href={link(BASE, {}, { pub: "live" })}><span className="ico"><Icon name="briefcase" /></span><span><span className="lbl">Active Jobs</span><span className="val">{k0.active}</span><span className="sub">Live on the job board now, not past their end date · {k0.expiring} expiring in {soon} days</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { tab: "safety" })}><span className="ico"><Icon name="shield" /></span><span><span className="lbl">Safety Holds</span><span className="val">{k0.holds}</span><span className="sub">Open or escalated safety reviews · {k0.holds_old} waiting over 24 hours</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { tab: "candidates", vis: "discoverable" })}><span className="ico"><Icon name="users" /></span><span><span className="lbl">Candidate Profiles</span><span className="val">{k0.discoverable}</span><span className="sub">Discoverable by employers (candidate&apos;s choice) · {k0.profiles} profiles in total</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { tab: "applications", month: "1" })}><span className="ico"><Icon name="send" /></span><span><span className="lbl">Applications This Month</span><span className="val">{k0.apps_month}</span><span className="sub">Submitted since the 1st, UTC · {k0.apps} all time</span></span></a>
      </section>

      <div className={panel && !expanded ? "split" : ""}>
        {!expanded && (
          <div className="grid" style={{ gap: 20, alignContent: "start" }}>
            <section className="panel" data-autoopen>
              <nav className="tabs" aria-label="Jobs sections">
                {TABS.map(([key, l]) => <a key={key} href={link(BASE, {}, { tab: key === "jobs" ? undefined : key })} aria-current={tab === key ? "page" : undefined}>{l}{badge[key] ? <b>{badge[key]}</b> : null}</a>)}
              </nav>
              {tab === "jobs" ? <JobsList sp={sp} staff={staff} soon={soon} />
                : tab === "employers" ? <Employers sp={sp} staff={staff} />
                : tab === "candidates" ? <Candidates sp={sp} staff={staff} />
                : tab === "applications" ? <Applications sp={sp} staff={staff} />
                : tab === "plans" ? <Plans sp={sp} staff={staff} />
                : <SafetyQueue sp={sp} staff={staff} />}
            </section>
            <section className="panel" aria-label="Hiring operations">
              <div className="panel-h"><h2>Hiring operations</h2><a href="/manage/settings/?tab=commitments" className="small">Review deadlines</a></div>
              <ul className="list">
                <Att href={link(BASE, {}, { tab: "safety" })} icon="shield" label="Jobs requiring safety review" n={k0.holds} sub="Held by automated checks, staff or appeals" />
                <Att href={link(BASE, {}, { pub: "live", soon: "1" })} icon="clock" label="Jobs expiring soon" n={k0.expiring} sub={`Live jobs ending within ${soon} days`} />
                <Att href={link(BASE, {}, { exc: "1" })} icon="card" label="Posting-credit exceptions" n={k0.unpaid_exceptions + k0.stale_reservations} sub={`${k0.unpaid_exceptions} in review or live without an entitlement · ${k0.stale_reservations} credit reservations older than 7 days`} />
                <Att href={link(BASE, {}, { tab: "applications", delivery: "failed" })} icon="mail" label="Failed application notifications" n={k0.failed_notices} sub="Employer emails that failed or weren't sent" />
                <Att href={link(BASE, {}, { tab: "employers", ver: "pending" })} icon="user" label="Employer verification issues" n={k0.verify_pending + k0.restrictions} sub={`${k0.verify_pending} waiting for verification · ${k0.restrictions} active hiring restrictions`} />
                <Att href="/manage/support/?q=job" icon="headset" label="Unresolved hiring support cases" n={k0.support_open} sub="Open support messages mentioning jobs or hiring" />
              </ul>
              <p className="small muted" style={{ marginTop: 8 }}>Career resources (resume guidance, interview prep, job-search safety) are articles in <a href="/manage/content/?q=career">Content &amp; Media</a>. The resume builder and candidate portal stay as they are.</p>
            </section>
          </div>
        )}
        {formOpen ? <JobForm sp={sp} staff={staff} expanded={Boolean(expanded)} />
          : open && tab === "jobs" ? <JobPanel id={open} sp={sp} staff={staff} expanded={Boolean(expanded)} soon={soon} />
          : open && tab === "employers" ? <EmployerPanel id={open} sp={sp} staff={staff} />
          : open && tab === "candidates" ? <CandidatePanel id={open} sp={sp} staff={staff} />
          : open && tab === "applications" ? <ApplicationPanel id={open} sp={sp} staff={staff} />
          : open && tab === "safety" ? <SafetyPanel id={open} sp={sp} staff={staff} />
          : null}
      </div>
    </>
  );
}

function Att({ href, icon, label, n, sub }: { href: string; icon: string; label: string; n: number; sub: string }) {
  return <li><span className="ico"><Icon name={icon} /></span><span className="grow"><a href={href}><b>{label}</b></a><span>{sub}</span></span><span className={`pill ${n ? "warn" : "ok"}`}>{n}</span></li>;
}
