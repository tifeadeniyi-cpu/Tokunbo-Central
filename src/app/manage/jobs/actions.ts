"use server";
import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { sql } from "@/lib/db";
import { assertCap, can } from "@/lib/admin/permissions";
import { audit, addNote } from "@/lib/admin/audit";
import { queueMessage, outboxSummary } from "@/lib/admin/outbox";
import { slugify } from "@/lib/admin/content";
import { done, text } from "@/lib/admin/work";
import { day } from "@/lib/admin/format";
import {
  applySafetyDecision, automatedChecks, logEvent, notifyEmployer, openReview, periodFrom, restrictionsFor, snapshot,
  ARRANGEMENT, HOUSEHOLD_ROLE, PAY_FREQ, STAGES, type Job, type Publication,
} from "@/lib/admin/jobs";

const BASE = "/manage/jobs/";
const num = (v: FormDataEntryValue | null) => (/^\d{1,12}$/.test(String(v ?? "")) ? String(v) : null);
const MATERIAL = ["title", "description", "responsibilities", "requirements", "benefits", "application_url", "company_name", "household_duties", "household_requirements", "salary_min", "salary_max", "salary_text"];

function touch() {
  revalidatePath(BASE);
  revalidatePath("/manage/inbox/");
}

async function job(id: string) {
  const [j] = (await sql`select * from jobs where id = ${id}`) as Job[];
  return j ?? null;
}

async function member(q: string) {
  const v = q.trim().toLowerCase();
  if (!v) return null;
  const [u] = (await sql`select id, name, email from "user" where lower(email) = ${v} or lower(username) = ${v} or id = ${q.trim()} limit 1`) as { id: string; name: string; email: string }[];
  return u ?? null;
}

const money = (v: string) => (v === "" ? null : /^\d{1,9}(\.\d{1,2})?$/.test(v) ? v : "bad");

/**
 * Create or edit a job. Staff-created jobs record who created them and the employer they represent. They go through the
 * same payment and safety rules: a new job is a draft, awaits payment, or uses an employer credit; a fee waiver needs a
 * reason and the Manage Plans permission; nothing here publishes (publishing is a separate, permission-checked step).
 */
export async function saveJob(form: FormData) {
  const staff = await assertCap("jobs.edit");
  const id = num(form.get("job"));
  const cur = id ? await job(id) : null;
  if (id && !cur) done(form, BASE, "That job no longer exists.", "err");
  if (cur && Number(form.get("version")) !== cur.version) done(form, BASE, "Someone else changed this job since you opened it. Reload and try again.", "err");

  const f = {
    title: text(form, "title", 160), hiring_entity: (text(form, "hiring_entity") === "household" ? "household" : "business") as "household" | "business",
    company_name: text(form, "company_name", 160), category: text(form, "category", 80), employment_type: text(form, "employment_type", 40),
    work_arrangement: ARRANGEMENT[text(form, "work_arrangement")] ? text(form, "work_arrangement") : "onsite",
    city: text(form, "city", 100), region: text(form, "region", 100), country: text(form, "country", 80),
    salary_min: money(text(form, "salary_min", 12)), salary_max: money(text(form, "salary_max", 12)), currency: (text(form, "currency", 3) || "USD").toUpperCase(),
    pay_frequency: PAY_FREQ[text(form, "pay_frequency")] ? text(form, "pay_frequency") : "",
    schedule: text(form, "schedule", 300), description: text(form, "description", 20000), responsibilities: text(form, "responsibilities", 8000),
    requirements: text(form, "requirements", 8000), benefits: text(form, "benefits", 4000),
    application_method: text(form, "application_method") === "external" ? "external" : "platform", application_url: text(form, "application_url", 500),
    household_role: HOUSEHOLD_ROLE[text(form, "household_role")] ? text(form, "household_role") : "", live_in: ["live_in", "live_out"].includes(text(form, "live_in")) ? text(form, "live_in") : "",
    working_hours: text(form, "working_hours", 300), household_duties: text(form, "household_duties", 4000), household_requirements: text(form, "household_requirements", 4000),
    duration_days: Math.max(1, Math.min(730, Number(text(form, "duration_days")) || 90)), business_listing_wp_id: num(form.get("business_listing_wp_id")),
  };
  const errs: string[] = [];
  if (f.title.length < 4) errs.push("a job title");
  if (!f.country && f.work_arrangement !== "remote") errs.push("a country (or mark it remote)");
  if (f.description.replace(/<[^>]+>/g, "").trim().length < 30) errs.push("a description of at least 30 characters");
  if (f.salary_min === "bad" || f.salary_max === "bad") errs.push("pay as a number like 18 or 18.50");
  if (f.salary_min && f.salary_max && f.salary_min !== "bad" && f.salary_max !== "bad" && Number(f.salary_min) > Number(f.salary_max)) errs.push("a minimum pay that isn't above the maximum");
  if (!/^[A-Z]{3}$/.test(f.currency)) errs.push("a 3-letter currency code");
  if (f.application_method === "external" && !/^https:\/\/[^\s]+\.[^\s]+$/i.test(f.application_url)) errs.push("an https link for external applications");
  if (f.hiring_entity === "household" && !f.household_role) errs.push("the household role");
  if (f.hiring_entity === "household" && /\d{1,5}\s+\w+.*\b(street|st|avenue|ave|road|rd|lane|ln|drive|dr|court|ct|way)\b/i.test(`${f.city} ${f.region}`)) errs.push("a city or service area only (no street address)");
  if (errs.length) done(form, BASE, `Add ${errs.join(", ")}.`, "err");

  // Employer: required, and must not be barred from posting.
  let employerId = cur?.employer_user_id ?? null;
  const emp = text(form, "employer", 200);
  if (emp) { const u = await member(emp); if (!u) done(form, BASE, "No member matches that employer email or username.", "err"); employerId = u.id; }
  if (!employerId) done(form, BASE, "Choose the employer this job is posted for (their email or username).", "err");
  const rs = await restrictionsFor(employerId);
  if (!cur && rs.new_posting) done(form, BASE, "This employer's hiring access is restricted for new posts. Lift the restriction in Employers first.", "err");
  if (f.business_listing_wp_id) {
    const ok = (await sql`select 1 from listings where wp_id = ${f.business_listing_wp_id} and directory = 'business'`) as unknown[];
    if (!ok.length) done(form, BASE, "That directory listing number isn't a business listing.", "err");
  }
  const company = f.hiring_entity === "household" ? "Private household" : f.company_name;
  const row = { ...f, company_name: company, salary_min: f.salary_min || null, salary_max: f.salary_max || null, application_url: f.application_method === "external" ? f.application_url : "" };

  if (!cur) {
    const fund = text(form, "funding");
    const reason = text(form, "waiver_reason", 500);
    if (fund === "waived" && !can(staff, "plans.manage")) done(form, BASE, "Waiving the posting fee needs the Manage Plans permission.", "err");
    if (fund === "waived" && reason.length < 5) done(form, BASE, "Give a reason for the fee waiver. It's recorded in the audit log.", "err");
    const pool = ({ pack_credit: "pack", growth_credit: "growth", subscription: "subscription" } as Record<string, string>)[fund];
    const [created] = (await sql`insert into jobs (title, slug, employer_user_id, hiring_entity, business_listing_wp_id, company_name, category, employment_type, work_arrangement,
        city, region, country, salary_min, salary_max, currency, pay_frequency, schedule, description, responsibilities, requirements, benefits, application_method,
        application_url, household_role, live_in, working_hours, household_duties, household_requirements, duration_days, publication, safety, entitlement, entitlement_ref,
        created_via, created_by_staff)
      values (${row.title}, ${slugify(row.title)}, ${employerId}, ${row.hiring_entity}, ${row.business_listing_wp_id}, ${row.company_name}, ${row.category}, ${row.employment_type},
        ${row.work_arrangement}, ${row.city}, ${row.region}, ${row.country}, ${row.salary_min}, ${row.salary_max}, ${row.currency}, ${row.pay_frequency}, ${row.schedule},
        ${row.description}, ${row.responsibilities}, ${row.requirements}, ${row.benefits}, ${row.application_method}, ${row.application_url}, ${row.household_role},
        ${row.live_in}, ${row.working_hours}, ${row.household_duties}, ${row.household_requirements}, ${row.duration_days},
        ${fund === "draft" ? "draft" : fund === "pay" ? "awaiting_payment" : "awaiting_review"}, 'not_checked',
        ${fund === "waived" ? "waived" : pool ? fund : "none"}, ${fund === "waived" ? `waiver: ${reason}` : ""}, 'portal', ${staff.id})
      returning *`) as Job[];
    const j = created!;
    await sql`update jobs set slug = ${`${slugify(row.title)}-${j.id}`} where id = ${j.id}`;
    if (pool) {
      try {
        const lid = await sql`select jobs_reserve_credit(${employerId}, ${pool}, ${j.id}, ${`job-create:${j.id}`}, ${staff.id}, 'Reserved when staff created the job') id`;
        await sql`update jobs set entitlement_ref = ${`ledger:${(lid as { id: number }[])[0]!.id}`} where id = ${j.id}`;
      } catch (e) {
        await sql`update jobs set publication = 'awaiting_payment', entitlement = 'none' where id = ${j.id}`;
        await logEvent(j.id, "credit.unavailable", (e as Error).message, staff);
      }
    }
    await sql`insert into job_revisions (job_id, version, snapshot, reason, created_by) values (${j.id}, 1, ${JSON.stringify(snapshot(row as unknown as Partial<Job>))}, 'Created in the admin portal', ${staff.id})`;
    await logEvent(j.id, "created", `Created by ${staff.name} for the employer${fund === "waived" ? ` · fee waived: ${reason}` : ""}`, staff);
    const hits = automatedChecks(row as unknown as Partial<Job>);
    if (hits.length) {
      await sql`update jobs set safety = 'held' where id = ${j.id}`;
      await openReview(j.id, "automated", hits.map((h) => h.flag), hits.map((h) => h.finding).join("\n"), staff);
    }
    await audit(staff, { action: "job.create", type: "job", id: j.id, reason: fund === "waived" ? `Fee waived: ${reason}` : "", after: { title: row.title, employer: employerId, funding: fund } });
    touch();
    const [after] = (await sql`select publication, entitlement from jobs where id = ${j.id}`) as { publication: Publication; entitlement: string }[];
    form.set("return", `${BASE}?open=${j.id}`);
    done(form, `${BASE}?open=${j.id}`, `Job #${j.id} created${after!.publication === "awaiting_payment" && pool ? " (no credit was available, so it waits for payment)" : ""}.${hits.length ? " Automated checks raised concerns, so it's held for a safety review." : " It needs a safety check before it can be published."}`);
  }

  // Edit
  const c = cur!;
  const changed = (Object.keys(row) as (keyof typeof row)[]).filter((k) => String(row[k] ?? "") !== String((c as unknown as Record<string, unknown>)[k] ?? ""));
  if (!changed.length && employerId === c.employer_user_id) done(form, BASE, "No changes to save.");
  const material = changed.some((k) => MATERIAL.includes(k));
  await sql`update jobs set title = ${row.title}, employer_user_id = ${employerId}, hiring_entity = ${row.hiring_entity}, business_listing_wp_id = ${row.business_listing_wp_id},
      company_name = ${row.company_name}, category = ${row.category}, employment_type = ${row.employment_type}, work_arrangement = ${row.work_arrangement}, city = ${row.city},
      region = ${row.region}, country = ${row.country}, salary_min = ${row.salary_min}, salary_max = ${row.salary_max}, currency = ${row.currency}, pay_frequency = ${row.pay_frequency},
      schedule = ${row.schedule}, description = ${row.description}, responsibilities = ${row.responsibilities}, requirements = ${row.requirements}, benefits = ${row.benefits},
      application_method = ${row.application_method}, application_url = ${row.application_url}, household_role = ${row.household_role}, live_in = ${row.live_in},
      working_hours = ${row.working_hours}, household_duties = ${row.household_duties}, household_requirements = ${row.household_requirements},
      duration_days = ${row.duration_days}, curated = (select array(select distinct unnest(curated || ${changed as string[]}::text[]))), version = version + 1
    where id = ${c.id} and version = ${c.version}`;
  await sql`insert into job_revisions (job_id, version, snapshot, reason, created_by) values (${c.id}, ${c.version + 1}, ${JSON.stringify(snapshot(row as unknown as Partial<Job>))}, ${text(form, "edit_reason", 300) || "Edited in the admin portal"}, ${staff.id})`;
  let note = "";
  if (material) {
    const hits = automatedChecks(row as unknown as Partial<Job>);
    if (["held", "changes_requested", "rejected"].includes(c.safety) || hits.length) {
      // Material edits to a held job, or edits that trip a check, go back for review before the job can be (or stay) live.
      await sql`update jobs set safety = 'held', publication = case when publication = 'live' then 'awaiting_review' else publication end where id = ${c.id}`;
      await openReview(c.id, c.safety === "changes_requested" ? "recheck" : "automated", hits.map((h) => h.flag), hits.length ? hits.map((h) => h.finding).join("\n") : "Material edit after a safety decision: recheck before it goes live.", staff);
      note = c.publication === "live" ? " The edit needs a safety recheck, so the job is off the board until it's approved." : " The edit goes back to safety review.";
    }
  }
  await logEvent(c.id, "edited", `Edited by ${staff.name}: ${changed.join(", ")}`, staff);
  await audit(staff, { action: "job.edit", type: "job", id: c.id, before: Object.fromEntries(changed.map((k) => [k, (c as unknown as Record<string, unknown>)[k]])), after: Object.fromEntries(changed.map((k) => [k, row[k]])) });
  touch();
  form.set("return", `${BASE}?open=${c.id}`);
  done(form, `${BASE}?open=${c.id}`, `Job saved.${note}`);
}

/** Publication changes. The database refuses to publish anything held or unpaid, whatever calls it. */
export async function setJobStatus(form: FormData) {
  const op = text(form, "op");
  const cap = op === "publish" ? "jobs.publish" : "jobs.close";
  const staff = await assertCap(cap);
  const id = num(form.get("job"));
  const j = id ? await job(id) : null;
  if (!j) done(form, BASE, "That job no longer exists.", "err");
  const reason = text(form, "reason", 600);
  const notify = form.get("notify") === "on";
  const needReason = ["suspend", "archive", "close_early", "restore"].includes(op);
  if (needReason && reason.length < 3) done(form, BASE, "Add a reason. It's kept in the job's history.", "err");
  const before = { publication: j.publication, expires_at: j.expires_at };
  let msg = "";
  try {
    if (op === "publish") {
      if (j.safety !== "passed") done(form, BASE, "This job hasn't passed its safety review. Approve it in Safety Reviews first.", "err");
      if (j.entitlement === "none") done(form, BASE, "This job isn't paid for. It needs a payment, a credit, a plan or an authorised waiver.", "err");
      if ((await restrictionsFor(j.employer_user_id)).existing_jobs) done(form, BASE, "The employer's jobs are restricted. Lift the restriction first.", "err");
      const exp = periodFrom(j, false);
      await sql`update jobs set publication = 'live', activated_at = now(), expires_at = ${exp}, closed_at = null, publication_reason = '', version = version + 1 where id = ${j.id}`;
      await sql`select jobs_settle_credit(${j.id}, 'consumed', ${staff.id}, 'Job went live')`;
      await logEvent(j.id, "published", `Published by ${staff.name}; live until ${day(exp)}`, staff);
      if (notify) await notifyEmployer(staff, { ...j, version: j.version + 1 }, "live", day(exp));
      msg = `Published. Live until ${day(exp)}.`;
    } else if (op === "close_early") {
      if (j.publication !== "live") done(form, BASE, "Only a live job can be closed.", "err");
      await sql`update jobs set publication = 'closed', closed_at = now(), publication_reason = ${reason}, version = version + 1 where id = ${j.id}`;
      await logEvent(j.id, "closed", `Closed by ${staff.name}: ${reason}`, staff);
      if (notify) await notifyEmployer(staff, { ...j, version: j.version + 1 }, "closed", "");
      msg = "Closed. It has left job search; applications are kept.";
    } else if (op === "suspend") {
      await sql`update jobs set publication = 'suspended', publication_reason = ${reason}, version = version + 1 where id = ${j.id}`;
      await logEvent(j.id, "suspended", `Suspended by ${staff.name}: ${reason}`, staff);
      if (notify) await notifyEmployer(staff, { ...j, version: j.version + 1 }, "suspended", reason);
      msg = "Suspended. It's hidden until restored.";
    } else if (op === "archive") {
      await sql`update jobs set publication = 'archived', publication_reason = ${reason}, version = version + 1 where id = ${j.id}`;
      await sql`select jobs_settle_credit(${j.id}, 'released', ${staff.id}, 'Job archived before going live')`;
      await logEvent(j.id, "archived", `Archived by ${staff.name}: ${reason}`, staff);
      msg = "Archived. Nothing is deleted; restore it any time.";
    } else if (op === "restore") {
      if (!["suspended", "archived", "closed", "expired"].includes(j.publication)) done(form, BASE, "Only suspended, archived, closed or expired jobs can be restored.", "err");
      // Restored jobs go back to review (or payment). A live period is never restarted silently: use Renew.
      const to: Publication = j.entitlement === "none" ? "awaiting_payment" : "awaiting_review";
      await sql`update jobs set publication = ${to}, publication_reason = ${reason}, version = version + 1 where id = ${j.id}`;
      await logEvent(j.id, "restored", `Restored to ${to.replace("_", " ")} by ${staff.name}: ${reason}`, staff);
      msg = `Restored to ${to === "awaiting_payment" ? "awaiting payment" : "awaiting review"}.`;
    } else if (op === "renew") {
      // Renewal extends the current listing (same job, same applications, no repeat applicant alerts). It needs a credit
      // or an authorised waiver here; paid renewals go through the employer's checkout.
      if (!["live", "expired", "closed"].includes(j.publication)) done(form, BASE, "Only live, closed or expired jobs can be renewed.", "err");
      if (j.safety !== "passed") done(form, BASE, "This job needs to pass its safety review before it can be renewed.", "err");
      const fund = text(form, "funding");
      if (fund === "waived") {
        if (!can(staff, "plans.manage")) done(form, BASE, "A free renewal needs the Manage Plans permission.", "err");
        if (reason.length < 5) done(form, BASE, "Give a reason for the free renewal. It's audited.", "err");
      } else if (["pack", "growth", "subscription"].includes(fund)) {
        await sql`select jobs_reserve_credit(${j.employer_user_id}, ${fund}, ${j.id}, ${`job-renew:${j.id}:${j.version}`}, ${staff.id}, 'Renewal')`;
        await sql`select jobs_settle_credit(${j.id}, 'consumed', ${staff.id}, 'Renewal')`;
      } else done(form, BASE, "Choose how the renewal is paid: an employer credit or an authorised waiver. Paid renewals go through the employer's checkout.", "err");
      const exp = periodFrom(j, true);
      await sql`update jobs set publication = 'live', expires_at = ${exp}, activated_at = case when publication = 'live' then activated_at else now() end, closed_at = null, version = version + 1 where id = ${j.id}`;
      await logEvent(j.id, "renewed", `Renewed by ${staff.name} until ${day(exp)} (${fund === "waived" ? `free: ${reason}` : `${fund} credit`})`, staff);
      if (notify) await notifyEmployer(staff, { ...j, version: j.version + 1 }, "renewed", day(exp));
      msg = `Renewed until ${day(exp)}.`;
    } else done(form, BASE, "Unknown action.", "err");
  } catch (e) {
    const m = (e as Error).message;
    if (m === "NEXT_REDIRECT" || (e as { digest?: string }).digest?.startsWith("NEXT_REDIRECT")) throw e;
    done(form, BASE, m.replace(/^.*?ERROR:\s*/, ""), "err");
  }
  const [a] = (await sql`select publication, expires_at from jobs where id = ${j.id}`) as { publication: string; expires_at: string }[];
  await audit(staff, { action: `job.${op}`, type: "job", id: j.id, reason, before, after: a });
  touch();
  done(form, BASE, msg);
}

export async function runChecks(form: FormData) {
  const staff = await assertCap("jobs.edit");
  const j = await job(num(form.get("job")) ?? "0");
  if (!j) done(form, BASE, "That job no longer exists.", "err");
  const hits = automatedChecks(j);
  if (!hits.length) { await logEvent(j.id, "checks", `Automated checks found nothing (run by ${staff.name})`, staff); touch(); done(form, BASE, "Automated checks found nothing. A reviewer still needs to pass it before publishing."); }
  await openReview(j.id, "automated", hits.map((h) => h.flag), hits.map((h) => h.finding).join("\n"), staff);
  if (j.safety !== "held") await sql`update jobs set safety = 'held', publication = case when publication = 'live' then 'awaiting_review' else publication end, version = version + 1 where id = ${j.id}`;
  touch();
  done(form, BASE, `${hits.length} concern${hits.length === 1 ? "" : "s"} found. The job is held for review.`);
}

/** Staff concern or a submitted review for a job not yet checked. */
export async function requestReview(form: FormData) {
  const staff = await assertCap("jobs.edit");
  const j = await job(num(form.get("job")) ?? "0");
  if (!j) done(form, BASE, "That job no longer exists.", "err");
  const flag = text(form, "flag", 40) || "other";
  const note = text(form, "findings", 2000);
  if (note.length < 5) done(form, BASE, "Describe the concern.", "err");
  const rid = await openReview(j.id, "staff", [flag], note, staff);
  await sql`update jobs set safety = 'held', publication = case when publication = 'live' and ${form.get("pull") === "on"} then 'awaiting_review' else publication end, version = version + 1 where id = ${j.id}`;
  await audit(staff, { action: "job.flag", type: "job", id: j.id, reason: note, after: { review: rid, flag } });
  touch();
  done(form, BASE, "Safety review opened.");
}

export async function safetyDecision(form: FormData) {
  const staff = await assertCap("jobs.safety");
  const rid = num(form.get("review"));
  if (!rid) done(form, BASE, "Unknown review.", "err");
  const decision = text(form, "decision");
  const reason = text(form, "reason", 1000);
  const evidence = text(form, "evidence", 2000);
  if (evidence) await sql`update job_safety_reviews set evidence = trim(evidence || E'\n' || ${evidence}) where id = ${rid}`;
  const r = await applySafetyDecision(staff, rid, decision, reason, form.get("notify") === "on");
  if (!r.ok) done(form, BASE, r.why, "err");
  const internal = text(form, "internal", 5000);
  if (internal) await addNote(staff, "job_review", rid, internal);
  if (form.get("restrict") === "on" && can(staff, "employers.restrict")) {
    const [j] = (await sql`select j.employer_user_id from job_safety_reviews s join jobs j on j.id = s.job_id where s.id = ${rid}`) as { employer_user_id: string | null }[];
    if (j?.employer_user_id) {
      await sql`insert into employer_restrictions (employer_user_id, new_posting, reason, created_by) values (${j.employer_user_id}, true, ${`From safety review #${rid}: ${reason}`}, ${staff.id})`;
      await audit(staff, { action: "employer.restrict", type: "employer", id: j.employer_user_id, reason, after: { new_posting: true } });
    }
  }
  touch();
  done(form, BASE, `Decision recorded.${r.note}`);
}

export async function appealReview(form: FormData) {
  const staff = await assertCap("jobs.safety");
  const rid = num(form.get("review"));
  const reason = text(form, "reason", 1000);
  if (!rid || reason.length < 5) done(form, BASE, "Describe the appeal (what the employer said).", "err");
  const [r] = (await sql`select job_id, status from job_safety_reviews where id = ${rid}`) as { job_id: number; status: string }[];
  if (!r || !["rejected", "changes_requested"].includes(r.status)) done(form, BASE, "Only rejected or change-requested reviews can be appealed.", "err");
  const [n] = (await sql`insert into job_safety_reviews (job_id, source, findings, appeal_of) values (${r.job_id}, 'appeal', ${reason}, ${rid}) returning id`) as { id: number }[];
  await sql`update jobs set safety = 'held' where id = ${r.job_id}`;
  await logEvent(r.job_id, "safety.appeal", `Appeal logged by ${staff.name}: ${reason}`, staff);
  await audit(staff, { action: "job.appeal", type: "job", id: r.job_id, reason, after: { review: n!.id, appeal_of: rid } });
  touch();
  form.set("return", `${BASE}?tab=safety&open=${n!.id}`);
  done(form, `${BASE}?tab=safety&open=${n!.id}`, "Appeal opened as a new review. Ask a different reviewer to decide it.");
}

export async function jobNote(form: FormData) {
  const staff = await assertCap("jobs.view");
  const type = ["job", "employer", "candidate", "job_application", "job_review"].includes(text(form, "type")) ? text(form, "type") : "job";
  const id = text(form, "id", 64);
  if (!/^[0-9A-Za-z_-]{1,64}$/.test(id)) done(form, BASE, "Unknown record.", "err");
  await addNote(staff, type, id, text(form, "note", 5000));
  done(form, BASE, "Note added.");
}

// ---------- Employers ----------

export async function restrictEmployer(form: FormData) {
  const staff = await assertCap("employers.restrict");
  const uid = text(form, "employer", 64);
  const scope = { new_posting: form.get("new_posting") === "on", existing_jobs: form.get("existing_jobs") === "on", candidate_discovery: form.get("candidate_discovery") === "on", messaging: form.get("messaging") === "on" };
  const reason = text(form, "reason", 1000);
  if (!Object.values(scope).some(Boolean)) done(form, BASE, "Choose what the restriction blocks: new posts, existing jobs, candidate search or messaging.", "err");
  if (reason.length < 5) done(form, BASE, "Give a reason. It's kept with the restriction.", "err");
  const [r] = (await sql`insert into employer_restrictions (employer_user_id, new_posting, existing_jobs, candidate_discovery, messaging, reason, created_by)
    values (${uid}, ${scope.new_posting}, ${scope.existing_jobs}, ${scope.candidate_discovery}, ${scope.messaging}, ${reason}, ${staff.id}) returning id`) as { id: number }[];
  await audit(staff, { action: "employer.restrict", type: "employer", id: uid, reason, after: scope });
  touch();
  done(form, BASE, `Hiring restricted (#${r!.id}). The member account itself is not suspended.${scope.existing_jobs ? " Their live jobs are hidden from the public board." : ""}`);
}

export async function liftRestriction(form: FormData) {
  const staff = await assertCap("employers.restrict");
  const id = num(form.get("restriction"));
  const reason = text(form, "reason", 1000);
  if (!id || reason.length < 3) done(form, BASE, "Give a reason for lifting the restriction.", "err");
  const r = (await sql`update employer_restrictions set lifted_at = now(), lifted_by = ${staff.id}, lift_reason = ${reason} where id = ${id} and lifted_at is null returning employer_user_id`) as { employer_user_id: string }[];
  if (!r.length) done(form, BASE, "That restriction was already lifted.", "err");
  await audit(staff, { action: "employer.restore", type: "employer", id: r[0]!.employer_user_id, reason, after: { restriction: id } });
  touch();
  done(form, BASE, "Hiring access restored.");
}

export async function setEmployer(form: FormData) {
  const staff = await assertCap("employers.restrict");
  const uid = text(form, "employer", 64);
  const verification = ["unverified", "pending", "verified", "rejected"].includes(text(form, "verification")) ? text(form, "verification") : "unverified";
  const entity = text(form, "hiring_entity") === "household" ? "household" : "business";
  const reason = text(form, "reason", 600);
  if (verification === "verified" && reason.length < 5) done(form, BASE, "Say how the employer was verified (registry, call, documents).", "err");
  const [b] = (await sql`select verification, hiring_entity from employer_profiles where user_id = ${uid}`) as Record<string, string>[];
  await sql`insert into employer_profiles (user_id, verification, hiring_entity) values (${uid}, ${verification}, ${entity})
    on conflict (user_id) do update set verification = excluded.verification, hiring_entity = excluded.hiring_entity, updated_at = now()`;
  await audit(staff, { action: "employer.update", type: "employer", id: uid, reason, before: b ?? null, after: { verification, hiring_entity: entity } });
  touch();
  done(form, BASE, "Employer updated.");
}

export async function employerTeam(form: FormData) {
  const staff = await assertCap("employers.restrict");
  const uid = text(form, "employer", 64);
  const op = text(form, "op");
  if (op === "add") {
    const u = await member(text(form, "member", 200));
    if (!u) done(form, BASE, "No member matches that email or username.", "err");
    if (u.id === uid) done(form, BASE, "That's the employer account itself.", "err");
    await sql`insert into employer_team (employer_user_id, member_user_id, role, added_by) values (${uid}, ${u.id}, ${text(form, "role") === "admin" ? "admin" : "recruiter"}, ${staff.id}) on conflict do nothing`;
    await audit(staff, { action: "employer.team_add", type: "employer", id: uid, after: { member: u.id } });
  } else {
    const m = text(form, "member", 64);
    await sql`delete from employer_team where employer_user_id = ${uid} and member_user_id = ${m}`;
    await audit(staff, { action: "employer.team_remove", type: "employer", id: uid, before: { member: m } });
  }
  touch();
  done(form, BASE, op === "add" ? "Team member authorised." : "Team member removed.");
}

// ---------- Candidates ----------

export async function candidateStatus(form: FormData) {
  const staff = await assertCap("jobs.safety");
  const uid = text(form, "candidate", 64);
  const to = text(form, "to") === "restricted" ? "restricted" : "active";
  const reason = text(form, "reason", 1000);
  if (reason.length < 5) done(form, BASE, "Give a reason. It's recorded.", "err");
  await sql`update candidate_profiles set admin_status = ${to}, restriction_reason = ${to === "restricted" ? reason : ""} where user_id = ${uid}`;
  await audit(staff, { action: to === "restricted" ? "candidate.restrict" : "candidate.restore", type: "candidate", id: uid, reason });
  touch();
  done(form, BASE, to === "restricted" ? "Profile restricted: it's hidden from candidate search. The candidate keeps their account and applications." : "Profile restored. It shows in search again only if the candidate chose to be discoverable.");
}

/** Corrections go to the candidate; staff never edit qualifications, history or answers. */
export async function requestCorrection(form: FormData) {
  const staff = await assertCap("candidates.view");
  const uid = text(form, "candidate", 64);
  const message = text(form, "message", 3000);
  if (message.length < 10) done(form, BASE, "Write what the candidate should correct.", "err");
  const [u] = (await sql`select id, email from "user" where id = ${uid}`) as { id: string; email: string }[];
  if (!u) done(form, BASE, "Unknown member.", "err");
  const r = await queueMessage(staff, { toUserId: u.id, toAddress: u.email, subject: "Please update your Tokunbo Jobs profile", body: `${message}\n\nYou can edit your profile from your member dashboard. We don't change profiles for you.`, objectType: "candidate", objectId: uid });
  await audit(staff, { action: "candidate.correction_request", type: "candidate", id: uid });
  touch();
  done(form, BASE, outboxSummary(r));
}

// ---------- Applications ----------

/** Re-send the employer's "new application" email. Each retry is its own outbox record; a double-click doesn't send twice. */
export async function retryNotification(form: FormData) {
  const staff = await assertCap("applications.support");
  const id = num(form.get("application"));
  const [a] = (await sql`select a.id, a.job_id, j.title, u.id uid, u.email, (select count(*)::int from admin_messages m where m.object_type = 'job_application' and m.object_id = a.id::text) tries
    from job_applications a join jobs j on j.id = a.job_id left join "user" u on u.id = j.employer_user_id where a.id = ${id}`) as { id: number; job_id: number; title: string; uid: string | null; email: string | null; tries: number }[];
  if (!a) done(form, BASE, "Unknown application.", "err");
  if (!a.email) done(form, BASE, "The job has no employer account with an email, so there's nobody to notify.", "err");
  const r = await queueMessage(staff, { toUserId: a.uid, toAddress: a.email, subject: `New application: ${a.title}`, body: `You have a new application for "${a.title}" on Tokunbo Jobs.\n\nView it and update its status in your employer dashboard.`, objectType: "job_application", objectId: String(a.id), key: `app:${a.id}:notify:${a.tries + 1}:${text(form, "nonce", 40)}` });
  const delivery = r.status === "sent" ? "processed" : r.status === "failed" ? "notification_failed" : "notification_not_sent";
  await sql`update job_applications set delivery = ${delivery}, delivery_note = ${r.note}, updated_at = now() where id = ${a.id}`;
  await audit(staff, { action: "application.retry_notification", type: "job_application", id: a.id, after: { status: r.status } });
  touch();
  done(form, BASE, `${outboxSummary(r)} The hiring stage is unchanged.`);
}

/** Exceptional assisted stage change: permission, reason, explicit confirmation and an audit record. */
export async function assistedStage(form: FormData) {
  const staff = await assertCap("applications.support");
  const id = num(form.get("application"));
  const stage = text(form, "stage");
  const reason = text(form, "reason", 1000);
  if (!STAGES.includes(stage as (typeof STAGES)[number])) done(form, BASE, "Choose a stage.", "err");
  if (reason.length < 10 || form.get("confirm") !== "on") done(form, BASE, "Assisted changes need the employer's request described in the reason and the confirmation ticked.", "err");
  const [a] = (await sql`select stage from job_applications where id = ${id}`) as { stage: string }[];
  if (!a) done(form, BASE, "Unknown application.", "err");
  await sql`update job_applications set stage = ${stage}, updated_at = now() where id = ${id}`;
  await sql`insert into job_application_stages (application_id, stage, by_user, assisted, reason) values (${id}, ${stage}, ${staff.id}, true, ${reason})`;
  await audit(staff, { action: "application.assisted_stage", type: "job_application", id: id!, reason, before: a, after: { stage } });
  touch();
  done(form, BASE, "Stage changed on the employer's behalf and recorded.");
}

// ---------- Credits ----------

/** Manual credit adjustment: a ledger entry with a reason, never an edit to a balance. */
export async function adjustCredits(form: FormData) {
  const staff = await assertCap("credits.adjust");
  const emp = await member(text(form, "employer", 200));
  if (!emp) done(form, BASE, "No member matches that employer email or username.", "err");
  const pool = ["pack", "growth", "subscription"].includes(text(form, "pool")) ? text(form, "pool") : "";
  const n = Number(text(form, "credits", 4));
  const reason = text(form, "reason", 600);
  if (!pool) done(form, BASE, "Choose the credit pool.", "err");
  if (!Number.isInteger(n) || n === 0 || Math.abs(n) > 50) done(form, BASE, "Enter a whole number of credits between -50 and 50 (not 0).", "err");
  if (reason.length < 10) done(form, BASE, "Explain the adjustment (at least 10 characters). It's permanent in the ledger.", "err");
  if (n < 0) {
    const [b] = (await sql`select available from job_credit_balances where employer_user_id = ${emp.id} and pool = ${pool}`) as { available: number }[];
    if ((b?.available ?? 0) + n < 0) done(form, BASE, `That would take the balance below zero (available: ${b?.available ?? 0}).`, "err");
  }
  const key = `adjust:${text(form, "nonce", 60) || randomUUID()}`;
  await sql`insert into job_credit_ledger (employer_user_id, pool, entry, credits, reason, reference, idem_key, created_by)
    values (${emp.id}, ${pool}, 'adjusted', ${n}, ${reason}, ${text(form, "reference", 200)}, ${key}, ${staff.id}) on conflict (idem_key) do nothing`;
  await audit(staff, { action: "credits.adjust", type: "employer", id: emp.id, reason, after: { pool, credits: n } });
  touch();
  done(form, BASE, `Recorded ${n > 0 ? "+" : ""}${n} ${pool} credit${Math.abs(n) === 1 ? "" : "s"} for ${emp.name}.`);
}

export async function expireNow(form: FormData) {
  const staff = await assertCap("jobs.close");
  const [r] = (await sql`select jobs_expire_due() n`) as { n: number }[];
  await audit(staff, { action: "jobs.expire_run", type: "job", id: "all", after: { expired: r!.n } });
  touch();
  done(form, BASE, r!.n ? `${r!.n} job${r!.n === 1 ? "" : "s"} past their end date marked Expired.` : "No live jobs are past their end date.");
}

