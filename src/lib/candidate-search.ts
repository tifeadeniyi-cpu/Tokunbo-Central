import "server-only";
import { sql } from "@/lib/db";
import { STAFF_ROLES } from "@/lib/staff";
import { strength, type Cand } from "@/lib/candidate";

// Employer candidate search (WordPress snippets 36 + 37). Who may search and contact: staff, anyone with a search
// pass still running, or an employer with a live job post. A staff restriction on candidate discovery or messaging wins.

type U = { id: string; role?: string | null; wpUserId?: number | null };

export async function passUntil(userId: string): Promise<Date | null> {
  const [r] = (await sql`select max(ends_at) e from candidate_search_passes where user_id = ${userId}`) as { e: string | null }[];
  return r?.e ? new Date(r.e) : null;
}

export type Access = { search: boolean; contact: boolean; why: "staff" | "pass" | "job" | "none" | "restricted"; until: Date | null };

export async function searchAccess(u: U | null): Promise<Access> {
  if (!u) return { search: false, contact: false, why: "none", until: null };
  const [r] = (await sql`select
      (select max(ends_at) from candidate_search_passes where user_id = ${u.id}) until,
      exists (select 1 from jobs where employer_user_id = ${u.id} and publication = 'live') live_job,
      coalesce(bool_or(candidate_discovery), false) no_search, coalesce(bool_or(messaging), false) no_msg
    from employer_restrictions where employer_user_id = ${u.id} and lifted_at is null`) as { until: string | null; live_job: boolean; no_search: boolean; no_msg: boolean }[];
  const until = r?.until ? new Date(r.until) : null;
  if (STAFF_ROLES.has(u.role ?? "")) return { search: true, contact: true, why: "staff", until };
  if (r?.no_search) return { search: false, contact: false, why: "restricted", until };
  const why = until && until > new Date() ? "pass" : r?.live_job ? "job" : "none";
  const ok = why !== "none";
  return { search: ok, contact: ok && !r?.no_msg, why, until };
}

export async function searchPrices(u: U | null) {
  const rows = (await sql`select key, price_minor from job_products where kind = 'search' and active`.catch(() => [])) as { key: string; price_minor: string }[];
  const p = (k: string, d: number) => { const r = rows.find((x) => x.key === k); return r ? Number(r.price_minor) / 100 : d; };
  const [o] = (await sql`select data->>'option_value' v from staging.wp_raw where kind like 'tbl:options%' and data->>'option_name' = 'tc_price_search30_enh' limit 1`.catch(() => [])) as { v: string }[];
  let enhanced = false;
  if (u?.wpUserId) {
    const [l] = (await sql`select 1 from public_listings where owner_wp_user = ${u.wpUserId} and tier = 'enhanced' limit 1`.catch(() => [])) as unknown[];
    enhanced = Boolean(l);
  }
  return { search7: p("search7", 9), search30: p("search30", 19), search30Enh: Number(o?.v) || 12, enhanced };
}

export type Filters = { q: string; loc: string; cat: string; type: string; exp: string; now: string; open: string };
export type CandRow = { user_id: string; wp_user_id: string | null; profile: Cand; first: string; last: string; score: number };

const words = (s: string, n: number) => s.toLowerCase().split(/[\s,]+/).filter(Boolean).slice(0, n);

/** Discoverable, unrestricted candidates matching the filters, best profiles first (tc_cand_score). */
export async function findCandidates(f: Filters): Promise<CandRow[]> {
  const rows = (await sql`select user_id, wp_user_id::text, profile, contact->>'first' first, contact->>'last' last,
      lower(concat_ws(' ', profile->>'headline', profile->>'titles', profile->>'skills', profile->>'certs', profile->>'langs', profile->>'summary',
        (select string_agg(w->>'t', ' ') from jsonb_array_elements(case when jsonb_typeof(profile->'work') = 'array' then profile->'work' else '[]' end) w))) hay,
      lower(concat_ws(' ', profile->>'city', profile->>'state', profile->>'country')) place
    from candidate_profiles where discoverable and admin_status = 'active'
    order by profile_updated_at desc nulls last limit 2000`) as (CandRow & { hay: string; place: string })[];
  const q = words(f.q, 6), loc = words(f.loc, 4);
  return rows.filter((r) => {
    const p = r.profile ?? {};
    if (!q.every((w) => r.hay.includes(w)) || !loc.every((w) => r.place.includes(w))) return false;
    if (f.cat && !(p.cats ?? []).includes(f.cat)) return false;
    if (f.type && !(p.types ?? []).includes(f.type)) return false;
    if (f.exp !== "" && !(Number(p.years ?? -1) >= Number(f.exp))) return false;
    if (f.now && p.avail !== "Immediately") return false;
    if (f.open && !p.open) return false;
    return true;
  }).map(({ hay: _h, place: _p, ...r }) => ({ ...r, score: strength({ ...r.profile, first: r.first }) [0] }))
    .sort((a, b) => b.score - a.score);
}

export const candName = (first?: string, last?: string) => `${first ?? ""} ${last ? last.slice(0, 1) + "." : ""}`.trim() || "Candidate";
const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "member";
/** Same address shape as WordPress (/community/jobs/candidates/{id}-{first}/); members from WordPress keep their old id. */
export const candPath = (r: { user_id: string; wp_user_id: string | null; first?: string | null }) =>
  `/community/jobs/candidates/${r.wp_user_id ?? r.user_id}-${slug(r.first ?? "member")}/`;

export async function loadByKey(key: string) {
  const isWp = /^\d{1,12}$/.test(key);
  const [r] = (await sql`select c.user_id, c.wp_user_id::text, c.profile, c.contact, c.discoverable, c.admin_status, u.email, u.name
    from candidate_profiles c join "user" u on u.id = c.user_id
    where ${isWp ? sql`c.wp_user_id = ${key}` : sql`c.user_id = ${key}`} limit 1`) as
    { user_id: string; wp_user_id: string | null; profile: Cand; contact: Cand; discoverable: boolean; admin_status: string; email: string; name: string }[];
  return r ?? null;
}
