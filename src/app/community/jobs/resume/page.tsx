import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { JobsSubnav } from "@/components/Jobs";
import { CandidateEditor } from "@/components/CandidateEditor";
import { JOB_TABS } from "@/lib/jobs";
import { loadCandidate } from "../profile/actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Resume builder", robots: { index: false, follow: false } };

export default async function ResumeBuilder() {
  const s = await auth.api.getSession({ headers: await headers() });
  if (!s) redirect("/sign-in/?redirect_to=%2Fcommunity%2Fjobs%2Fresume%2F");
  const initial = await loadCandidate(s.user.id, { name: s.user.name, email: s.user.email });
  const cats = Object.values(JOB_TABS).map((t) => t.label);
  return (
    <div className="jobs">
      <nav className="cx-bar" aria-label="Community sections"><a href="/community/">Community</a><a href="/community/services/">Services</a><a href="/community/jobs/" className="on" aria-current="page">Jobs</a></nav>
      <section className="wrap">
        <JobsSubnav current="/community/jobs/resume/" />
        <h1>Resume builder</h1>
        <p className="lead">Build a clean, employer-ready resume in minutes. It uses the same details as your candidate profile, so saving here updates both.</p>
        <CandidateEditor initial={initial} mode="resume" cats={cats} />
        <p className="meta">Tip: pick a style, then use Download as PDF and choose "Save as PDF" in the print window.</p>
      </section>
    </div>
  );
}
