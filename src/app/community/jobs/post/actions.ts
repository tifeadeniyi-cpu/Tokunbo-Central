"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { slugify } from "@/lib/forum";
import { EMPLOYMENT_TYPES, HOUSEHOLD_ROLE, automatedChecks, logEvent, openReview, restrictionsFor, snapshot, type Job } from "@/lib/admin/jobs";
import { sendAccountMail, siteOrigin } from "@/lib/mail";
import { allow } from "@/lib/throttle";
import { redirect } from "next/navigation";
import { payReady, startCheckout } from "@/lib/pay";
import { jobPostPrice } from "@/lib/jobs";

export type PostState = { error?: string; ok?: string } | undefined;
const t = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const money = (v: string) => (v === "" ? null : /^\d{1,7}(\.\d{1,2})?$/.test(v) ? v : "bad");

/**
 * A member posts a job (WordPress WP Job Manager submit form). The job is saved for the employer and goes through the
 * same rules as the admin portal: a credit or payment is needed and every job gets a safety check before it goes live
 * (the database refuses anything else, trigger jobs_guard).
 */
export async function postJob(_p: PostState, f: FormData): Promise<PostState> {
  const s = await auth.api.getSession({ headers: await headers() });
  if (!s) return { error: "Please sign in to post a job." };
  if (t(f, "website")) return { error: "Something went wrong." };
  const household = t(f, "hiring_entity") === "household";
  const arrangement = ["onsite", "remote", "hybrid"].includes(t(f, "work_arrangement")) ? t(f, "work_arrangement") : "onsite";
  const row = {
    title: t(f, "title", 160), hiring_entity: household ? "household" : "business", company_name: household ? "Private household" : t(f, "company_name", 160),
    category: t(f, "category", 120), employment_type: EMPLOYMENT_TYPES.includes(t(f, "employment_type")) ? t(f, "employment_type") : "", work_arrangement: arrangement,
    city: t(f, "city", 120), region: t(f, "region", 120), country: t(f, "country", 120),
    salary_min: money(t(f, "salary_min", 20)), salary_max: money(t(f, "salary_max", 20)), currency: (t(f, "currency", 3) || "USD").toUpperCase(),
    pay_frequency: ["hour", "day", "week", "month", "year"].includes(t(f, "pay_frequency")) ? t(f, "pay_frequency") : "",
    schedule: t(f, "schedule", 200), description: t(f, "description", 8000), requirements: t(f, "requirements", 4000), benefits: t(f, "benefits", 2000), responsibilities: "",
    application_method: t(f, "application_method") === "external" ? "external" : "platform", application_url: t(f, "application_url", 500),
    household_role: household && HOUSEHOLD_ROLE[t(f, "household_role")] ? t(f, "household_role") : "", live_in: ["live_in", "live_out"].includes(t(f, "live_in")) ? t(f, "live_in") : "",
    working_hours: t(f, "working_hours", 300), household_duties: "", household_requirements: "",
  };
  const errs: string[] = [];
  if (row.title.length < 4) errs.push("a job title");
  if (!household && !row.company_name) errs.push("your business name");
  if (!row.country && arrangement !== "remote") errs.push("a country (or mark the job remote)");
  if (row.description.length < 30) errs.push("a description of at least 30 characters");
  if (row.salary_min === "bad" || row.salary_max === "bad") errs.push("pay as a number like 18 or 18.50");
  if (row.salary_min && row.salary_max && row.salary_min !== "bad" && row.salary_max !== "bad" && Number(row.salary_min) > Number(row.salary_max)) errs.push("a minimum pay that isn't above the maximum");
  if (!/^[A-Z]{3}$/.test(row.currency)) errs.push("a 3-letter currency code like USD or GBP");
  if (row.application_method === "external" && !/^https:\/\/[^\s]+\.[^\s]+$/i.test(row.application_url)) errs.push("an https link where people apply");
  if (household && !row.household_role) errs.push("the household role");
  if (household && /\d{1,5}\s+\w+.*\b(street|st|avenue|ave|road|rd|lane|ln|drive|dr|court|ct|way)\b/i.test(`${row.city} ${row.region}`)) errs.push("a city or area only (no street address)");
  if (f.get("agree") !== "on") errs.push("agreement to the job posting rules");
  if (errs.length) return { error: `Please add ${errs.join(", ")}.` };
  const editId = t(f, "job_id", 12);
  if (editId) return editJob(s.user.id, editId, row);
  if ((await restrictionsFor(s.user.id)).new_posting) return { error: "Your account can't post new jobs right now. Email info@tokunbocentral.com if you think this is a mistake." };
  if (!(await allow(`jobpost:${s.user.id}`, 5, 86400))) return { error: "You've posted several jobs today. Please try again tomorrow." };

  // Use a job credit (pack, growth plan or subscription) when the employer has one.
  const pools = (await sql`select pool from job_credit_balances where employer_user_id = ${s.user.id} and available > 0 order by case pool when 'subscription' then 1 when 'growth' then 2 else 3 end`) as { pool: string }[];
  const pool = pools[0]?.pool;
  const ent = pool ? `${pool === "pack" ? "pack" : pool}_credit`.replace("subscription_credit", "subscription") : "none";
  const ins = { ...row, salary_min: row.salary_min || null, salary_max: row.salary_max || null, application_url: row.application_method === "external" ? row.application_url : "" };
  const [j] = (await sql`insert into jobs (title, slug, employer_user_id, employer_wp_user, hiring_entity, company_name, category, employment_type, work_arrangement, city, region, country,
      salary_min, salary_max, currency, pay_frequency, schedule, description, responsibilities, requirements, benefits, application_method, application_url, household_role, live_in,
      working_hours, household_duties, household_requirements, publication, safety, entitlement, created_via)
    values (${ins.title}, ${slugify(ins.title)}, ${s.user.id}, ${(s.user as { wpUserId?: number | null }).wpUserId ?? null}, ${ins.hiring_entity}, ${ins.company_name}, ${ins.category},
      ${ins.employment_type}, ${ins.work_arrangement}, ${ins.city}, ${ins.region}, ${ins.country}, ${ins.salary_min}, ${ins.salary_max}, ${ins.currency}, ${ins.pay_frequency}, ${ins.schedule},
      ${ins.description}, '', ${ins.requirements}, ${ins.benefits}, ${ins.application_method}, ${ins.application_url}, ${ins.household_role}, ${ins.live_in}, ${ins.working_hours}, '', '',
      ${pool ? "awaiting_review" : "awaiting_payment"}, 'not_checked', ${ent}, 'site')
    returning id`) as { id: number }[];
  const id = j!.id;
  await sql`update jobs set slug = ${`${slugify(ins.title)}-${id}`} where id = ${id}`;
  let funded = Boolean(pool);
  if (pool) {
    try {
      const r = (await sql`select jobs_reserve_credit(${s.user.id}, ${pool}, ${id}, ${`job-site:${id}`}, ${s.user.id}, 'Reserved when the employer posted the job') id`) as { id: number }[];
      await sql`update jobs set entitlement_ref = ${`ledger:${r[0]!.id}`} where id = ${id}`;
    } catch (e) {
      funded = false;
      await sql`update jobs set publication = 'awaiting_payment', entitlement = 'none' where id = ${id}`;
      await logEvent(id, "credit.unavailable", (e as Error).message);
    }
  }
  await sql`insert into employer_profiles (user_id, hiring_entity) values (${s.user.id}, ${ins.hiring_entity}) on conflict (user_id) do nothing`;
  await sql`insert into job_revisions (job_id, version, snapshot, reason, created_by) values (${id}, 1, ${JSON.stringify(snapshot(ins as unknown as Partial<Job>))}, 'Posted on the site', ${s.user.id})`;
  await logEvent(id, "created", `Posted by the employer on the site${funded ? ` using a ${pool} credit` : ", waiting for payment"}`);
  const hits = automatedChecks(ins as unknown as Partial<Job>);
  if (hits.length) {
    await sql`update jobs set safety = 'held' where id = ${id}`;
    await openReview(id, "automated", hits.map((h) => h.flag), hits.map((h) => h.finding).join("\n"), null);
  }
  await sendAccountMail("info@tokunbocentral.com", `New job posted: ${ins.title}`,
    `${ins.company_name} posted "${ins.title}" (${funded ? `${pool} credit used, needs a safety check` : "waiting for payment"}${hits.length ? `, automated checks flagged: ${hits.map((h) => h.flag).join(", ")}` : ""}).\nReview: ${siteOrigin()}/manage/jobs/?open=${id}`);
  revalidatePath("/community/jobs/post/");
  if (!funded && payReady()) {
    // Single job post by card: Stripe Checkout, then onPaid("job_post") sends it to the safety check.
    let url = "";
    try { url = await startCheckout({ type: "job_post", ref: id, amountMinor: Math.round(Number(await jobPostPrice()) * 100), name: `Job post (90 days): ${ins.title}`.slice(0, 120), email: s.user.email, userId: s.user.id, cancelPath: "/community/jobs/post/", service: "jobs" }); }
    catch { return { ok: "Your job is saved, but we couldn't start the card payment. Use “Pay now” under Your job posts below to try again." }; }
    redirect(url);
  }
  return { ok: funded
    ? "Your job is saved and one job credit was used. Our team gives every job a quick safety check, usually within one business day, and we'll email you when it's live."
    : "Your job is saved. Card payment isn't switched on for the new site yet, so our team will email you a payment link. Your job goes live after payment and a quick safety check." };
}

type Row = Record<string, string | null>;

/**
 * The employer edits one of their own jobs from the dashboard. Dates, payment and status stay as they are; the change is
 * saved as a new revision and gets the same automated checks as a new post. A flagged change takes the job off the board
 * until the team reviews it (the database only allows live jobs whose safety check passed).
 */
async function editJob(uid: string, id: string, row: Row): Promise<PostState> {
  if (!/^\d{1,12}$/.test(id)) return { error: "That job couldn't be found." };
  const [cur] = (await sql`select id, publication, safety from jobs where id = ${id} and employer_user_id = ${uid} and publication <> 'archived'`) as { id: number; publication: string; safety: string }[];
  if (!cur) return { error: "That job couldn't be found." };
  if (cur.publication === "suspended") return { error: "This job is paused by our team. Email info@tokunbocentral.com to make changes." };
  if (!(await allow(`jobedit:${uid}`, 30, 86400))) return { error: "You've made a lot of changes today. Please try again tomorrow." };
  const r: Row = { ...row, salary_min: row.salary_min || null, salary_max: row.salary_max || null, application_url: row.application_method === "external" ? (row.application_url ?? "") : "" };
  await sql`update jobs set title = ${r.title}, hiring_entity = ${r.hiring_entity}, company_name = ${r.company_name}, category = ${r.category}, employment_type = ${r.employment_type},
      work_arrangement = ${r.work_arrangement}, city = ${r.city}, region = ${r.region}, country = ${r.country}, salary_min = ${r.salary_min}, salary_max = ${r.salary_max},
      currency = ${r.currency}, pay_frequency = ${r.pay_frequency}, schedule = ${r.schedule}, description = ${r.description}, requirements = ${r.requirements}, benefits = ${r.benefits},
      application_method = ${r.application_method}, application_url = ${r.application_url}, household_role = ${r.household_role}, live_in = ${r.live_in}, working_hours = ${r.working_hours}
    where id = ${cur.id}`;
  const [v] = (await sql`select coalesce(max(version), 0) + 1 n from job_revisions where job_id = ${cur.id}`) as { n: number }[];
  await sql`insert into job_revisions (job_id, version, snapshot, reason, created_by) values (${cur.id}, ${v!.n}, ${JSON.stringify(snapshot(r as unknown as Partial<Job>))}, 'Edited by the employer', ${uid})`;
  await logEvent(cur.id, "edited", "Edited by the employer on the site");
  const hits = automatedChecks(r as unknown as Partial<Job>);
  if (hits.length) {
    const pub = ["live", "scheduled"].includes(cur.publication) ? "awaiting_review" : cur.publication;
    await sql`update jobs set safety = 'held', publication = ${pub} where id = ${cur.id}`;
    await openReview(cur.id, "automated", hits.map((h) => h.flag), hits.map((h) => h.finding).join("\n"), null);
    await sendAccountMail("info@tokunbocentral.com", `Edited job held: ${r.title}`,
      `An employer edited "${r.title}" and the automated checks flagged: ${hits.map((h) => h.flag).join(", ")}.\nReview: ${siteOrigin()}/manage/jobs/?open=${cur.id}`);
  }
  revalidatePath("/community/jobs/post/");
  revalidatePath("/community/jobs/");
  return { ok: hits.length ? "Your changes are saved. Our team will take a quick look before the job shows again, usually within one business day." : "Your changes are saved." };
}
