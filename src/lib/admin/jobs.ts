import "server-only";
import { sql } from "@/lib/db";
import type { Staff } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";
import { queueMessage, type OutboxResult } from "@/lib/admin/outbox";
import { day } from "@/lib/admin/format";

/**
 * Jobs & Careers. Publication, safety and entitlement are separate fields on `jobs`; "expiring soon" is calculated.
 * The database refuses publication = live unless safety = passed and an entitlement exists (trigger jobs_guard),
 * so every path here, and any direct call, goes through the same rule.
 */
export const PUBLICATION = ["draft", "awaiting_payment", "awaiting_review", "scheduled", "live", "closed", "expired", "suspended", "archived"] as const;
export type Publication = (typeof PUBLICATION)[number];
export const PUB_LABEL: Record<Publication, [string, string]> = {
  draft: ["Draft", "muted"], awaiting_payment: ["Awaiting payment", "warn"], awaiting_review: ["Awaiting review", "warn"], scheduled: ["Scheduled", "muted"],
  live: ["Live", "ok"], closed: ["Closed", "muted"], expired: ["Expired", "muted"], suspended: ["Suspended", "bad"], archived: ["Archived", "muted"],
};
export const SAFETY = ["not_checked", "passed", "held", "changes_requested", "rejected"] as const;
export type Safety = (typeof SAFETY)[number];
export const SAFETY_LABEL: Record<Safety, [string, string]> = {
  not_checked: ["Not checked", "muted"], passed: ["Checks passed", "ok"], held: ["Held for review", "bad"], changes_requested: ["Changes requested", "warn"], rejected: ["Rejected", "bad"],
};
export const ENTITLEMENT = ["none", "single_payment", "pack_credit", "growth_credit", "subscription", "waived", "legacy_unknown"] as const;
export type Entitlement = (typeof ENTITLEMENT)[number];
export const ENT_LABEL: Record<Entitlement, [string, string]> = {
  none: ["Not paid", "warn"], single_payment: ["Single posting paid", "ok"], pack_credit: ["Pack credit", "ok"], growth_credit: ["Growth plan credit", "ok"],
  subscription: ["Business plan", "ok"], waived: ["Fee waived", "muted"], legacy_unknown: ["Paid on WordPress (method not recorded)", "muted"],
};
export const STAGES = ["submitted", "reviewing", "shortlisted", "interview", "hired", "rejected", "withdrawn"] as const;
export const STAGE_LABEL: Record<string, string> = { submitted: "Submitted", reviewing: "Reviewing", shortlisted: "Shortlisted", interview: "Interview", hired: "Hired", rejected: "Not selected", withdrawn: "Withdrawn" };
export const DELIVERY_LABEL: Record<string, [string, string]> = {
  received: ["Received", "muted"], processed: ["Processed", "ok"], notification_failed: ["Employer email failed", "bad"], notification_not_sent: ["Employer email not sent", "warn"],
};
export const ARRANGEMENT: Record<string, string> = { onsite: "On-site", remote: "Remote", hybrid: "Hybrid" };
export const HOUSEHOLD_ROLE: Record<string, string> = { nanny: "Nanny", caregiver: "Caregiver", housekeeper: "Housekeeper", driver: "Driver", other: "Other household role" };
export const PAY_FREQ: Record<string, string> = { hour: "per hour", day: "per day", week: "per week", month: "per month", year: "per year" };
export const EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Contract", "Temporary", "Internship", "Freelance"];
export const CATEGORIES = ["Accounting & Finance", "Administration", "Caregiving & Household", "Customer Service", "Education", "Engineering", "Healthcare",
  "Hospitality & Food", "IT & Software", "Legal", "Logistics & Driving", "Marketing & Media", "Retail & Sales", "Skilled Trades", "Other"];
export const POOL_LABEL: Record<string, string> = { pack: "Posting packs", growth: "Growth plan", subscription: "Business plan allowance" };
export const ENTRY_LABEL: Record<string, string> = { issued: "Issued", reserved: "Reserved", consumed: "Used", released: "Released", expired: "Expired", adjusted: "Manual adjustment" };

export type Job = {
  id: number; wp_id: number | null; title: string; slug: string; employer_user_id: string | null; hiring_entity: "business" | "household"; business_listing_wp_id: number | null;
  company_name: string; category: string; employment_type: string; work_arrangement: string; city: string; region: string; country: string; location_text: string;
  salary_min: string | null; salary_max: string | null; salary_text: string; currency: string; pay_frequency: string; schedule: string; description: string;
  responsibilities: string; requirements: string; benefits: string; application_method: string; application_url: string; household_role: string; live_in: string;
  working_hours: string; household_duties: string; household_requirements: string; featured_until: string | null; publication: Publication; publication_reason: string;
  safety: Safety; entitlement: Entitlement; entitlement_ref: string; payment_id: number | null; duration_days: number; scheduled_for: string | null;
  activated_at: string | null; expires_at: string | null; closed_at: string | null; created_via: string; created_by_staff: string | null; curated: string[]; version: number;
  created_at: string; updated_at: string;
};

export async function expiringDays() {
  const [r] = (await sql`select value from admin_settings where key = 'jobs_expiring_days'`) as { value: number }[];
  return Math.max(1, Math.min(30, Number(r?.value ?? 3)));
}

export const isExpiringSoon = (j: Pick<Job, "publication" | "expires_at">, days: number) =>
  j.publication === "live" && !!j.expires_at && new Date(j.expires_at).getTime() - Date.now() < days * 86400_000 && new Date(j.expires_at).getTime() > Date.now();

export const locationLabel = (j: Pick<Job, "work_arrangement" | "city" | "region" | "country" | "location_text">) => {
  const place = [j.city, j.region, j.country].filter(Boolean).join(", ") || (/^(remote|anywhere|worldwide)$/i.test(j.location_text.trim()) ? "" : j.location_text);
  return j.work_arrangement === "remote" ? (place ? `Remote · ${place}` : "Remote") : j.work_arrangement === "hybrid" ? `Hybrid · ${place || "location not set"}` : place || "Location not set";
};

export const payLabel = (j: Pick<Job, "salary_min" | "salary_max" | "salary_text" | "currency" | "pay_frequency">) => {
  const f = (n: string) => new Intl.NumberFormat("en-US", { style: "currency", currency: j.currency || "USD", maximumFractionDigits: 2 }).format(Number(n));
  if (j.salary_min || j.salary_max) return `${[j.salary_min, j.salary_max].filter(Boolean).map((n) => f(n!)).join(" – ")}${j.pay_frequency ? ` ${PAY_FREQ[j.pay_frequency]}` : ""}`;
  return j.salary_text || "Not stated";
};

/**
 * Automated review signals. WordPress's list (Snippet 117) plus checks the spec asks for. A hit opens a safety review;
 * it never rejects a job on its own.
 */
const SCAM_WORDS = ["western union", "moneygram", "gift card", "bitcoin", "crypto", "usdt", "registration fee", "processing fee", "training fee", "application fee",
  "visa fee", "pay a fee", "pay to apply", "upfront payment", "send money", "telegram", "whatsapp only", "cash app", "mystery shopper", "check cashing",
  "deposit a check", "reshipping", "package forwarding"];
export function automatedChecks(j: Partial<Job>): { flag: string; finding: string }[] {
  const text = [j.title, j.description, j.responsibilities, j.requirements, j.benefits, j.application_url, j.household_requirements, j.household_duties].join(" ").replace(/<[^>]+>/g, " ");
  const low = text.toLowerCase();
  const out: { flag: string; finding: string }[] = [];
  const words = SCAM_WORDS.filter((w) => low.includes(w));
  if (words.some((w) => /fee|pay|money|upfront|deposit|check/.test(w))) out.push({ flag: "application_fee", finding: `Mentions payment from applicants: ${words.join(", ")}` });
  else if (words.length) out.push({ flag: "suspicious_payment", finding: `Mentions: ${words.join(", ")}` });
  if (/(t\.me\/|wa\.me\/|chat\.whatsapp\.com|bit\.ly\/|tinyurl\.com)/i.test(text)) out.push({ flag: "suspicious_link", finding: "Contains a messaging or shortened link" });
  {
    // Applications go through the platform, so any contact detail in public text is a signal (household listings above all).
    const pii: string[] = [];
    if (/[^@\s]+@[^@\s]+\.[a-z]{2,}/i.test(text)) pii.push("an email address");
    if (/(\+?\d[\d\s().-]{8,}\d)/.test(text)) pii.push("a phone number");
    if (/\b\d{1,5}\s+[A-Za-z0-9.\s]{2,40}\s(street|st|avenue|ave|road|rd|lane|ln|drive|dr|court|ct|boulevard|blvd|way)\b/i.test(text)) pii.push("a street address");
    if (pii.length) out.push({ flag: "personal_info", finding: `Public text includes ${pii.join(", ")}. Applications go through the platform; household listings show a city or area only.` });
  }
  if (/\b(must be (male|female)|(male|female)s? only|under \d{2} years|age (limit|between)|no (muslims|christians|foreigners)|(christian|muslim)s? only|must be (nigerian|ghanaian|kenyan|american|british))\b/i.test(text))
    out.push({ flag: "discriminatory", finding: "Requirements may exclude people by sex, age, religion or nationality" });
  return out;
}

export const FLAG_LABEL: Record<string, string> = {
  application_fee: "Asks applicants for money", suspicious_payment: "Suspicious payment wording", suspicious_link: "Suspicious payment or contact link",
  personal_info: "Personal information in a public listing", discriminatory: "Possibly discriminatory requirement", misleading_employer: "Misleading employer information",
  duplicate: "Duplicated content", other: "Other concern",
};

export function snapshot(j: Partial<Job>) {
  const keys = ["title", "company_name", "hiring_entity", "category", "employment_type", "work_arrangement", "city", "region", "country", "salary_min", "salary_max", "currency",
    "pay_frequency", "schedule", "description", "responsibilities", "requirements", "benefits", "application_method", "application_url", "household_role", "live_in",
    "working_hours", "household_duties", "household_requirements"] as const;
  return Object.fromEntries(keys.map((k) => [k, (j as Record<string, unknown>)[k] ?? null]));
}

export async function logEvent(jobId: number | string, type: string, detail: string, actor?: Staff | null) {
  await sql`insert into job_events (job_id, type, detail, actor_id) values (${jobId}, ${type}, ${detail.slice(0, 1000)}, ${actor?.id ?? null})`;
}

/** Employer notification through the shared outbox. The key includes the job state, so a retry never sends twice. */
export const TEMPLATES: Record<string, { subject: (t: string) => string; body: (t: string, extra: string) => string }> = {
  safety_hold: { subject: (t) => `Your job post is being reviewed: ${t}`, body: (t, x) => `Thanks for posting "${t}" on Tokunbo Jobs. Our team is giving it a quick safety check before it goes live, usually within one business day.${x ? `\n\n${x}` : ""}\n\nYou don't need to do anything right now. We'll email you when it's live or if we need a change.` },
  changes_requested: { subject: (t) => `Changes needed before your job goes live: ${t}`, body: (t, x) => `We reviewed "${t}" and need a change before it can go live:\n\n${x}\n\nEdit the job from your employer dashboard and it comes back to us for a recheck. If you think this is a mistake, reply to this email to appeal.` },
  rejected: { subject: (t) => `Your job post wasn't approved: ${t}`, body: (t, x) => `We couldn't approve "${t}" for Tokunbo Jobs.\n\nReason: ${x}\n\nIf you think this is a mistake, reply to this email to appeal. Refunds follow our posting terms and are handled by our finance team.` },
  live: { subject: (t) => `Your job is live: ${t}`, body: (t, x) => `"${t}" is now live on Tokunbo Jobs${x ? ` and stays up until ${x}` : ""}. Applications arrive in your employer dashboard.` },
  suspended: { subject: (t) => `Your job post has been paused: ${t}`, body: (t, x) => `We've paused "${t}" while we look into it.\n\nReason: ${x}\n\nApplications already received are kept. Reply to this email if you have questions or want to appeal.` },
  closed: { subject: (t) => `Your job post has closed: ${t}`, body: (t, x) => `"${t}" is closed and no longer shown in job search.${x ? ` ${x}` : ""} Applications you received stay in your dashboard.` },
  renewed: { subject: (t) => `Renewed: ${t}`, body: (t, x) => `"${t}" is live again and now closes on ${x}.` },
  expiring: { subject: (t) => `Closing soon: ${t}`, body: (t, x) => `"${t}" closes on ${x}. Renew from your employer dashboard to keep it live.` },
};

export async function notifyEmployer(staff: Staff, j: Pick<Job, "id" | "title" | "employer_user_id" | "version">, template: keyof typeof TEMPLATES, extra = ""): Promise<OutboxResult | null> {
  if (!j.employer_user_id) return null;
  const [u] = (await sql`select id, email from "user" where id = ${j.employer_user_id}`) as { id: string; email: string }[];
  if (!u?.email) return null;
  const t = TEMPLATES[template]!;
  const r = await queueMessage(staff, { toUserId: u.id, toAddress: u.email, subject: t.subject(j.title), body: t.body(j.title, extra), objectType: "job", objectId: String(j.id), key: `job:${j.id}:${template}:${j.version}:${extra.slice(0, 80)}` });
  await logEvent(j.id, `notify.${template}`, `Employer email: ${r.status === "sent" ? "sent" : r.duplicate ? "already recorded" : r.status.replace("_", " ")}${r.note ? ` (${r.note})` : ""}`, staff);
  return r;
}

/** Start or renew a posting period from the actual activation time. Renewal extends from the current end date if still live. */
export function periodFrom(j: Pick<Job, "publication" | "expires_at" | "duration_days">, renew: boolean) {
  const base = renew && j.publication === "live" && j.expires_at && new Date(j.expires_at) > new Date() ? new Date(j.expires_at) : new Date();
  return new Date(base.getTime() + j.duration_days * 86400_000).toISOString();
}

/**
 * The safety decision used by both Jobs & Careers and the Approval Inbox. Approving clears the hold and, when the job is
 * already paid for and was waiting on review, publishes it. Payment alone never publishes a held job.
 */
export async function applySafetyDecision(staff: Staff, reviewId: string, decision: string, reason: string, notify: boolean):
  Promise<{ ok: true; before: unknown; after: unknown; note: string } | { ok: false; why: string }> {
  const [r] = (await sql`select s.*, j.title, j.publication, j.safety, j.entitlement, j.employer_user_id, j.version, j.expires_at, j.duration_days
    from job_safety_reviews s join jobs j on j.id = s.job_id where s.id = ${reviewId}`) as (Record<string, unknown> & { job_id: number; status: string; title: string; publication: Publication; safety: Safety; entitlement: Entitlement; employer_user_id: string | null; version: number; expires_at: string | null; duration_days: number })[];
  if (!r) return { ok: false, why: "That safety review no longer exists." };
  const map: Record<string, { status: string; safety: Safety } | undefined> = {
    approve: { status: "approved", safety: "passed" }, changes: { status: "changes_requested", safety: "changes_requested" },
    reject: { status: "rejected", safety: "rejected" }, escalate: { status: "escalated", safety: "held" }, reopen: { status: "open", safety: "held" },
  };
  const m = map[decision];
  if (!m) return { ok: false, why: "That decision isn't available." };
  if (["changes", "reject", "escalate", "reopen"].includes(decision) && reason.trim().length < 3) return { ok: false, why: "Add a reason. It's recorded and, for changes or rejection, shared with the employer." };
  const open = ["open", "escalated"].includes(r.status);
  if (decision !== "reopen" && !open) return { ok: false, why: "This review was already decided. Reopen it first." };
  const otherOpen = (await sql`select 1 from job_safety_reviews where job_id = ${r.job_id} and id <> ${reviewId} and status in ('open','escalated')`) as unknown[];
  const before = { review: r.status, safety: r.safety, publication: r.publication };
  await sql`update job_safety_reviews set status = ${m.status}, decision_reason = ${reason}, reviewer_id = ${staff.id}, decided_at = ${["open", "escalated"].includes(m.status) ? null : new Date().toISOString()} where id = ${reviewId}`;
  let safety: Safety = m.safety;
  if (decision === "approve" && otherOpen.length) safety = "held";
  let publication: Publication = r.publication;
  let note = "";
  if (decision === "approve" && safety === "passed" && r.publication === "awaiting_review") {
    if (r.entitlement === "none") { publication = "awaiting_payment"; note = " Checks passed; the job waits for payment before it can go live."; }
    else {
      publication = "live";
      const exp = periodFrom({ publication: r.publication, expires_at: r.expires_at, duration_days: r.duration_days }, false);
      await sql`update jobs set safety = 'passed', publication = 'live', activated_at = now(), expires_at = ${exp}, publication_reason = '', version = version + 1 where id = ${r.job_id}`;
      await sql`select jobs_settle_credit(${r.job_id}, 'consumed', ${staff.id}, 'Job went live')`;
      await logEvent(r.job_id, "published", `Checks passed and published by ${staff.name}; live until ${day(exp)}`, staff);
      if (notify) await notifyEmployer(staff, { id: r.job_id, title: r.title, employer_user_id: r.employer_user_id, version: r.version + 1 }, "live", day(exp));
      note = " Published: it was already paid for.";
    }
  }
  if (decision === "reject" && ["awaiting_review", "awaiting_payment", "draft"].includes(r.publication)) {
    await sql`select jobs_settle_credit(${r.job_id}, 'released', ${staff.id}, 'Safety review rejected the job before it went live')`;
  }
  if (decision === "reject" && r.publication === "live") publication = "suspended";
  if (publication !== "live" || decision !== "approve") {
    await sql`update jobs set safety = ${safety}, publication = ${publication}, publication_reason = ${decision === "approve" ? "" : reason}, version = version + 1 where id = ${r.job_id}`;
  }
  await logEvent(r.job_id, `safety.${decision}`, `${({ approve: "Safety checks passed", changes: "Changes requested", reject: "Rejected", escalate: "Escalated", reopen: "Review reopened" } as Record<string, string>)[decision]}${reason ? `: ${reason}` : ""}`, staff);
  if (notify && (decision === "changes" || decision === "reject")) await notifyEmployer(staff, { id: r.job_id, title: r.title, employer_user_id: r.employer_user_id, version: r.version + 1 }, decision === "changes" ? "changes_requested" : "rejected", reason);
  await audit(staff, { action: `job.safety_${decision}`, type: "job", id: r.job_id, reason, before, after: { review: m.status, safety, publication } });
  return { ok: true, before, after: { review: m.status, safety, publication }, note };
}

/** Open a safety review for a job (automated hits, staff concern or recheck after a material edit). */
export async function openReview(jobId: number, source: string, flags: string[], findings: string, staff: Staff | null) {
  const [existing] = (await sql`select id from job_safety_reviews where job_id = ${jobId} and status in ('open','escalated') limit 1`) as { id: number }[];
  if (existing) {
    await sql`update job_safety_reviews set flags = (select array(select distinct unnest(flags || ${flags}::text[]))), findings = trim(findings || E'\n' || ${findings}) where id = ${existing.id}`;
    return existing.id;
  }
  const [r] = (await sql`insert into job_safety_reviews (job_id, source, flags, findings) values (${jobId}, ${source}, ${flags}, ${findings}) returning id`) as { id: number }[];
  await logEvent(jobId, "safety.opened", `Safety review opened (${source})${flags.length ? `: ${flags.map((f) => FLAG_LABEL[f] ?? f).join(", ")}` : ""}`, staff);
  return r!.id;
}

/** Active restriction flags for an employer (union of every unlifted restriction). */
export async function restrictionsFor(userId: string | null) {
  if (!userId) return { new_posting: false, existing_jobs: false, candidate_discovery: false, messaging: false };
  const [r] = (await sql`select coalesce(bool_or(new_posting), false) new_posting, coalesce(bool_or(existing_jobs), false) existing_jobs,
    coalesce(bool_or(candidate_discovery), false) candidate_discovery, coalesce(bool_or(messaging), false) messaging
    from employer_restrictions where employer_user_id = ${userId} and lifted_at is null`) as { new_posting: boolean; existing_jobs: boolean; candidate_discovery: boolean; messaging: boolean }[];
  return r!;
}
