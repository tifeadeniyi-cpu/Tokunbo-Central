import { sql } from "@/lib/db";
import { post, ruleFor, tokenSettings, currentTiers, tierFor, memberSummary, type Rule, type Tier } from "@/lib/admin/tokens";
import { notify } from "@/lib/notify";

// Tokunbo Rewards engine (WordPress snippets 198 + 201). Members earn tokens for taking part, under the rules the
// staff manage in the admin portal (token_rules, versioned). Every entry goes through token_post(): idempotent on
// (member, kind, ref), so earning hooks and the hourly sweep can both run without double-counting.

const DAY = () => new Date().toISOString().slice(0, 10); // UTC day, as on WordPress

/** Daily-pool kinds: the rules whose limit is "shares the daily cap". */
async function poolKinds(): Promise<string[]> {
  const r = (await sql`select distinct on (key) key, limit_kind from token_rules where effective_from <= now() order by key, version desc`) as { key: string; limit_kind: string }[];
  return r.filter((x) => x.limit_kind === "daily_pool").map((x) => x.key);
}

export type EarnOpts = { note: string; amount?: number; relatedType?: string; relatedId?: string; when?: string };

/**
 * Award tokens for a rule. Returns the tokens actually added (0 when the rule is off, the limit is reached or the
 * entry already exists). The ledger kind is the rule key.
 */
export async function earn(uid: string, key: string, ref: string, o: EarnOpts): Promise<number> {
  if (!uid) return 0;
  const rule = await ruleFor(key);
  if (!rule || !rule.enabled || rule.direction !== "earn") return 0;
  let amt = o.amount ?? rule.amount;
  if (amt <= 0) return 0;
  const [dup] = (await sql`select 1 from token_ledger where user_id = ${uid} and kind = ${key} and ref = ${ref}`) as unknown[];
  if (dup) return 0;
  if (rule.limit_kind === "daily_pool") {
    const kinds = await poolKinds();
    const day = (o.when ?? new Date().toISOString()).slice(0, 10);
    const [g] = (await sql`select coalesce(sum(amount), 0)::int got from token_ledger where user_id = ${uid} and amount > 0 and kind = any(${kinds})
      and created_at >= ${day}::date and created_at < ${day}::date + 1`) as { got: number }[];
    const cap = (await tokenSettings()).daily_pool_cap;
    amt = Math.min(amt, Math.max(0, cap - (g?.got ?? 0)));
    if (amt <= 0) return 0;
  } else if (rule.limit_kind === "once") {
    const [had] = (await sql`select 1 from token_ledger where user_id = ${uid} and kind = ${key} and amount > 0 limit 1`) as unknown[];
    if (had) return 0;
  } else if (rule.limit_kind === "per_day") {
    const [n] = (await sql`select count(*)::int n from token_ledger where user_id = ${uid} and kind = ${key} and amount > 0 and created_at >= current_date`) as { n: number }[];
    if ((n?.n ?? 0) >= (rule.limit_value ?? 1)) return 0;
  } else if (rule.limit_kind === "monthly") {
    const [n] = (await sql`select count(*)::int n from token_ledger where user_id = ${uid} and kind = ${key} and amount > 0 and created_at >= date_trunc('month', now())`) as { n: number }[];
    if ((n?.n ?? 0) >= (rule.limit_value ?? 1)) return -1;
  }
  const r = await post({ user: uid, amount: amt, kind: key, ref, note: o.note, actor: null, ruleKey: rule.key, ruleVersion: rule.version, relatedType: o.relatedType, relatedId: o.relatedId });
  return r.outcome === "posted" ? amt : 0;
}

/** Spend tokens under a spend rule (or an explicit amount for bundles). */
export async function spend(uid: string, key: string, ref: string, note: string, amount?: number, related?: { type: string; id: string }) {
  const rule = await ruleFor(key);
  if (!rule || !rule.enabled || rule.direction !== "spend") return { ok: false as const, why: "This isn't available right now." };
  const cost = amount ?? rule.amount;
  const r = await post({ user: uid, amount: -cost, kind: key, ref, note, actor: null, ruleKey: rule.key, ruleVersion: rule.version, relatedType: related?.type, relatedId: related?.id });
  if (r.outcome === "posted" || r.outcome === "duplicate") return { ok: true as const, entry: r.entry_id!, balance: r.balance ?? 0 };
  if (r.outcome === "insufficient") return { ok: false as const, why: `You need ${cost} tokens for this. You have ${r.balance ?? 0}.` };
  return { ok: false as const, why: "Something went wrong. Your tokens were not used." };
}

/** Compensating entry for an earning (post removed, listing taken down). Allowed to take a balance below zero. */
export async function takeBack(uid: string, kind: string, ref: string, note: string) {
  const [e] = (await sql`select id, amount from token_ledger where user_id = ${uid} and kind = ${kind} and ref = ${ref} and amount > 0`) as { id: number; amount: number }[];
  if (!e) return;
  await post({ user: uid, amount: -e.amount, kind: "clawback", ref: `rev:${kind}:${ref}`, note, actor: null, reverses: Number(e.id), allowNegative: true });
}

/** Refund a spend once, linked to the original debit. */
export async function refundSpend(entryId: number, note: string) {
  const [e] = (await sql`select id, user_id, amount from token_ledger where id = ${entryId} and amount < 0`) as { id: number; user_id: string; amount: number }[];
  if (!e) return null;
  const r = await post({ user: e.user_id, amount: -e.amount, kind: "refund", ref: `refund:${e.id}`, note, actor: null, reverses: Number(e.id) });
  return r.entry_id;
}

// ---------- forum, connections, profile, listings, invites ----------

/** Discussion/story (first post) or reply in someone else's topic. Safe to call more than once. */
export async function earnForPost(postId: string) {
  const [p] = (await sql`select p.id::text, p.user_id, p.is_first, p.created_at, t.user_id tuid, t.tags from forum_posts p join forum_topics t on t.id = p.topic_id
    where p.id = ${postId} and p.status = 'publish' and t.status = 'publish' and p.user_id is not null`) as { id: string; user_id: string; is_first: boolean; created_at: string; tuid: string; tags: string[] | null }[];
  if (!p) return 0;
  const when = new Date(p.created_at).toISOString();
  if (p.is_first) {
    const story = (p.tags ?? []).some((t) => t.toLowerCase() === "story");
    return earn(p.user_id, story ? "story" : "discussion", `post:${p.id}`, { note: story ? "Shared a story" : "Started a discussion", when, relatedType: "forum_post", relatedId: p.id });
  }
  if (p.user_id !== p.tuid) return earn(p.user_id, "reply", `post:${p.id}`, { note: "Replied to a discussion", when, relatedType: "forum_post", relatedId: p.id });
  return 0;
}

export async function earnForSolved(postId: string) {
  const [p] = (await sql`select p.id::text, p.user_id from forum_posts p join forum_topics t on t.id = p.topic_id
    where p.id = ${postId} and p.is_answer and p.status = 'publish' and p.user_id is not null and p.user_id <> t.user_id`) as { id: string; user_id: string }[];
  if (!p) return 0;
  const got = await earn(p.user_id, "solved", `solved:${p.id}`, { note: "Your answer was marked as solved", relatedType: "forum_post", relatedId: p.id });
  if (got > 0) await notify(p.user_id, "community", `You earned ${got} tokens: your answer was marked as solved`, { url: "/rewards/" });
  return got;
}

/** Called when a post is hidden: take back what it earned. */
export async function takeBackPost(postId: string) {
  const rows = (await sql`select user_id, kind, ref from token_ledger where ref in (${`post:${postId}`}, ${`solved:${postId}`}) and amount > 0`) as { user_id: string; kind: string; ref: string }[];
  for (const r of rows) await takeBack(r.user_id, r.kind, r.ref, "Post removed");
}

export async function earnForConnection(a: string, b: string) {
  const [x, y] = [a, b].sort();
  for (const u of [x!, y!]) await earn(u, "connection", `conn:${x}:${y}`, { note: "Made a connection", relatedType: "connection", relatedId: `${x}:${y}` });
}

export type ProfileCheck = { chk: [string, boolean][]; pct: number; slug: string };
export async function profileCheck(uid: string): Promise<ProfileCheck | null> {
  const [p] = (await sql`select u.image, coalesce(p.bio, '') bio, coalesce(p.occupation, '') occ, coalesce(s.location, '') loc, coalesce(p.social ->> 'website', '') web, coalesce(p.slug, '') slug,
      (select count(*)::int from forum_topics t where t.user_id = u.id and t.status = 'publish' and not t.private) ntop
    from "user" u left join member_profiles p on p.user_id = u.id left join member_settings s on s.user_id = u.id where u.id = ${uid}`) as { image: string | null; bio: string; occ: string; loc: string; web: string; slug: string; ntop: number }[];
  if (!p) return null;
  const chk: [string, boolean][] = [["Profile photo", Boolean(p.image)], ["Short bio", p.bio.replace(/<[^>]*>/g, "").trim() !== ""], ["Occupation", p.occ.trim() !== ""],
    ["Location", p.loc.trim() !== ""], ["Website or social link", p.web.trim() !== ""], ["First discussion", p.ntop > 0]];
  return { chk, pct: Math.round((chk.filter((c) => c[1]).length / chk.length) * 100), slug: p.slug };
}
export async function checkProfileReward(uid: string) {
  const c = await profileCheck(uid);
  if (!c || c.pct < 100) return 0;
  const got = await earn(uid, "profile", "profile", { note: "Completed your profile" });
  if (got > 0) await notify(uid, "account", `You earned ${got} tokens for completing your profile`, { url: "/rewards/" });
  return got;
}

/** Listings a member added that are live: once per listing. */
export async function sweepListings() {
  const rows = (await sql`select l.wp_id::text id, l.name title, u.id uid from public_listings l join "user" u on u."wpUserId" = l.owner_wp_user
    where l.published_at >= '2026-12-09' and coalesce(u.role, '') not in ('administrator') and not exists (select 1 from token_ledger t where t.kind = 'listing' and t.ref = 'listing:' || l.wp_id::text)
    limit 200`) as { id: string; title: string; uid: string }[];
  for (const r of rows) {
    const got = await earn(r.uid, "listing", `listing:${r.id}`, { note: `Added a listing: ${r.title.split(/\s+/).slice(0, 8).join(" ")}`, relatedType: "listing", relatedId: r.id });
    if (got > 0) await notify(r.uid, "business", `You earned ${got} tokens: ${r.title} is live`, { url: "/rewards/" });
  }
}

/** Invite reward once the invited member has confirmed their email. */
export async function qualifyReferral(referredId: string) {
  const [r] = (await sql`select r.id, r.referrer_id, coalesce(p.slug, 'a member') slug from token_referrals r left join member_profiles p on p.user_id = r.referred_id
    join "user" u on u.id = r.referred_id where r.referred_id = ${referredId} and r.qualification = 'pending' and u."emailVerified"`) as { id: number; referrer_id: string; slug: string }[];
  if (!r) return;
  const got = await earn(r.referrer_id, "invite", `invite:${referredId}`, { note: `Invited @${r.slug}`, relatedType: "referral", relatedId: String(r.id) });
  const [e] = (await sql`select id from token_ledger where user_id = ${r.referrer_id} and kind = 'invite' and ref = ${`invite:${referredId}`}`) as { id: number }[];
  await sql`update token_referrals set qualification = 'qualified', reward = ${e ? "rewarded" : "capped"}, reward_entry_id = ${e?.id ?? null}, version = version + 1 where id = ${r.id}`;
  if (got > 0) await notify(r.referrer_id, "connections", `You earned ${got} tokens: @${r.slug} joined with your invite`, { url: "/rewards/#refer" });
}

export async function recordReferral(referredId: string, code: string) {
  if (!/^[a-z0-9-]{1,60}$/.test(code)) return;
  const [ref] = (await sql`select user_id from member_profiles where slug = ${code}`) as { user_id: string }[];
  if (!ref || ref.user_id === referredId) return;
  const ins = (await sql`insert into token_referrals (referrer_id, referred_id, registered_at) values (${ref.user_id}, ${referredId}, now()) on conflict (referred_id) do nothing returning id`) as unknown[];
  if (!ins.length) return;
  const rule = await ruleFor("invite");
  await notify(ref.user_id, "connections", "Someone joined with your invite link", { body: `You'll get your ${rule?.amount ?? 100} tokens as soon as they confirm their account.`, url: "/rewards/#refer" });
}

export async function invited(uid: string) {
  const [r] = (await sql`select count(*)::int n, count(*) filter (where qualification = 'qualified')::int q from token_referrals where referrer_id = ${uid}`) as { n: number; q: number }[];
  return [r?.n ?? 0, r?.q ?? 0] as const;
}

// ---------- status, rank, leaderboard ----------

export type Status = { name: string; color: string; min: number; next: string; nextAt: number; life: number; index: number };
export function statusFrom(tiers: Tier[], life: number): Status {
  const t = tierFor(tiers, life);
  const index = Math.max(0, tiers.findIndex((x) => x.name === t.cur?.name));
  return { name: t.cur?.name ?? "Newcomer", color: t.cur?.color ?? "#2E4F2B", min: t.cur?.threshold ?? 0, next: t.next?.name ?? "", nextAt: t.next?.threshold ?? 0, life, index };
}
export async function wallet(uid: string) {
  const [s, tiers] = await Promise.all([memberSummary(uid), currentTiers()]);
  const [rk] = s.lifetime > 0 ? ((await sql`select 1 + count(*)::int rank from token_balances where lifetime > ${s.lifetime}`) as { rank: number }[]) : [{ rank: 0 }];
  return { bal: s.spendable, life: s.lifetime, rank: rk?.rank ?? 0, status: statusFrom(tiers, s.lifetime), tiers };
}
export async function leaders(n: number) {
  return (await sql`select b.user_id, b.lifetime life, coalesce(p.slug, '') slug, u.name, u.image from token_balances b join "user" u on u.id = b.user_id
    left join member_profiles p on p.user_id = b.user_id where b.lifetime > 0 order by b.lifetime desc, b.user_id limit ${n}`) as { user_id: string; life: number; slug: string; name: string; image: string | null }[];
}

export async function rules(): Promise<Record<string, Rule>> {
  const r = (await sql`select distinct on (key) * from token_rules where effective_from <= now() order by key, version desc`) as Rule[];
  return Object.fromEntries(r.map((x) => [x.key, x]));
}
export { DAY };
