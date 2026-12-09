import type { Metadata } from "next";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { JobsSubnav } from "@/components/Jobs";
import { payReady, payToken } from "@/lib/pay";
import { JOB_TABS, firstCategory, jobPostPrice } from "@/lib/jobs";
import { EMPLOYMENT_TYPES, HOUSEHOLD_ROLE } from "@/lib/admin/jobs";
import { PostForm, type JobInit } from "./PostForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { absolute: "Post a Job | Tokunbo Jobs" }, description: "Hire from the African diaspora community. Post a job on Tokunbo Jobs.", alternates: { canonical: "/community/jobs/post/" } };

const STATUS: Record<string, string> = { draft: "Draft", awaiting_payment: "Waiting for payment", awaiting_review: "Safety check", scheduled: "Scheduled", live: "Live", closed: "Closed", expired: "Expired", suspended: "Paused", archived: "Archived" };
type Mine = { id: string; title: string; publication: string; safety: string; expires_at: string | null };

const FIELDS = ["title", "hiring_entity", "company_name", "category", "employment_type", "work_arrangement", "city", "region", "country", "salary_min", "salary_max", "currency",
  "pay_frequency", "schedule", "description", "requirements", "benefits", "application_method", "application_url", "household_role", "live_in", "working_hours"] as const;

/** Loads one of the member's own jobs to edit (?job_id=) or to copy into a new post (?from=), like the WordPress dashboard's Edit and Duplicate. */
async function ownJob(uid: string, id: string): Promise<JobInit | null> {
  if (!/^\d{1,12}$/.test(id)) return null;
  const [r] = (await sql`select * from jobs where id = ${id} and employer_user_id = ${uid} and publication <> 'archived'`) as Record<string, unknown>[];
  if (!r) return null;
  const o: JobInit = {};
  for (const k of FIELDS) o[k] = r[k] == null ? "" : String(r[k]);
  o.category = firstCategory(o.category ?? "");
  for (const k of ["salary_min", "salary_max"] as const) if (o[k]) o[k] = String(Number(o[k]));
  return o;
}

export default async function PostJob({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  const s = await auth.api.getSession({ headers: await headers() });
  const editParam = typeof q.job_id === "string" ? q.job_id : "";
  const fromParam = typeof q.from === "string" ? q.from : "";
  const init = s && (editParam || fromParam) ? await ownJob(s.user.id, editParam || fromParam) : null;
  const editId = init && editParam ? editParam : "";
  const price = await jobPostPrice();
  let mine: Mine[] = [];
  let credits = 0;
  if (s) {
    mine = (await sql`select id::text, title, publication, safety, expires_at from jobs where employer_user_id = ${s.user.id} order by created_at desc limit 20`) as Mine[];
    const [c] = (await sql`select coalesce(sum(available), 0)::int n from job_credit_balances where employer_user_id = ${s.user.id}`) as { n: number }[];
    credits = c?.n ?? 0;
  }
  const categories = [...new Set(Object.values(JOB_TABS).flatMap((t) => t.cats))];
  return (
    <div className="jobs">
      <nav className="cx-bar" aria-label="Community sections"><a href="/community/">Community</a><a href="/community/services/">Services</a><a href="/community/jobs/" className="on" aria-current="page">Jobs</a></nav>
      <section className="wrap">
        <JobsSubnav current="/community/jobs/post/" />
        <h1>{editId ? "Edit your job" : "Post a job"}</h1>
        <p className="lead">Reach Africans abroad looking for work, from nannies and caregivers to accountants and engineers. ${price} for 90 days.</p>
        {s ? <PostForm categories={categories} types={EMPLOYMENT_TYPES} roles={Object.entries(HOUSEHOLD_ROLE)} credits={credits} price={price} init={init ?? undefined} editId={editId} key={editId || fromParam || "new"} /> : (
          <p className="svc-empty">Please <a href="/sign-in/?redirect_to=%2Fcommunity%2Fjobs%2Fpost%2F">sign in</a> or <a href="/sign-up/">create a free account</a> to post a job.</p>
        )}
        {mine.length > 0 && <>
          <h2>Your job posts</h2>
          <div className="sr-list">{mine.map((j) => (
            <div key={j.id} className="sr-item"><b>{j.title}</b> <span className="pill">{j.safety === "held" ? "Being reviewed" : STATUS[j.publication] ?? j.publication}</span>
              {j.publication === "awaiting_payment" && payReady() && <span className="meta"> · <a href={`/api/pay/retry/?t=job_post&r=${j.id}&k=${payToken(`job_post:${j.id}`)}`}>Pay now</a></span>}
              {j.expires_at && j.publication === "live" && <span className="meta"> · up until {new Date(j.expires_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>}</div>))}</div>
        </>}
      </section>
    </div>
  );
}
