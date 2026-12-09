import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JobApply } from "@/components/JobApply";
import { JobViewBeacon } from "@/components/JobViewBeacon";
import { firstCategory, getJob, jobPath, jobPay, jobPlace, jobText } from "@/lib/jobs";

// Job pages keep the WordPress Job Manager address, /job/{slug}/.
export const revalidate = 120;

const LIVE_IN: Record<string, string> = { live_in: "Live-in", live_out: "Live-out" };
const ROLE: Record<string, string> = { nanny: "Nanny", caregiver: "Caregiver", housekeeper: "Housekeeper", driver: "Driver", other: "Household role" };
const plain = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const j = await getJob((await params).slug);
  if (!j) return { title: "Job not found", robots: { index: false } };
  const where = jobPlace(j);
  return {
    title: `${j.title}${j.company_name ? ` at ${j.company_name}` : ""}${where ? `, ${where}` : ""}`,
    description: plain(jobText(j.description)).slice(0, 160),
    alternates: { canonical: jobPath(j) },
  };
}

export default async function JobPage({ params }: { params: Promise<{ slug: string }> }) {
  const j = await getJob((await params).slug);
  if (!j) notFound();
  const path = jobPath(j);
  const pay = jobPay(j);
  const where = jobPlace(j);
  const sections: [string, string][] = [["About the role", j.description], ["Responsibilities", j.responsibilities], ["Requirements", j.requirements], ["Benefits", j.benefits]];
  const facts: [string, string][] = [
    ["Pay", pay], ["Job type", j.employment_type], ["Location", where], ["Schedule", j.schedule], ["Hours", j.working_hours],
    ["Household role", ROLE[j.household_role] ?? ""], ["Arrangement", LIVE_IN[j.live_in] ?? ""],
    ["Apply by", new Date(j.expires_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Chicago" })],
  ];
  const ld = {
    "@context": "https://schema.org", "@type": "JobPosting", title: j.title, description: jobText(j.description) || j.title,
    datePosted: j.activated_at ?? undefined, validThrough: j.expires_at, employmentType: j.employment_type ? j.employment_type.toUpperCase().replace(/[\s-]+/g, "_") : undefined,
    hiringOrganization: { "@type": "Organization", name: j.company_name || "Private employer" },
    ...(j.work_arrangement === "remote" ? { jobLocationType: "TELECOMMUTE" } : {
      jobLocation: { "@type": "Place", address: { "@type": "PostalAddress", addressLocality: j.city || undefined, addressRegion: j.region || undefined, addressCountry: j.country || undefined } },
    }),
    ...(j.salary_min || j.salary_max ? {
      baseSalary: { "@type": "MonetaryAmount", currency: j.currency || "USD", value: { "@type": "QuantitativeValue", minValue: j.salary_min ? Number(j.salary_min) : undefined, maxValue: j.salary_max ? Number(j.salary_max) : undefined, unitText: j.pay_frequency ? j.pay_frequency.toUpperCase() : undefined } },
    } : {}),
    url: `https://tokunbocentral.com${path}`,
  };
  return (
    <article className="article job-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <p className="crumbs"><a href="/">Home</a> / <a href="/community/jobs/">Jobs</a></p>
      <p className="eyebrow">{firstCategory(j.category) || "Community opportunity"}</p>
      <h1>{j.title}</h1>
      <p className="lead">{[j.company_name, where].filter(Boolean).join(" · ")}</p>
      <dl className="job-facts">
        {facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      {sections.filter(([, v]) => v.trim()).map(([h, v]) => (
        <section key={h}><h2>{h}</h2><div className="content" dangerouslySetInnerHTML={{ __html: jobText(v) }} /></section>
      ))}
      <JobApply jobId={j.id} path={path} external={j.application_method === "external" && /^https?:\/\//i.test(j.application_url) ? j.application_url : ""} />
      <JobViewBeacon id={j.id} />
      <p className="meta job-safe">Stay safe: genuine employers never ask you to pay to apply. Meet in public first, and report anything suspicious to info@tokunbocentral.com.</p>
    </article>
  );
}
