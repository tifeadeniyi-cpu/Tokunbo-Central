import "server-only";
import { sql } from "@/lib/db";

/**
 * Directory administration helpers. Everything reads the imported listings table (the one the public directory
 * renders) plus the overlay tables in db/150. Ownership, verification, plan and publication are four separate
 * attributes and are derived independently here.
 */
export type Dir = "business" | "church" | "mosque";
export const DIR_TAB: Record<string, Dir> = { businesses: "business", churches: "church", mosques: "mosque" };
export const TAB_OF: Record<Dir, string> = { business: "businesses", church: "churches", mosque: "mosques" };
export const DIR_LABEL: Record<Dir, string> = { business: "Business", church: "Church", mosque: "Mosque" };
export const NEW_LISTING_MIN = 1_000_000;

export const PUBLICATION = ["draft", "in_review", "published", "changes_requested", "suspended", "archived"] as const;
export type Publication = (typeof PUBLICATION)[number];
export const PUB_LABEL: Record<Publication, [string, string]> = {
  draft: ["Draft", "muted"], in_review: ["In review", "warn"], published: ["Published", "ok"], changes_requested: ["Changes requested", "warn"], suspended: ["Suspended", "bad"], archived: ["Archived", "muted"],
};
/** The public site only knows listings.status; this is what each publication state writes there. */
export const PUB_STATUS: Record<Publication, string> = { draft: "draft", in_review: "draft", published: "publish", changes_requested: "draft", suspended: "draft", archived: "trash" };

export const OWNERSHIP = ["unclaimed", "claim_pending", "claimed", "disputed"] as const;
export const OWN_LABEL: Record<string, [string, string]> = { unclaimed: ["Unclaimed", "muted"], claim_pending: ["Claim pending", "warn"], claimed: ["Claimed", "ok"], disputed: ["Disputed", "bad"] };
export const VERIFICATION = ["unverified", "pending", "verified", "reverify"] as const;
export const VER_LABEL: Record<string, [string, string]> = { unverified: ["Unverified", "muted"], pending: ["Pending verification", "warn"], verified: ["Verified", "ok"], reverify: ["Needs reverification", "warn"] };
export const PLAN_LABEL: Record<string, string> = { basic: "Basic", enhanced: "Enhanced", premium: "Premium" };

// SQL fragments over `listings l` left joined to `listing_admin a`. Each state is computed on its own.
export const PUB_SQL = sql`coalesce(a.publication, case l.status when 'publish' then 'published' when 'trash' then 'archived' else 'in_review' end)`;
export const OWN_SQL = sql`case when coalesce(a.disputed, false) then 'disputed' when l.owner_wp_user is not null then 'claimed'
  when exists (select 1 from listing_claims c where c.listing_wp_id = l.wp_id and c.status in ('pending','needs_evidence')) then 'claim_pending' else 'unclaimed' end`;
export const VER_SQL = sql`case
  when exists (select 1 from listing_verifications v where v.listing_wp_id = l.wp_id and v.kind = 'ownership' and v.status = 'verified' and (v.reverify_by is null or v.reverify_by >= current_date)) then 'verified'
  when exists (select 1 from listing_verifications v where v.listing_wp_id = l.wp_id and v.kind = 'ownership' and v.status = 'verified') then 'reverify'
  when l.verified_at <> '' then 'verified'
  when exists (select 1 from listing_verifications v where v.listing_wp_id = l.wp_id and v.status = 'pending') then 'pending'
  else 'unverified' end`;
export const PLAN_SQL = sql`case when l.tier in ('enhanced','premium') then l.tier else 'basic' end`;

export type Freshness = { contact_days: number; reverify_months: number; link_days: number };
export async function freshness(): Promise<Freshness> {
  const [r] = (await sql`select value from admin_settings where key = 'directory_freshness'`) as { value: Partial<Freshness> }[];
  return { contact_days: 365, reverify_months: 12, link_days: 30, ...(r?.value ?? {}) };
}

/**
 * Directory prices come from the WordPress product settings (tc_price_* options, copied into staging), with the
 * defaults WordPress itself falls back to (Snippet 33, tc_mk_price). Nothing here is a remembered price.
 */
const CATALOG_DEFAULTS: Record<string, number> = { listing: 15, claim: 15, enhanced: 40, premium: 100, featured_biz: 15 };
export type CatalogItem = { key: string; label: string; price: number; terms: string; fromSettings: boolean };
export async function directoryCatalog(): Promise<CatalogItem[]> {
  const opts = (await sql`select data->>'option_name' k, data->>'option_value' v from staging.wp_raw where kind = 'tbl:options' and data->>'option_name' = any(${Object.keys(CATALOG_DEFAULTS).map((k) => `tc_price_${k}`)})`.catch(() => [])) as { k: string; v: string }[];
  const price = (k: string) => { const o = opts.find((x) => x.k === `tc_price_${k}`); const n = o ? Number(o.v) : NaN; return { price: Number.isFinite(n) && o!.v !== "" ? n : CATALOG_DEFAULTS[k]!, fromSettings: Boolean(o && o.v !== "") }; };
  return [
    { key: "listing", label: "Basic listing (businesses)", terms: "One-time. Owner lists and claims in one step.", ...price("listing") },
    { key: "claim", label: "Claim an existing business listing", terms: "One-time. Unowned business listings only; churches and mosques claim free.", ...price("claim") },
    { key: "enhanced", label: "Enhanced listing", terms: "One-time upgrade. Includes the claim.", ...price("enhanced") },
    { key: "premium", label: "Premium listing", terms: "One-time upgrade, set up by the team. Includes the claim.", ...price("premium") },
    { key: "featured_biz", label: "Featured placement (Enhanced businesses)", terms: "30 days per purchase; stacks on the current end date.", ...price("featured_biz") },
  ];
}
export const COMMUNITY_TERMS = "Church and mosque listings are free (since October 2026) and are published automatically unless they look like spam. Claims are free. Paid plans don't apply.";

/** Gives a new-site member the WordPress-style id that listing ownership is stored under, once. */
export async function ensureWpUserId(userId: string): Promise<number | null> {
  const [u] = (await sql`update "user" set "wpUserId" = coalesce("wpUserId", nextval('new_site_wp_user_id')::int) where id = ${userId} returning "wpUserId"`) as { wpUserId: number }[];
  return u?.wpUserId ?? null;
}

/**
 * Approves an ownership claim in one statement: the listing gets the claimant as owner only if it has no owner
 * or already belongs to them, and the claim is approved only if that happened. Two approvals racing for the same
 * listing can't both win, and an existing different owner is never replaced (that needs a transfer).
 */
export async function approveClaimAtomic(claimId: string, reason: string, reverifyMonths: number, staffId: string) {
  const [c] = (await sql`select c.listing_wp_id, c.user_id, c.status from listing_claims c where c.id = ${claimId}`) as { listing_wp_id: number | null; user_id: string | null; status: string }[];
  if (!c) return { ok: false as const, why: "That claim no longer exists." };
  if (!c.listing_wp_id || !c.user_id) return { ok: false as const, why: "The claim has no listing or no member account to make owner." };
  if (c.status === "approved") return { ok: false as const, why: "Someone else already approved this claim." };
  const wp = await ensureWpUserId(c.user_id);
  const [r] = (await sql`with l as (
      update listings set owner_wp_user = ${wp}, modified_at = now() where wp_id = ${c.listing_wp_id} and (owner_wp_user is null or owner_wp_user = ${wp}) returning wp_id),
    cl as (update listing_claims set status = 'approved', decision_reason = ${reason}, decided_at = now() where id = ${claimId} and status <> 'approved' and exists (select 1 from l) returning id)
    select (select count(*) from l)::int listing, (select count(*) from cl)::int claim`) as { listing: number; claim: number }[];
  if (!r?.listing) return { ok: false as const, why: "This listing already has a different owner. Use Directory → Ownership → Transfer instead of approving.", listing: c.listing_wp_id };
  if (!r.claim) return { ok: false as const, why: "Someone else already decided this claim.", listing: c.listing_wp_id };
  // An approved claim with evidence is an ownership verification. It is not a licence check or an endorsement.
  await sql`insert into listing_verifications (listing_wp_id, kind, status, method, evidence, claim_id, reviewer_id, reviewed_at, reverify_by)
    values (${c.listing_wp_id}, 'ownership', 'verified', 'Ownership claim review', ${`Claim ${claimId}`}, ${claimId}, ${staffId}, now(), (current_date + make_interval(months => ${reverifyMonths}))::date)`;
  await sql`update listings set verified_at = to_char(now(), 'YYYY-MM-DD') where wp_id = ${c.listing_wp_id}`;
  return { ok: true as const, listing: c.listing_wp_id, owner: wp };
}

/** Type-specific fields kept in listing_admin.details, shown and edited per directory. */
export const DETAIL_FIELDS: Record<Dir | "shared", { key: string; label: string; hint?: string; long?: boolean }[]> = {
  shared: [
    { key: "website", label: "Website", hint: "https://" }, { key: "email", label: "Public email", hint: "Organisation address only" },
    { key: "address", label: "Street address or service area" }, { key: "socials", label: "Social links", hint: "One per line", long: true },
  ],
  business: [
    { key: "subcategory", label: "Subcategory" }, { key: "services", label: "Products and services", long: true },
    { key: "hours", label: "Opening hours", hint: "e.g. Mon–Fri 9–6", long: true }, { key: "languages", label: "Languages" },
  ],
  church: [
    { key: "denomination", label: "Denomination" }, { key: "parish", label: "Congregation or parish" },
    { key: "service_times", label: "Service times", long: true }, { key: "languages", label: "Worship languages" },
    { key: "accessibility", label: "Accessibility" }, { key: "livestream", label: "Livestream link", hint: "https://" },
    { key: "programs", label: "Community programs", long: true },
  ],
  mosque: [
    { key: "affiliation", label: "Community or affiliation" }, { key: "prayer", label: "Prayer and Jumu’ah times", long: true },
    { key: "languages", label: "Languages" }, { key: "facilities", label: "Facilities and accessibility", long: true },
    { key: "programs", label: "Community programs", long: true },
  ],
};

/** Contact details found in the imported page text (WordPress stored them in the body, not in fields). */
export function extractContacts(html: string) {
  const text = html.replace(/<[^>]+>/g, " ");
  const urls = [...new Set([...html.matchAll(/href="(https?:\/\/[^"]+)"/g)].map((m) => m[1]!).filter((u) => !/tokunbocentral\.com|google\.com\/maps|wa\.me/.test(u)))];
  const emails = [...new Set([...text.matchAll(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)].map((m) => m[0]))];
  const social = urls.filter((u) => /facebook|instagram|twitter|x\.com|tiktok|youtube|linkedin/i.test(u));
  return { website: urls.find((u) => !social.includes(u)) ?? "", emails, social };
}

export const normName = (s: string) => s.toLowerCase().replace(/&amp;/g, "&").normalize("NFKD").replace(/[̀-ͯ]/g, "")
  .replace(/\b(the|inc|llc|ltd|limited|co|company|church|ministries|ministry|mosque|masjid|international|intl)\b/g, "").replace(/[^a-z0-9]+/g, "");
export const normPhone = (s: string) => s.replace(/\D/g, "").slice(-9);
