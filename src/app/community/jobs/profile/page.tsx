import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { JobsSubnav } from "@/components/Jobs";
import { CandidateEditor } from "@/components/CandidateEditor";
import { JOB_TABS } from "@/lib/jobs";
import { loadCandidate } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My candidate profile", robots: { index: false, follow: false } };

export default async function CandidateProfile() {
  const s = await auth.api.getSession({ headers: await headers() });
  if (!s) redirect("/sign-in/?redirect_to=%2Fcommunity%2Fjobs%2Fprofile%2F");
  const initial = await loadCandidate(s.user.id, { name: s.user.name, email: s.user.email });
  const cats = Object.values(JOB_TABS).map((t) => t.label);
  return (
    <div className="jobs">
      <nav className="cx-bar" aria-label="Community sections"><a href="/community/">Community</a><a href="/community/services/">Services</a><a href="/community/jobs/" className="on" aria-current="page">Jobs</a></nav>
      <section className="wrap">
        <JobsSubnav current="/community/jobs/profile/" />
        <h1>My candidate profile</h1>
        <p className="lead">One profile powers your job applications, your resume and how employers find you. Fill in what you can; you can come back any time.</p>
        <CandidateEditor initial={initial} mode="profile" cats={cats} />
        <p className="meta">Want a printable resume from this? <a href="/community/jobs/resume/">Open the resume builder</a>.</p>
      </section>
    </div>
  );
}
