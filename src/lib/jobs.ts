import "server-only";
import { sql } from "@/lib/db";
import { textToHtml } from "@/lib/forum";

// Public job board. Reads only the portal's public_jobs view (db/160): live, safety-passed, unexpired jobs from
// employers who aren't restricted. Ported from the WordPress snippet "TC: Sage Jobs layout".

/** The category tabs from the old board. Each matches the old WordPress sub-categories and the portal's categories. */
export const JOB_TABS: Record<string, { label: string; cats: string[]; roles?: string[] }> = {
  childcare: { label: "Childcare", cats: ["Nanny", "Live-in nanny", "Babysitter"], roles: ["nanny"] },
  caregiving: { label: "Caregiving", cats: ["Elderly caregiver", "Home health aide", "Companion"], roles: ["caregiver"] },
  household: { label: "Household", cats: ["Domestic & household", "Housekeeper", "Private chef", "Household assistant", "Caregiving & Household"], roles: ["housekeeper", "driver", "other"] },
  retail: { label: "Retail & Restaurants", cats: ["African grocery store worker", "Retail assistant", "Restaurant staff", "Sales representative", "Retail & Sales", "Hospitality & Food"] },
  office: { label: "Office & Admin", cats: ["Administrative assistant", "Receptionist", "Customer service", "Personal assistant", "Social media assistant", "Administration", "Customer Service"] },
  drivers: { label: "Drivers & Warehouse", cats: ["Delivery driver", "Warehouse staff", "Logistics & Driving"] },
  pro: { label: "Professional", cats: ["Professional", "Accounting & finance", "Healthcare", "IT & tech", "Education & teaching", "Legal", "Other professional",
    "Accounting & Finance", "Education", "Engineering", "IT & Software", "Marketing & Media", "Skilled Trades"] },
};

export type JobCard = {
  id: string; slug: string; title: string; company_name: string; hiring_entity: string; category: string; employment_type: string; work_arrangement: string;
  city: string; region: string; country: string; featured: boolean; activated_at: string | null;
};
export type JobDetail = JobCard & {
  salary_min: string | null; salary_max: string | null; salary_text: string; currency: string; pay_frequency: string; schedule: string;
  description: string; responsibilities: string; requirements: string; benefits: string; application_method: string; application_url: string;
  household_role: string; live_in: string; working_hours: string; expires_at: string;
};

export const jobPath = (j: { slug: string; id: string }) => `/job/${j.slug || j.id}/`;
const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");

/** First category, readable. Imported WordPress categories are comma-joined and HTML-escaped. */
export const firstCategory = (c: string) => decode(c.split(", ")[0] ?? "").trim();
export const jobPlace = (j: Pick<JobCard, "work_arrangement" | "city" | "region" | "country">) =>
  j.work_arrangement === "remote" ? "Remote" : [j.city, j.region, j.country].filter(Boolean).join(", ") + (j.work_arrangement === "hybrid" ? " (hybrid)" : "");

/** Turns stored job text into safe paragraphs: imported WordPress HTML is flattened to text first. */
export function jobText(s: string) {
  if (!s.trim()) return "";
  const text = /<[a-z][\s\S]*>/i.test(s)
    ? decode(s.replace(/<\s*br\s*\/?>/gi, "\n").replace(/<\/(p|div|h\d)>/gi, "\n\n").replace(/<li[^>]*>/gi, "\n• ").replace(/<[^>]+>/g, "")).replace(/\n{3,}/g, "\n\n")
    : s;
  return textToHtml(text.trim());
}

export async function searchJobs(f: { q: string; loc: string; tab: string; page: number; size?: number }) {
  const size = f.size ?? 20;
  const t = JOB_TABS[f.tab];
  const cats = t?.cats ?? [];
  const roles = t?.roles ?? [];
  const like = `%${f.q}%`;
  const locLike = `%${f.loc}%`;
  const rows = (await sql`
    select id::text, slug, title, company_name, hiring_entity, category, employment_type, work_arrangement, city, region, country,
      coalesce(featured_until > now(), false) featured, activated_at, count(*) over()::int total from public_jobs
    where (${f.q} = '' or title ilike ${like} or company_name ilike ${like} or description ilike ${like} or category ilike ${like})
      and (${f.loc} = '' or concat_ws(', ', city, region, country) ilike ${locLike} or (work_arrangement = 'remote' and ${f.loc} ilike 'remote%'))
      and (${f.tab} = '' or string_to_array(replace(category, '&amp;', '&'), ', ') && ${cats}::text[] or household_role = any(${roles}::text[]))
    order by (featured_until > now()) is true desc, activated_at desc nulls last, id desc
    limit ${size} offset ${(Math.max(1, f.page) - 1) * size}`) as (JobCard & { total: number })[];
  return { rows, total: rows[0]?.total ?? 0, size };
}

export async function getJob(slugOrId: string) {
  const r = (await sql`
    select id::text, slug, title, company_name, hiring_entity, category, employment_type, work_arrangement, city, region, country,
      coalesce(featured_until > now(), false) featured, activated_at, salary_min, salary_max, salary_text, currency, pay_frequency, schedule, description, responsibilities, requirements, benefits,
      application_method, (select application_url from jobs where jobs.id = p.id) application_url, household_role, live_in, working_hours, expires_at
    from public_jobs p where slug = ${slugOrId} or id::text = ${slugOrId}
    order by (slug = ${slugOrId}) desc, activated_at desc nulls last limit 1`) as JobDetail[];
  return r[0] ?? null;
}

/** The current single-posting price, in dollars, from the portal's product list. */
export async function jobPostPrice() {
  const [r] = (await sql`select price_minor from job_products where key = 'job' and active`) as { price_minor: string }[];
  return r ? (Number(r.price_minor) / 100).toFixed(2) : "39.99";
}

const FREQ: Record<string, string> = { hour: "an hour", day: "a day", week: "a week", month: "a month", year: "a year" };
export function jobPay(j: Pick<JobDetail, "salary_min" | "salary_max" | "salary_text" | "currency" | "pay_frequency">) {
  if (j.salary_text) return decode(j.salary_text);
  const money = (n: string) => new Intl.NumberFormat("en-US", { style: "currency", currency: j.currency || "USD", maximumFractionDigits: Number(n) % 1 ? 2 : 0 }).format(Number(n));
  const range = j.salary_min && j.salary_max && j.salary_min !== j.salary_max ? `${money(j.salary_min)} to ${money(j.salary_max)}` : j.salary_min ? money(j.salary_min) : j.salary_max ? `Up to ${money(j.salary_max)}` : "";
  return range && j.pay_frequency ? `${range} ${FREQ[j.pay_frequency] ?? ""}`.trim() : range;
}
