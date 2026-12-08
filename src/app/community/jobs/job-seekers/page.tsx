import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { siteCss } from "@/lib/home";
import { listPosts } from "@/lib/content";
import { jobPath, jobPay, jobPlace, type JobDetail } from "@/lib/jobs";
import { EMPLOYMENT_TYPES } from "@/lib/admin/jobs";
import { JobSeekersBehaviour } from "@/components/LandingWidgets";

// Job Seekers landing page, ported from WordPress snippet 108 ("TC: Job Seekers page redesign"). The markup is
// the snippet's own, built here as HTML so its stylesheet (site_css 'job-seekers', db/280) applies unchanged.

export const revalidate = 600;
export const metadata: Metadata = {
  title: "Job Seekers: Find Jobs, Build Your Resume | Tokunbo Jobs",
  description: "Search jobs, build your resume and profile, and get the tools and support you need to grow your career, at home or abroad.",
  alternates: { canonical: "https://tokunbocentral.com/community/jobs/job-seekers/" },
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const i = (d: string) => `<svg class="tcjs-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ar = () => i('<path d="M5 12h14M13 6l6 6-6 6"/>');
const P: Record<string, string> = {
  brief: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 13h18"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.2c3 .2 5.5 2.6 5.5 5.8"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  book: '<path d="M2 5c3-1 6-1 10 1 4-2 7-2 10-1v14c-3-1-6-1-10 1-4-2-7-2-10-1z"/><path d="M12 6v14"/>',
  pin: '<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  laptop: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
  head: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="2.5" y="14" width="4" height="6" rx="1.5"/><rect x="17.5" y="14" width="4" height="6" rx="1.5"/>',
  cap: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>',
  code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>',
  home: '<path d="M3 11l9-7 9 7v9H3z"/><path d="M10 20v-5h4v5"/>',
  chef: '<path d="M7 14a4 4 0 1 1 1.5-7.7A4.5 4.5 0 0 1 16.5 6 4 4 0 1 1 17 14v6H7z"/><path d="M7 17h10"/>',
  grow: '<path d="M4 20V14M10 20v-8M16 20V9"/><path d="m3 9 6-5 4 3 7-5M16 2h4v4"/>',
  more: '<circle cx="7" cy="7" r="3"/><circle cx="17" cy="7" r="3"/><circle cx="7" cy="17" r="3"/><circle cx="17" cy="17" r="3"/>',
  user: '<circle cx="10" cy="8" r="4"/><path d="M3 21c0-3.9 3.1-7 7-7 1.5 0 2.9.5 4 1.2M18 15v6M15 18h6"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
  chat: '<path d="M21 12a8 8 0 0 1-12 7l-5 1 1-4a8 8 0 1 1 16-4z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  quote: '<path d="M9 7H5v6h4l-2 4M19 7h-4v6h4l-2 4"/>',
  cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
};
const ic = (k: string) => i(P[k] ?? "");
const IMG = { hero: "/wp-content/uploads/2026/10/tokunbo-dash-explore.jpg", side: "/wp-content/uploads/2026/10/tokunbo-services.jpg", band: "/wp-content/uploads/2026/10/tokunbo-resume-hero.jpg" };
const JOBS = "/community/jobs/", PROFILE = "/community/jobs/profile/", RESUME = "/community/jobs/resume/";
const jq = (a: Record<string, string>) => esc(`${JOBS}?${new URLSearchParams(a)}`);
const words = (s: string, n: number) => { const w = s.replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").split(/\s+/).filter(Boolean); return w.length > n ? w.slice(0, n).join(" ") + "…" : w.join(" "); };

type Job = Pick<JobDetail, "id" | "slug" | "title" | "company_name" | "employment_type" | "work_arrangement" | "city" | "region" | "country" | "salary_min" | "salary_max" | "salary_text" | "currency" | "pay_frequency" | "description"> & { featured: boolean };

function jobCard(j: Job) {
  const u = esc(jobPath(j));
  const lc = jobPlace(j), sal = jobPay(j);
  const ini = (j.company_name || j.title).trim().slice(0, 1).toUpperCase();
  let m = "";
  if (lc) m += `<span>${ic("pin")}${esc(lc)}</span>`;
  if (j.employment_type) m += `<span>${ic("brief")}${esc(j.employment_type)}</span>`;
  if (sal) m += `<span>${ic("cash")}${esc(sal)}</span>`;
  const ex = words(j.description ?? "", 22);
  return `<article class="tcjs-job"><a class="tcjs-jimg ini" href="${u}" tabindex="-1" aria-hidden="true">${esc(ini)}${j.featured ? "<em>Featured</em>" : ""}</a><div class="tcjs-jb"><h3><a href="${u}">${esc(j.title)}</a></h3>${j.company_name ? `<p class="tcjs-co">${esc(j.company_name)}</p>` : ""}${m ? `<p class="tcjs-meta">${m}</p>` : ""}${ex ? `<p class="tcjs-ex">${esc(ex)}</p>` : ""}</div><div class="tcjs-ja"><a class="tcjs-btn sm" href="${u}">Apply Now ${ar()}</a></div></article>`;
}

async function build() {
  const [jobs, stories] = await Promise.all([
    sql`select id::text, slug, title, company_name, employment_type, work_arrangement, city, region, country, salary_min, salary_max, salary_text, currency, pay_frequency,
      description, coalesce(featured_until > now(), false) featured from public_jobs order by (featured_until > now()) is true desc, activated_at desc nulls last limit 5`.catch(() => []) as Promise<Job[]>,
    listPosts({ category: "career-success-stories", page: 1, pageSize: 3 }).catch(() => ({ rows: [] as Awaited<ReturnType<typeof listPosts>>["rows"] })),
  ]);
  let o = '<div class="tcjs" id="tcjsx">';
  o += `<section class="tcjs-hero"><div class="tcjs-ht"><nav class="tcjs-crumb" aria-label="Breadcrumb"><a href="/">Home</a><span>›</span><a href="${JOBS}">Jobs &amp; Careers</a><span>›</span><b>Job Seekers</b></nav>`;
  o += '<p class="tcjs-eye">For Job Seekers</p><h1>Your Next Opportunity <span class="tcjs-red">Is Closer Than You Think.</span></h1>';
  o += '<p class="tcjs-lead">Search jobs, build your resume and profile, and get the tools and support you need to grow your career, at home or abroad.</p>';
  o += `<div class="tcjs-cta"><a class="tcjs-btn" href="#tcjs-find">Search Jobs ${ar()}</a><a class="tcjs-btn line" href="${RESUME}">Build My Resume ${ar()}</a></div>`;
  o += `<ul class="tcjs-feat"><li><span>${ic("brief")}</span>Access real<br>job opportunities</li><li><span class="w">${ic("people")}</span>Get discovered<br>by trusted employers</li><li><span class="g">${ic("doc")}</span>Free resume<br>builder &amp; tools</li><li><span>${ic("heart")}</span>Join a supportive<br>community</li></ul></div>`;
  o += `<div class="tcjs-hi"><img src="${IMG.hero}" alt="Smiling professional woman with a coffee and laptop" fetchpriority="high"><p class="tcjs-script">Your Skills.<br>Your Journey.<br>Bigger Possibilities.</p></div></section>`;

  o += `<section class="tcjs-panel" id="tcjs-find"><div class="tcjs-tabs" role="tablist"><button type="button" role="tab" aria-selected="true" data-tab="find">${ic("search")}Find Jobs</button><button type="button" role="tab" aria-selected="false" data-tab="profile">${ic("user")}Build Profile</button><button type="button" role="tab" aria-selected="false" data-tab="resume">${ic("doc")}Resume Builder</button><button type="button" role="tab" aria-selected="false" data-tab="res">${ic("book")}Career Resources</button></div>`;
  o += `<div class="tcjs-pane" data-pane="find"><form class="tcjs-search" action="${JOBS}" method="get"><label><span class="screen-reader-text">Keywords</span>${ic("search")}<input type="search" name="search_keywords" placeholder="Job title, keywords, or company"></label><label><span class="screen-reader-text">Location</span>${ic("pin")}<input type="text" name="search_location" placeholder="City, state, or remote"></label><label><span class="screen-reader-text">Job type</span>${ic("doc")}<select name="job_type"><option value="">All Job Types</option>`;
  for (const t of EMPLOYMENT_TYPES) o += `<option value="${esc(t.toLowerCase())}">${esc(t)}</option>`;
  o += `</select></label><button type="submit" class="tcjs-btn wine">Search Jobs ${ar()}</button></form>`;
  o += '<p class="tcjs-pop"><b>Popular Searches:</b>';
  for (const s of ["Remote", "Customer Service", "Caregiver", "Healthcare", "Administrative", "Warehouse", "Driver", "IT", "Marketing", "Nanny"]) o += `<a href="${jq({ search_keywords: s })}">${esc(s)}</a>`;
  o += "</p></div>";
  o += `<div class="tcjs-pane" data-pane="profile" hidden><div class="tcjs-pl"><p><b>Let employers find you.</b> Create a free candidate profile with your skills, experience and the kind of work you want. Employers on Tokunbo Jobs can discover you, even before a role is posted.</p><a class="tcjs-btn wine" href="${PROFILE}">Create a Free Profile ${ar()}</a></div></div>`;
  o += `<div class="tcjs-pane" data-pane="resume" hidden><div class="tcjs-pl"><p><b>Build a professional resume in minutes.</b> Step-by-step, with live preview, templates, ATS check and PDF download. It is free.</p><a class="tcjs-btn wine" href="${RESUME}">Start My Resume ${ar()}</a></div></div>`;
  o += `<div class="tcjs-pane" data-pane="res" hidden><div class="tcjs-pl"><p><b>Guides for every step.</b> Resume and interview tips, work-abroad and visa guides, and real answers from the community.</p><a class="tcjs-btn wine" href="#tcjs-res">See Career Resources ${ar()}</a></div></div></section>`;

  const cats: [string, string, Record<string, string>][] = [
    ["Remote Jobs", "laptop", { search_keywords: "remote" }], ["Customer Service", "head", { search_keywords: "customer service" }], ["Administrative", "brief", { jc: "office" }],
    ["Healthcare", "heart", { jc: "caregiving" }], ["Education", "cap", { search_keywords: "teacher" }], ["Tech &amp; IT", "code", { jc: "pro" }],
    ["Caregiving &amp; Domestic Help", "home", { jc: "household" }], ["Hospitality", "chef", { search_keywords: "hospitality" }], ["Sales &amp; Marketing", "grow", { jc: "retail" }],
  ];
  o += `<section class="tcjs-sec"><div class="tcjs-sh"><h2>Browse Jobs by Category</h2><a href="${JOBS}#tcjb-cats">View All Categories ${ar()}</a></div><div class="tcjs-cats">`;
  for (const [l, k, a] of cats) o += `<a href="${jq(a)}">${ic(k)}<span>${l}</span></a>`;
  o += `<a href="${JOBS}">${ic("more")}<span>More</span></a></div></section>`;

  o += `<section class="tcjs-sec tcjs-two"><div><div class="tcjs-sh"><h2>Latest Job Opportunities</h2><a href="${JOBS}">View All Jobs ${ar()}</a></div>`;
  o += jobs.length ? `<div class="tcjs-jobs">${jobs.map(jobCard).join("")}</div>`
    : `<div class="tcjs-empty">${ic("brief")}<h3>New roles are on the way</h3><p>Employers are adding jobs to Tokunbo Jobs now. Get ready so you can apply the moment the right one is posted.</p><ul><li>${ic("check")}Build your resume, free</li><li>${ic("check")}Create your profile so employers can find you</li><li>${ic("check")}Subscribe for new job alerts</li></ul><div class="tcjs-cta"><a class="tcjs-btn" href="#resume">Build My Resume ${ar()}</a><a class="tcjs-btn line" href="#tcjs-news">Get Job Alerts</a></div></div>`;
  o += `</div><aside class="tcjs-side"><div class="tcjs-prof"><div class="tcjs-pt">${ic("user")}<div><h3>Create Your Free Profile</h3><p>Upload your resume, showcase your skills, and get noticed by trusted employers in our community.</p></div></div><ul><li>${ic("check")}Create a professional profile</li><li>${ic("check")}Upload or build your resume</li><li>${ic("check")}Get job alerts</li><li>${ic("check")}Track your applications</li><li>${ic("check")}Increase your visibility</li></ul><img src="${IMG.side}" alt="" loading="lazy"><a class="tcjs-btn" href="${PROFILE}">Create Your Profile ${ar()}</a></div>`;
  const res: [string, string, string][] = [["doc", "Resume Builder", "#resume"], ["people", "Interview Preparation", "/category/career/career-advice/"], ["chart", "Career Growth Insights", "/category/career/"], ["globe", "Work Abroad Guide", "/category/japa/"], ["chat", "Ask the Community", "/community/jobs-careers-business/"]];
  o += `<div class="tcjs-res" id="tcjs-res"><div class="tcjs-rt">${ic("book")}<div><h3>Career Resources</h3><p>Tools and tips to help you grow in your career.</p></div></div><ul>`;
  res.forEach(([k, l, h], n) => { o += `<li><a href="${h}"><span class="c${n}">${ic(k)}</span>${esc(l)}${ar()}</a></li>`; });
  o += "</ul></div></aside></section>";

  o += `<section class="tcjs-rbw" id="resume"><div class="tcjs-rbt"><p class="tcjs-eye">Free Resume Builder</p><h2>Build a Resume That Gets <span class="tcjs-red">You Noticed</span></h2><p>Create a professional, ATS-friendly resume in minutes, tailored for jobs in the U.S., Canada, the U.K. and beyond. Live preview, templates and PDF download. Free for everyone.</p>`;
  o += '<ol class="tcjs-rbs"><li><b>1</b>Personal info</li><li><b>2</b>Experience</li><li><b>3</b>Education</li><li><b>4</b>Skills</li><li><b>5</b>Download</li></ol>';
  o += `<div class="tcjs-cta"><a class="tcjs-btn wine" href="${RESUME}">Build My Resume, Free ${ar()}</a><a class="tcjs-btn line" href="${PROFILE}">Create a Profile</a></div><p class="tcjs-rbn">${ic("check")}Sign in to save it to your candidate profile.</p></div>`;
  o += `<a class="tcjs-rbm" href="${RESUME}" aria-label="Open the resume builder"><span class="tcjs-pap"><i class="h"></i><i class="s"></i><i class="r"></i><i></i><i class="m"></i><i class="r"></i><i></i><i></i><i class="m"></i><i class="r"></i><i class="m"></i></span><span class="tcjs-badge">${ic("check")}ATS-friendly</span><span class="tcjs-badge b2">${ic("doc")}Download PDF</span></a></section>`;

  o += `<section class="tcjs-comm"><div class="tcjs-ci" style="background-image:url(${IMG.band})"></div><div class="tcjs-ct"><h2>More than Jobs.<br>A Community That Supports You.</h2><p>Connect with other job seekers, get advice, share experiences, and find opportunities within the African diaspora community.</p></div><a class="tcjs-btn gold" href="/community/jobs-careers-business/">Join the Community ${ar()}</a></section>`;

  const st = stories.rows;
  o += `<section class="tcjs-sec"><div class="tcjs-sh"><div><h2>Success Stories</h2><p class="tcjs-sub">Real people. Real opportunities.</p></div>${st.length ? `<a href="/category/career/career-success-stories/">View All Stories ${ar()}</a>` : ""}</div>`;
  o += st.length
    ? `<div class="tcjs-stories">${st.map((p) => `<a class="tcjs-story" href="${esc(p.path)}"><span class="tcjs-si"${p.cover ? ` style="background-image:url(${esc(p.cover)})"` : ""}></span><span class="tcjs-sq">${ic("quote")}<span>${esc(words(p.excerpt_html ?? "", 26))}</span><b>${esc(p.title)}</b></span></a>`).join("")}</div>`
    : `<div class="tcjs-share">${ic("quote")}<div><h3>Got the job? Your story could inspire someone.</h3><p>Did Tokunbo Central help you land a role, prepare for an interview or settle into work abroad? Tell us, and we may feature your story here.</p></div><a class="tcjs-btn" href="/share-your-story/">Share Your Story ${ar()}</a></div>`;
  o += "</section>";

  o += `<section class="tcjs-news" id="tcjs-news" style="background-image:linear-gradient(90deg,rgba(80,16,35,.94),rgba(113,28,53,.88) 55%,rgba(113,28,53,.96)),url(${IMG.band})">${ic("mail")}<div><h2>Stay Updated on New Opportunities</h2><p>Get the latest job openings, career tips, and resources delivered to your inbox.</p></div><form data-tcjs-sub novalidate><label class="screen-reader-text" for="tcjs-em">Email address</label><input id="tcjs-em" type="email" name="email" placeholder="Your email address" required><input type="text" name="website" tabindex="-1" autocomplete="off" class="tcjs-hp" aria-hidden="true"><button type="submit">Subscribe</button><p class="tcjs-msg" role="status"></p></form></section>`;
  return o + "</div>";
}

export default async function JobSeekers() {
  const [css, html] = await Promise.all([siteCss("job-seekers").catch(() => ""), build()]);
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Caveat:wght@600&display=swap" />
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div dangerouslySetInnerHTML={{ __html: html }} />
      <JobSeekersBehaviour />
    </>
  );
}
