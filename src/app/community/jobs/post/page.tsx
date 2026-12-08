import type { Metadata } from "next";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { JobsSubnav } from "@/components/Jobs";
import { JOB_TABS, jobPostPrice } from "@/lib/jobs";
import { EMPLOYMENT_TYPES, HOUSEHOLD_ROLE } from "@/lib/admin/jobs";
import { PostForm } from "./PostForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { absolute: "Post a Job | Tokunbo Jobs" }, description: "Hire from the African diaspora community. Post a job on Tokunbo Jobs.", alternates: { canonical: "/community/jobs/post/" } };

const STATUS: Record<string, string> = { draft: "Draft", awaiting_payment: "Waiting for payment", awaiting_review: "Safety check", scheduled: "Scheduled", live: "Live", closed: "Closed", expired: "Expired", suspended: "Paused", archived: "Archived" };
type Mine = { id: string; title: string; publication: string; safety: string; expires_at: string | null };

export default async function PostJob() {
  const s = await auth.api.getSession({ headers: await headers() });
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
        <h1>Post a job</h1>
        <p className="lead">Reach Africans abroad looking for work, from nannies and caregivers to accountants and engineers. ${price} for 90 days.</p>
        {s ? <PostForm categories={categories} types={EMPLOYMENT_TYPES} roles={Object.entries(HOUSEHOLD_ROLE)} credits={credits} price={price} /> : (
          <p className="svc-empty">Please <a href="/sign-in/?redirect_to=%2Fcommunity%2Fjobs%2Fpost%2F">sign in</a> or <a href="/sign-up/">create a free account</a> to post a job.</p>
        )}
        {mine.length > 0 && <>
          <h2>Your job posts</h2>
          <div className="sr-list">{mine.map((j) => (
            <div key={j.id} className="sr-item"><b>{j.title}</b> <span className="pill">{j.safety === "held" ? "Being reviewed" : STATUS[j.publication] ?? j.publication}</span>
              {j.expires_at && j.publication === "live" && <span className="meta"> · up until {new Date(j.expires_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>}</div>))}</div>
        </>}
      </section>
    </div>
  );
}
