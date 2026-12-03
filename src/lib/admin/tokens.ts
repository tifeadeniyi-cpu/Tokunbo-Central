import "server-only";
import { sql } from "@/lib/db";
import type { Staff } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";
import { checksFor, missingRequired } from "@/lib/admin/checks";

export const BASE = "/manage/tokens/";

export const RECOG_CATS: Record<string, string> = { member: "Community Member", business: "Business Owner", professional: "Professional / Expert", creative: "Creative / Artist", initiative: "Initiative / Nonprofit" };
export const RECOG_REASONS: Record<string, string> = { support: "Being a great support", info: "Sharing useful information", thinking: "Thinking of you", thoughts: "You're in my thoughts", seeyou: "I see you", thriving: "You're thriving", graduation: "Graduation", congrats: "Congratulations", hanginthere: "Hang in there", thankyou: "Thank you" };
export const SPOT_CATS: Record<string, string> = { "pioneer-or-first-in-their-field": "Pioneer or first in their field", "graduate-or-new-professional": "Graduate or new professional", "community-builder-or-volunteer": "Community builder or volunteer", "business-owner-or-founder": "Business owner or founder", "health-education-or-public-service": "Health, education or public service", "arts-culture-or-sports": "Arts, culture or sports", other: "Other" };
export const DEST: Record<string, string> = { wall: "Recognition wall", web: "Website feature", social: "Social media", newsletter: "Newsletter", none: "Not published (private)" };

export const REVIEW: Record<string, [string, string]> = { submitted: ["Needs review", "warn"], in_review: ["In review", "warn"], changes_requested: ["Changes requested", "muted"], approved: ["Approved", "ok"], rejected: ["Rejected", "bad"] };
export const PUBLICATION: Record<string, [string, string]> = { unpublished: ["Not published", "muted"], published: ["Published", "ok"], withdrawn: ["Unpublished", "bad"] };
export const STAGE: Record<string, [string, string]> = { submitted: ["Submitted", "warn"], under_review: ["Under review", "warn"], changes_requested: ["Changes requested", "muted"], accepted: ["Accepted", "ok"], in_production: ["In production", "ok"], scheduled: ["Scheduled", "ok"], published: ["Published", "ok"], declined: ["Declined", "bad"], cancelled: ["Cancelled", "muted"] };
export const CONSENT: Record<string, [string, string]> = { not_requested: ["Consent not requested", "muted"], requested: ["Consent requested", "warn"], granted: ["Consent granted", "ok"], declined: ["Consent declined", "bad"], withdrawn: ["Consent withdrawn", "bad"] };
export const FUNDING: Record<string, [string, string]> = { unpaid: ["Not funded", "warn"], paid: ["Funded", "ok"], refund_due: ["Refund due", "bad"], refunded: ["Refunded", "muted"] };
export const REDEEM: Record<string, [string, string]> = { requested: ["Requested", "warn"], under_review: ["Under review", "warn"], awaiting_member: ["Awaiting member", "muted"], approved: ["Approved", "ok"], in_progress: ["In progress", "ok"], fulfilled: ["Fulfilled", "ok"], declined: ["Declined", "bad"], cancelled: ["Cancelled", "muted"] };
export const REFUND: Record<string, [string, string]> = { none: ["No refund", "muted"], requested: ["Refund requested", "warn"], refunded: ["Refunded", "ok"], failed: ["Refund failed", "bad"] };
export const QUAL: Record<string, [string, string]> = { pending: ["Pending qualification", "warn"], qualified: ["Qualified", "ok"], under_review: ["Under review", "warn"], rejected: ["Rejected", "bad"] };
export const REWARD: Record<string, [string, string]> = { none: ["Not rewarded", "muted"], rewarded: ["Rewarded", "ok"], reversed: ["Reversed", "bad"], capped: ["Qualified, monthly cap reached", "muted"] };
export const OPEN_REDEEM = ["requested", "under_review", "awaiting_member", "approved", "in_progress"];
export const OPEN_STAGE = ["submitted", "under_review", "changes_requested", "accepted", "in_production", "scheduled"];

export const KIND_LABEL: Record<string, string> = { visit: "Daily visit", discussion: "Discussion", story: "Story", reply: "Reply", solved: "Solved question", connection: "Connection", recognised: "Recognition received", profile: "Profile completed",
  listing: "Listing added", invite: "Referral", grant: "Award (iCount on WordPress)", icount: "iCount", recognise: "Recognition sent", spotlight: "Spotlight nomination", share: "Guaranteed share", feature: "Recognition feature",
  refund: "Refund", clawback: "Clawback", reversal: "Reversal", adjustment: "Staff adjustment" };
export const kindLabel = (k: string) => KIND_LABEL[k] ?? k.replace(/_/g, " ");

export type Rule = { id: number; key: string; version: number; direction: "earn" | "spend"; label: string; amount: number; limit_kind: string; limit_value: number | null; eligibility: string; exceptions: string; reversal: string; enabled: boolean; effective_from: string; reason: string; source: string; created_at: string; author: string | null };
export const LIMIT: Record<string, string> = { none: "No limit", daily_pool: "Shares the daily cap", per_day: "Once per day", once: "Once per member", once_per_item: "Once per item", monthly: "Monthly limit" };

/** The rule version in force now for each key (latest version whose effective date has passed). */
export async function currentRules(): Promise<Rule[]> {
  return (await sql`select distinct on (r.key) r.*, u.name author from token_rules r left join "user" u on u.id = r.created_by
    where r.effective_from <= now() order by r.key, r.version desc`) as Rule[];
}
export async function ruleFor(key: string): Promise<Rule | null> {
  const [r] = (await sql`select r.*, null author from token_rules r where r.key = ${key} and r.effective_from <= now() order by r.version desc limit 1`) as Rule[];
  return r ?? null;
}
export async function tokenSettings(): Promise<{ daily_pool_cap: number; adjustments_count_lifetime: boolean; source: string }> {
  const [s] = (await sql`select value from admin_settings where key = 'token_settings'`) as { value: { daily_pool_cap: number; adjustments_count_lifetime: boolean; source: string } }[];
  return s?.value ?? { daily_pool_cap: 50, adjustments_count_lifetime: false, source: "" };
}

export type Tier = { version: number; position: number; name: string; threshold: number; color: string; description: string; benefits: string };
export async function currentTiers(): Promise<Tier[]> {
  return (await sql`select * from token_tiers where version = (select max(version) from token_tiers) order by threshold`) as Tier[];
}
export function tierFor(tiers: Tier[], lifetime: number) {
  let cur = tiers[0] ?? null; let next: Tier | null = null;
  for (let i = 0; i < tiers.length; i++) if (lifetime >= tiers[i]!.threshold) { cur = tiers[i]!; next = tiers[i + 1] ?? null; }
  return { cur, next, toNext: next ? next.threshold - lifetime : 0, pct: next && cur ? Math.min(100, Math.round(((lifetime - cur.threshold) / Math.max(1, next.threshold - cur.threshold)) * 100)) : 100 };
}
/** Overlaps, gaps and order problems in a proposed tier set. Empty = valid. */
export function tierProblems(t: { name: string; threshold: number }[]): string[] {
  const out: string[] = [];
  if (!t.length) return ["Add at least one level."];
  if (t[0]!.threshold !== 0) out.push("The first level must start at 0 lifetime tokens, or new members have no level.");
  for (let i = 1; i < t.length; i++) if (t[i]!.threshold <= t[i - 1]!.threshold) out.push(`"${t[i]!.name}" must start above "${t[i - 1]!.name}" (${t[i - 1]!.threshold}).`);
  if (new Set(t.map((x) => x.name.trim().toLowerCase())).size !== t.length) out.push("Each level needs a different name.");
  if (t.some((x) => !x.name.trim())) out.push("Every level needs a name.");
  return out;
}

export type Summary = { spendable: number; lifetime: number; entries: number; last_at: string | null };
export async function memberSummary(uid: string): Promise<Summary> {
  const [b] = (await sql`select spendable, lifetime, entries, last_at from token_balances where user_id = ${uid}`) as Summary[];
  return b ?? { spendable: 0, lifetime: 0, entries: 0, last_at: null };
}

export type PostResult = { entry_id: number | null; outcome: "posted" | "duplicate" | "insufficient" | "bad_reversal" | "already_reversed" | "zero"; balance: number | null };
/** Posts through token_post(): locked, idempotent on (member, kind, ref), balance-checked. Never edits an entry. */
export async function post(p: { user: string; amount: number; kind: string; ref: string; note: string; actor: string | null; ruleKey?: string; ruleVersion?: number | null; reverses?: number | null; relatedType?: string; relatedId?: string; allowNegative?: boolean }): Promise<PostResult> {
  const [r] = (await sql`select * from token_post(${p.user}, ${p.amount}, ${p.kind}, ${p.ref}, ${p.note}, ${p.actor}, ${p.ruleKey ?? ""}, ${p.ruleVersion ?? null}, ${p.reverses ?? null},
    ${p.relatedType ?? ""}, ${p.relatedId ?? ""}, ${p.allowNegative ?? false})`) as { entry_id: string | number | null; outcome: PostResult["outcome"]; balance: number | null }[];
  return { entry_id: r?.entry_id == null ? null : Number(r.entry_id), outcome: r!.outcome, balance: r?.balance ?? null };
}
export const POST_WHY: Record<string, string> = { insufficient: "Not enough spendable tokens.", bad_reversal: "That entry can't be reversed this way (different member, same direction, or more than the original).", already_reversed: "That entry already has a compensating entry.", zero: "Enter a non-zero number of tokens." };

type Decision = { ok: true; before: unknown; after: unknown } | { ok: false; why: string };

/** Recognition review, shared with the Approval Inbox. Approval never publishes; publishing is a separate step. */
export async function applyRecognitionDecision(staff: Staff, id: string, decision: string, reason: string): Promise<Decision> {
  const [r] = (await sql`select review, publication, version from recognitions where id = ${id}`) as { review: string; publication: string; version: number }[];
  if (!r) return { ok: false, why: "That recognition no longer exists." };
  const to = { approve: "approved", changes: "changes_requested", reject: "rejected", reopen: "in_review" }[decision];
  if (!to) return { ok: false, why: "Unknown decision." };
  if (decision === "approve") {
    const missing = missingRequired(await checksFor("recognition", id));
    if (missing.length) return { ok: false, why: `Complete the required checks first: ${missing.map((c) => c.label).join("; ")}.` };
  }
  if (decision === "reopen" ? !["approved", "rejected"].includes(r.review) : ["approved", "rejected"].includes(r.review)) return { ok: false, why: decision === "reopen" ? "This recognition is still open." : "This recognition was already decided. Reopen it first." };
  const pub = decision === "reject" && r.publication === "published" ? "withdrawn" : r.publication;
  const [won] = (await sql`update recognitions set review = ${to}, publication = ${pub}, decision_reason = ${reason}, reviewer_id = coalesce(reviewer_id, ${staff.id}), version = version + 1, updated_at = now()
    where id = ${id} and version = ${r.version} returning id`) as { id: number }[];
  if (!won) return { ok: false, why: "Someone else changed this recognition. Reload and try again." };
  return { ok: true, before: { review: r.review, publication: r.publication }, after: { review: to, publication: pub } };
}

/** Nomination review (editorial stage), shared with the Approval Inbox. Accepting needs funding; publishing needs consent. */
export async function applyNominationDecision(staff: Staff, id: string, decision: string, reason: string): Promise<Decision> {
  const [n] = (await sql`select stage, version from spotlight_nominations where id = ${id}`) as { stage: string; version: number }[];
  if (!n) return { ok: false, why: "That nomination no longer exists." };
  const to = { approve: "accepted", changes: "changes_requested", reject: "declined", reopen: "under_review" }[decision];
  if (!to) return { ok: false, why: "Unknown decision." };
  if (decision === "approve") {
    const missing = missingRequired(await checksFor("nomination", id));
    if (missing.length) return { ok: false, why: `Complete the required checks first: ${missing.map((c) => c.label).join("; ")}.` };
    if (!["submitted", "under_review", "changes_requested"].includes(n.stage)) return { ok: false, why: "Only a nomination in review can be accepted." };
  }
  if (decision === "reopen" && !["declined", "cancelled"].includes(n.stage)) return { ok: false, why: "This nomination is still open." };
  if ((decision === "reject" || decision === "changes") && !OPEN_STAGE.includes(n.stage)) return { ok: false, why: "This nomination is already closed." };
  const [won] = (await sql`update spotlight_nominations set stage = ${to}, decision_reason = ${reason}, editor_id = coalesce(editor_id, ${staff.id}),
      funding_state = case when ${to} = 'declined' and funding_state = 'paid' and funding <> 'waived' then 'refund_due' else funding_state end,
      version = version + 1, updated_at = now() where id = ${id} and version = ${n.version} returning id, funding_state`) as { id: number; funding_state: string }[];
  if (!won) return { ok: false, why: "Someone else changed this nomination. Reload and try again." };
  return { ok: true, before: { stage: n.stage }, after: { stage: to, funding_state: won.funding_state } };
}

/** Refund a token-funded benefit once, as a linked credit. Returns the entry or why it couldn't. */
export async function refundRedemption(staff: Staff, redemptionId: number, reason: string): Promise<{ ok: true; entry: number; dup: boolean } | { ok: false; why: string }> {
  const [r] = (await sql`select id, user_id, tokens, debit_entry_id, refund_state, benefit from token_redemptions where id = ${redemptionId}`) as { id: number; user_id: string; tokens: number; debit_entry_id: number | null; refund_state: string; benefit: string }[];
  if (!r) return { ok: false, why: "That redemption no longer exists." };
  if (!r.debit_entry_id) return { ok: false, why: "No token debit is linked to this request, so there is nothing to refund." };
  if (r.refund_state === "refunded") return { ok: false, why: "This request was already refunded." };
  const res = await post({ user: r.user_id, amount: r.tokens, kind: "refund", ref: `redemption:${r.id}`, note: `Refund: ${reason}`.slice(0, 300), actor: staff.id, relatedType: "redemption", relatedId: String(r.id) });
  if (!res.entry_id) {
    await sql`update token_redemptions set refund_state = 'failed', version = version + 1, updated_at = now() where id = ${r.id}`;
    return { ok: false, why: POST_WHY[res.outcome] ?? "The refund couldn't be posted." };
  }
  await sql`update token_redemptions set refund_state = 'refunded', refund_entry_id = ${res.entry_id}, version = version + 1, updated_at = now() where id = ${r.id}`;
  await audit(staff, { action: "tokens.refund", type: "redemption", id: r.id, reason, after: { entry: res.entry_id, tokens: r.tokens, duplicate: res.outcome === "duplicate" } });
  return { ok: true, entry: res.entry_id, dup: res.outcome === "duplicate" };
}

/**
 * Reconciliation: recomputes what must always hold. Stored as a run so the page can say when it last ran and what
 * it found. It reads only ledger and admin tables (never iCount responses).
 */
export async function reconcile(staff: Staff) {
  const [c] = (await sql`select
      (select count(*)::int from token_balances where spendable < 0) negative,
      (select count(*)::int from token_ledger l join token_ledger o on o.id = l.reverses_id where o.user_id <> l.user_id or sign(o.amount) = sign(l.amount) or abs(l.amount) > abs(o.amount)) bad_links,
      (select count(*)::int from token_redemptions r left join token_ledger l on l.id = r.debit_entry_id where r.debit_entry_id is not null and (l.id is null or l.user_id <> r.user_id or l.amount <> -r.tokens)) debit_mismatch,
      (select count(*)::int from token_redemptions where refund_state = 'refunded' and refund_entry_id is null) refund_unlinked,
      (select count(*)::int from token_redemptions where refund_state = 'failed') refund_failed,
      (select count(*)::int from (select user_id, kind, note, date_trunc('minute', created_at) m from token_ledger where amount > 0 and kind not in ('visit') group by 1, 2, 3, 4 having count(*) > 1) d) near_duplicates,
      (select count(*)::int from token_referrals where reward = 'rewarded' and reward_entry_id is null) referral_unlinked,
      (select count(*)::int from (select data->>'user_id' uid, (data->>'meta_value')::int bal from staging.wp_raw where kind = 'tbl:usermeta' and data->>'meta_key' = 'tctk_bal' and data->>'meta_value' ~ '^-?\\d+$') w
         left join token_balances b on b.user_id = 'wp_' || w.uid where coalesce(b.spendable, 0) <> w.bal) wp_balance_diff,
      (select count(*)::int from token_ledger) entries`) as Record<string, number>[];
  const problems = ["negative", "bad_links", "debit_mismatch", "refund_unlinked", "refund_failed", "near_duplicates", "referral_unlinked"].filter((k) => c![k]! > 0);
  const ok = problems.length === 0;
  const [run] = (await sql`insert into token_reconciliation_runs (ran_by, ok, summary) values (${staff.id}, ${ok}, ${JSON.stringify(c)}) returning id`) as { id: number }[];
  await audit(staff, { action: "tokens.reconcile", type: "token_reconciliation", id: run!.id, after: { ok, ...c } });
  return { ok, summary: c! };
}
