import type { Metadata } from "next";
import { Pager } from "@/components/Cards";
import { JobsSubnav } from "@/components/Jobs";
import { JOB_TABS, firstCategory, jobPath, jobPlace, jobPostPrice, searchJobs } from "@/lib/jobs";
import { timeAgo } from "@/lib/forum";

export const revalidate = 120;
export const metadata: Metadata = {
  title: { absolute: "Jobs for Africans Abroad | Tokunbo Jobs" },
  description: "Find work, hire talent and grow within your community. Jobs in childcare, caregiving, retail, office and professional roles across the African diaspora.",
  alternates: { canonical: "/community/jobs/" },
};

type SP = { search_keywords?: string; search_location?: string; jc?: string; jp?: string };

export default async function JobsBoard({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const q = (sp.search_keywords ?? "").trim().slice(0, 80);
  const loc = (sp.search_location ?? "").trim().slice(0, 80);
  const tab = JOB_TABS[sp.jc ?? ""] ? sp.jc! : "";
  const page = Math.max(1, Number(sp.jp) || 1);
  const [{ rows, total, size }, price] = await Promise.all([searchJobs({ q, loc, tab, page }), jobPostPrice()]);
  const keep = (extra: Record<string, string>) => {
    const p = new URLSearchParams(Object.entries({ search_keywords: q, search_location: loc, ...extra }).filter(([, v]) => v));
    const s = p.toString();
    return `/community/jobs/${s ? `?${s}` : ""}#jobs`;
  };
  const filtered = Boolean(q || loc || tab);
  return (
    <div className="jobs">
      <nav className="cx-bar" aria-label="Community sections"><a href="/community/">Community</a><a href="/community/services/">Services</a><a href="/community/jobs/" className="on" aria-current="page">Jobs</a></nav>
      <section className="jobs-hero">
        <div>
          <p className="eyebrow">Tokunbo Jobs</p>
          <h1>Opportunity Starts<br />With Connection.</h1>
          <p className="lead">Find work. Hire talent. Grow within your community.</p>
          <form className="jobs-search" action="/community/jobs/" method="get">
            <input type="search" name="search_keywords" defaultValue={q} placeholder="Job title or keyword" aria-label="Job title or keyword" />
            <input type="search" name="search_location" defaultValue={loc} placeholder="Location" aria-label="Location" />
            {tab && <input type="hidden" name="jc" value={tab} />}
            <button type="submit">Find Jobs</button>
          </form>
        </div>
      </section>
      <section className="wrap" id="jobs">
        <JobsSubnav current="/community/jobs/" />
        <div className="jobs-head">
          <h2>Community Job Opportunities</h2>
          <a className="btn" href="/community/jobs/post/">Post a Job · ${price}</a>
        </div>
        <div className="jobs-tabs" role="tablist">
          <a className={tab ? undefined : "on"} href={keep({})}>All</a>
          {Object.entries(JOB_TABS).map(([k, t]) => <a key={k} className={tab === k ? "on" : undefined} href={keep({ jc: k })}>{t.label}</a>)}
        </div>
        <div className="jobs-split">
          <div>
            {rows.length ? rows.map((j) => (
              <article key={j.id} className="job-card">
                <p className="eyebrow">{firstCategory(j.category) || "Community opportunity"}</p>
                <h3><a href={jobPath(j)}>{j.title}</a></h3>
                <p className="meta">{[j.company_name, jobPlace(j)].filter(Boolean).join(" · ")}</p>
                <div className="job-tags">
                  {j.employment_type && <span>{j.employment_type}</span>}
                  {j.featured && <span className="feat">Featured</span>}
                  {j.activated_at && <span className="when">Posted {timeAgo(j.activated_at)}</span>}
                </div>
                <a className="btn small" href={jobPath(j)}>View &amp; Apply</a>
              </article>
            )) : (
              <div className="job-card">
                <h3>{filtered ? "No jobs match your search yet" : "No jobs are open right now"}</h3>
                <p>{filtered ? "Try another keyword, location or category, or see all jobs." : "New roles appear here as employers in the community post them. Check back soon."}</p>
                <p>While you wait, create your free candidate profile so employers can find you.</p>
                <p className="job-btns">
                  {filtered && <a className="btn ghost" href="/community/jobs/">See all jobs</a>}
                  <a className="btn" href="/community/jobs/profile/">Create my candidate profile</a>
                  <a className="btn ghost" href="/community/jobs/resume/">Free resume builder</a>
                </p>
              </div>
            )}
            <Pager base="/community/jobs/" params={{ search_keywords: q, search_location: loc, jc: tab }} page={page} total={total} size={size} pageParam="jp" />
            <p className="meta job-safe">Stay safe: genuine employers never ask you to pay to apply. Meet in public first, and report anything suspicious to info@tokunbocentral.com.</p>
          </div>
          <aside className="job-hire">
            <h2>Looking to Hire?</h2>
            <p>Reach people searching for work within the diaspora network.</p>
            <h3>Standard Posting: ${price}</h3>
            <p>90 days · One position</p>
            <a className="btn" href="/community/jobs/post/">Post a Job</a>
            <p className="small"><a href="/community/jobs/candidates/">Or search candidate profiles →</a></p>
          </aside>
        </div>
      </section>
    </div>
  );
}
