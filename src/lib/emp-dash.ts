import "server-only";
import { sql } from "@/lib/db";
import { CAND_OPTS, cleanCand, type Cand } from "@/lib/candidate";
import { candPath } from "@/lib/candidate-search";

// Data for the employer dashboard and My applications (WordPress snippet 159, prefix tcpd).

export const TZ = "America/New_York";
export const TZ_LABEL = "Eastern Time (ET)";
export const DASH = "/community/jobs/dashboard/";
export const MYAPPS = "/community/jobs/applications/";
export const POST = "/community/jobs/post/";

// WordPress status keys on screen; the app's job_applications.stage underneath.
export const STATUS: Record<string, string> = { new: "New", reviewed: "Reviewed", shortlisted: "Shortlisted", interview: "Interviewing", hired: "Hired", rejected: "Not a fit" };
const TO_DB: Record<string, string> = { new: "submitted", reviewed: "reviewing", shortlisted: "shortlisted", interview: "interview", hired: "hired", rejected: "rejected" };
const FROM_DB: Record<string, string> = { submitted: "new", reviewing: "reviewed", shortlisted: "shortlisted", interview: "interview", hired: "hired", rejected: "rejected", withdrawn: "withdrawn" };
export const stToDb = (k: string) => TO_DB[k] ?? "";
export const stFromDb = (s: string) => FROM_DB[s] ?? "new";
export const IV_MODES: Record<string, string> = { video: "Video call", phone: "Phone call", person: "In person" };

export type Iv = { ts: number; dur: number; mode: string; where: string; note: string };
export type DJob = { id: number; title: string; slug: string; publication: string; safety: string; location: string; employment_type: string; company_name: string; hiring_entity: string;
  created_at: string; activated_at: string | null; expires_at: string | null; filled_at: string | null; description: string; logo: string; views: number };
export type DApp = { id: number; job_id: number; job_title: string; cand: string; stage: string; st: string; submitted_at: string; contact: Record<string, string>; materials: Record<string, unknown>;
  emp_unread: number; cand_unread: number; last_msg_at: string | null; interview: Iv | null; profile: Cand; wp_user_id: string | null };

export function jobState(j: Pick<DJob, "publication" | "expires_at" | "filled_at">): [string, string] {
  if (j.filled_at && ["live", "expired", "closed"].includes(j.publication)) return ["filled", "Filled"];
  if (j.publication === "live") { const l = daysLeft(j.expires_at); return l !== null && l <= 7 ? ["soon", "Expiring Soon"] : ["live", "Active"]; }
  const m: Record<string, [string, string]> = { awaiting_review: ["wait", "In Review"], scheduled: ["wait", "Scheduled"], awaiting_payment: ["draft", "Unpaid"], draft: ["draft", "Draft"], expired: ["off", "Expired"], closed: ["off", "Closed"], suspended: ["off", "Paused"] };
  return m[j.publication] ?? ["off", j.publication];
}
export function daysLeft(exp: string | null) { if (!exp) return null; return Math.ceil((new Date(exp).getTime() - Date.now()) / 86400000); }

export async function employerJobs(uid: string): Promise<DJob[]> {
  const rows = (await sql`select j.id, j.title, j.slug, j.publication, j.safety, j.location_text, j.city, j.region, j.country, j.work_arrangement, j.employment_type, j.company_name, j.hiring_entity,
      j.created_at, j.activated_at, j.expires_at, j.filled_at, j.description, m.source_url logo, coalesce((select sum(views) from job_view_days v where v.job_id = j.id), 0)::int views
    from jobs j left join media m on m.wp_id = j.logo_media_wp
    where j.employer_user_id = ${uid} and j.publication <> 'archived' order by j.created_at desc limit 300`) as (Omit<DJob, "location"> & { location_text: string; city: string; region: string; country: string; work_arrangement: string })[];
  return rows.map((r) => ({ ...r, id: Number(r.id), views: Number(r.views), logo: (r.logo ?? "").replace(/^https?:\/\/(www\.)?tokunbocentral\.com/, ""),
    location: r.location_text || [r.city, r.region].filter(Boolean).join(", ") || (r.work_arrangement === "remote" ? "Remote" : r.country) }));
}

const shape = (r: Record<string, unknown>): DApp => ({
  id: Number(r.id), job_id: Number(r.job_id), job_title: String(r.job_title ?? ""), cand: String(r.cand ?? ""), stage: String(r.stage), st: stFromDb(String(r.stage)),
  submitted_at: String(r.submitted_at), contact: (r.contact as Record<string, string>) ?? {}, materials: (r.materials as Record<string, unknown>) ?? {},
  emp_unread: Number(r.emp_unread ?? 0), cand_unread: Number(r.cand_unread ?? 0), last_msg_at: (r.last_msg_at as string | null) ?? null,
  interview: r.interview && (r.interview as Iv).ts ? (r.interview as Iv) : null, profile: cleanCand(r.profile ?? {}), wp_user_id: (r.wp_user_id as string | null) ?? null,
});

/** Applications to this employer's jobs, newest first. */
export async function employerApps(uid: string, jobId?: number): Promise<DApp[]> {
  const rows = (await sql`select a.id, a.job_id, j.title job_title, a.candidate_user_id cand, a.stage, a.submitted_at, a.contact, a.materials, a.emp_unread, a.cand_unread, a.last_msg_at, a.interview,
      p.profile, p.wp_user_id
    from job_applications a join jobs j on j.id = a.job_id left join candidate_profiles p on p.user_id = a.candidate_user_id
    where j.employer_user_id = ${uid} and (${jobId ?? null}::bigint is null or a.job_id = ${jobId ?? null}) order by a.submitted_at desc limit 500`) as Record<string, unknown>[];
  return rows.map(shape);
}

export async function candidateApps(uid: string): Promise<(DApp & { company: string; live: boolean; job_path: string })[]> {
  const rows = (await sql`select a.id, a.job_id, coalesce(j.title, a.job_snapshot->>'title') job_title, a.candidate_user_id cand, a.stage, a.submitted_at, a.contact, a.materials, a.emp_unread, a.cand_unread,
      a.last_msg_at, a.interview, null::jsonb profile, null wp_user_id, coalesce(j.company_name, a.job_snapshot->>'company', '') company, (j.publication = 'live') live, j.slug
    from job_applications a left join jobs j on j.id = a.job_id where a.candidate_user_id = ${uid} order by a.submitted_at desc limit 100`) as Record<string, unknown>[];
  return rows.map((r) => ({ ...shape(r), company: String(r.company ?? ""), live: Boolean(r.live), job_path: r.slug ? `/job/${r.slug}/` : "" }));
}

/** One application with its job's employer, for permission checks. */
export async function appWithOwner(id: number) {
  if (!Number.isInteger(id) || id <= 0) return null;
  const rows = (await sql`select a.id, a.job_id, j.title job_title, a.candidate_user_id cand, a.stage, a.submitted_at, a.contact, a.materials, a.emp_unread, a.cand_unread, a.last_msg_at, a.interview,
      p.profile, p.wp_user_id, j.employer_user_id emp, j.slug, j.publication
    from job_applications a join jobs j on j.id = a.job_id left join candidate_profiles p on p.user_id = a.candidate_user_id where a.id = ${id}`) as Record<string, unknown>[];
  if (!rows[0]) return null;
  return { ...shape(rows[0]), emp: String(rows[0].emp ?? ""), slug: String(rows[0].slug ?? ""), publication: String(rows[0].publication ?? "") };
}

export const yearsLabel = (v?: string) => CAND_OPTS.years.find(([k]) => k === v)?.[1] ?? "";
export const candList = (s?: string) => (s ?? "").split(",").map((x) => x.trim()).filter(Boolean);

export function candInfo(a: DApp) {
  const c = a.profile;
  const name = (a.contact.name || `${c.first ?? ""} ${c.last ?? ""}`).trim() || "Candidate";
  return {
    name, email: a.contact.email ?? "", phone: a.contact.phone || c.phone || "", note: String(a.materials.note ?? ""), head: c.headline ?? "", yrs: yearsLabel(c.years),
    loc: [c.city, c.state].filter(Boolean).join(", "), av: avatar(name), st: a.st, c,
    profileUrl: a.profile.headline ? candPath({ user_id: a.cand, wp_user_id: a.wp_user_id, first: c.first ?? null }) : "",
  };
}

/** Initials on a coloured circle, in place of WordPress Gravatar images. */
export function avatar(name: string) {
  const ini = name.replace(/[^\p{L}\s]/gu, "").trim().split(/\s+/).slice(0, 2).map((w) => w[0] ?? "").join("").toUpperCase() || "TC";
  const hues = ["#1f4a33", "#711c35", "#7a6020", "#2f5f93", "#5a3fa8"];
  const bg = hues[[...name].reduce((n, ch) => n + ch.charCodeAt(0), 0) % hues.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="${bg}"/><text x="40" y="50" font-family="Arial,sans-serif" font-size="30" font-weight="700" fill="#fff" text-anchor="middle">${ini}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export async function savedIds(uid: string): Promise<string[]> {
  return ((await sql`select candidate_user_id from employer_saved_candidates where employer_user_id = ${uid} order by created_at desc`) as { candidate_user_id: string }[]).map((r) => r.candidate_user_id);
}

/** Display name and initials: the company on the employer's jobs, else their listing, else their own name. */
export async function dashCtx(u: { id: string; name: string; wpUserId?: number | null }, jobs: DJob[]) {
  let company = jobs.find((j) => j.company_name && j.company_name !== "Private household")?.company_name ?? "";
  const own = u.wpUserId ? ((await sql`select wp_id, name, path, featured_media_wp, length(coalesce(content_raw, '')) len from public_listings where owner_wp_user = ${u.wpUserId} limit 1`.catch(() => [])) as { wp_id: string; name: string; path: string; featured_media_wp: string | null; len: number }[])[0] : undefined;
  if (!company && own) company = own.name;
  const name = company || u.name || "Employer";
  const ini = name.replace(/[^\p{L}\s]/gu, "").trim().split(/\s+/).slice(0, 2).map((w) => w[0] ?? "").join("").toUpperCase() || "TC";
  return { name, ini, own: own ? { path: own.path, hasImg: Boolean(own.featured_media_wp), about: Number(own.len) > 80 } : null, profile: own ? own.path : "/list-your-business/" };
}

export async function msgs(appId: number) {
  return (await sql`select id, author_user_id, body, kind, created_at from job_app_messages where application_id = ${appId} order by created_at asc limit 300`) as { id: number; author_user_id: string; body: string; kind: string; created_at: string }[];
}
export async function events(appId: number) {
  return (await sql`select type, text, created_at from job_app_events where application_id = ${appId} union all
    select 'status_' || s.stage, '', s.created_at from job_application_stages s where s.application_id = ${appId} order by 3 asc`) as { type: string; text: string; created_at: string }[];
}

// Dates in the site's time zone, US style.
export const fdate = (d: string | number | Date, o: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }) =>
  new Date(d).toLocaleString("en-US", { timeZone: TZ, ...o });
export const ftime = (d: string | number | Date) => fdate(d, { hour: "numeric", minute: "2-digit" });
export function ago(d: string | number | Date) {
  const s = Math.max(1, Math.round((Date.now() - new Date(d).getTime()) / 1000));
  const u: [number, string][] = [[86400 * 365, "year"], [86400 * 30, "month"], [86400 * 7, "week"], [86400, "day"], [3600, "hour"], [60, "min"]];
  for (const [n, w] of u) if (s >= n) { const k = Math.floor(s / n); return `${k} ${w}${k === 1 ? "" : "s"} ago`; }
  return `${s} secs ago`;
}
export function dayKey(d: string | number | Date) { return new Date(d).toLocaleDateString("en-CA", { timeZone: TZ }); }

/** A local date + time in the site's time zone as a UTC timestamp (ms). */
export function zonedToUtc(date: string, time: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date), t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!m || !t) return 0;
  const guess = Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +t[1]!, +t[2]!);
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(guess)).map((x) => [x.type, x.value]));
  const asZone = Date.UTC(+p.year!, +p.month! - 1, +p.day!, +p.hour!, +p.minute!);
  return guess - (asZone - guess);
}
