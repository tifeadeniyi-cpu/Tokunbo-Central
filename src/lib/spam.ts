import "server-only";
import { createHash } from "node:crypto";
import { sql } from "@/lib/db";
import { STAFF_ROLES } from "@/lib/staff";

// Community spam shield (WordPress snippet 277 "TC: Community spam shield"). Every new discussion, reply and story
// comment is scored before it is saved:
//  - scam content (spells, Illuminati, fake cures, hackers / crypto recovery, drugs, fake documents, WhatsApp numbers…)
//    is refused and counts as a strike; 2 strikes, or 1 obvious scam from an account under 7 days old, suspends the
//    account (an "account" restriction in the admin portal, where staff can lift it);
//  - the same message twice in 24 hours is refused;
//  - in their first week, members can start 3 discussions and post 8 replies a day;
//  - a new member's first posts with outside links or contact details wait for approval (status 'pending').
// Staff are never filtered. Everything the shield does is written to spam_log (Community → Spam shield in the portal).

const STRONG: [string, RegExp][] = [
  ["spell / witchcraft", /\b(spell ?casters?|love spells?|money spells?|voodoo|juju|black magic|traditional (doctor|healer)|native doctor|bring back (your |my )?(lost )?lover|death curse|end (their|his|her) bloodline|powerful spells?)\b/u],
  ["illuminati", /\b(illuminati|join (the )?(occult|brotherhood)|wealth and power)\b/u],
  ["fake cure", /\b((hsv|herpes|hiv|aids|diabetes|cancer)[ -]?(1|2)?\s*(cure|cured|negative|remedy)|herbal (remedy|medicine|cure|cleanser|doctor)|herbalist|(cured|cure) (me|my|her|him) (of|from))\b/u],
  ["testimonial scam", /\b(dr\.? ?[a-z]+ (helped|cured|made|saved)|recommending dr\.? ?[a-z]+|thank(s| you) (to )?(dr\.?|doctor|spy|hacker|meduza)|lottery (winner|spell)|mega ?millions?|jackpot)\b/u],
  ["hacker / recovery", /\b(hackers?\b|hacking (my|his|her)|spy ?tech|grey ?hat|ethical hacking|recover(y|ed)? (of )?(my |lost |stolen )?(crypto|bitcoin|btc|funds|money)|crypto(currency)? (recovery|scam investigation)|lost (bitcoin|crypto))\b/u],
  ["drugs", /\b(without (a )?prescription|ohne rezept|utan recept|sans ordonnance|nembutal|pentobarbital|oxynorm|oxycodone|oxycontin|subutex|rivotril|alprazolam|xanax|zopiclone?|elvanse|tramadol|fentanyl|adderall|adb-?butinaca|[56]cl-?adba?|mdphp|a-?pvp|synthetic cannabinoids?|cannabis (for sale|online)|buy weed)\b/u],
  ["fake documents", /\b(buy|kaufen|köp|order|get) (real |registered |fake |original )?(passports?|driv(er|ing)'?s? licen[cs]es?|führerschein|personalausweis|id cards?|visas?|residence permits?|ielts|toefl|celpip|nebosh|pte|ssn|green cards?|diplomas?|certificates?)\b|\b(counterfeit|fake) (money|notes|dollars|euros|passports?)\b|\bundetectable counterfeit\b/u],
  ["chemicals / gold scam", /\b(caluanie|red mercury|silver mercury|gold bars? for sale|gold nuggets? for sale)\b/u],
];
const DOCS = /(passports?|reisepass|führerschein|personalausweis|driv(?:er|ing)'?s? licen[cs]es?|id cards?|visas?|residence permits?|ielts|toefl|celpip|nebosh|ssn|green cards?|führungszeugnis|diplomas?)/gu;
const SELLING = /(buy|kaufen|köp|sell|selling|for sale|order|registriert|registered|datenbank|database|original|fake|real |genuine|undetectable)/u;

const plain = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

export function spamScore(title: string, bodyHtml: string): { score: number; why: string[]; links: number; contact: boolean } {
  const t = plain(`${title} ${bodyHtml}`);
  const l = t.toLowerCase();
  let score = 0;
  const why: string[] = [];
  for (const [k, re] of STRONG) if (re.test(l)) { score += 3; why.push(k); }
  if (!why.includes("fake documents")) {
    const docs = new Set([...l.matchAll(DOCS)].map((m) => m[1]));
    if (docs.size >= 3 && SELLING.test(l)) { score += 3; why.push("document sales"); }
  }
  const phone = /(\+|00)\s?\d[\d\s().-]{7,}\d/u.test(t) || /\b\d{3}[\s.-]?\d{3}[\s.-]?\d{4,}\b/u.test(t);
  const chat = /\b(whats ?app|watsap|wa\.me|wasap|telegram|t\.me\/|viber|signal app|wechat)\b/iu.test(t);
  if (phone && chat) { score += 3; why.push("phone + WhatsApp/Telegram"); }
  else if (chat) { score += 2; why.push("WhatsApp/Telegram contact"); }
  else if (phone) { score += 1; why.push("phone number"); }
  const email = /\b[a-z0-9._%+-]{3,}\s*(@|\(at\)|\bat\b)\s*(gmail|yahoo|hotmail|outlook|proton(mail)?)\s*(\.|\bdot\b)\s*com\b/iu.test(t);
  if (email) { score += 2; why.push("email address for contact"); }
  const hosts = [...`${bodyHtml} ${t}`.matchAll(/https?:\/\/([^/\s"'<>]+)/giu)].map((m) => m[1]!.toLowerCase());
  const links = new Set(hosts.filter((h) => !h.includes("tokunbocentral.com"))).size;
  if (links >= 4) { score += 3; why.push(`${links} outside links`); } else if (links >= 2) { score += 1; why.push(`${links} outside links`); }
  const letters = t.replace(/[^A-Za-z]/g, "");
  if (letters.length > 60 && letters.replace(/[^A-Z]/g, "").length / letters.length > 0.6) { score += 1; why.push("shouting (all caps)"); }
  return { score, why, links, contact: phone || chat || email };
}

async function log(uid: string | null, kind: string, action: string, score: number, why: string[], text: string) {
  await sql`insert into spam_log (user_id, kind, action, score, why, excerpt) values (${uid}, ${kind}, ${action}, ${score}, ${why}, ${plain(text).slice(0, 300)})`.catch(() => null);
}

/** Suspends an account for spam: an "account" restriction (blocks sign-in) and every open session signed out. */
export async function suspendForSpam(uid: string, why: string[]) {
  const open = (await sql`select 1 from admin_member_restrictions where user_id = ${uid} and scope = 'account' and lifted_at is null limit 1`) as unknown[];
  if (!open.length) await sql`insert into admin_member_restrictions (user_id, scope, reason, created_by) values (${uid}, 'account', ${`Spam shield: ${why.join(", ") || "spam"}`}, null)`;
  await sql`delete from session where "userId" = ${uid}`;
}

export type ShieldResult = { ok: true; hold: boolean } | { ok: false; message: string };
const BLOCKED = "Your post looks like spam or a scam, so it wasn't published. If this is a mistake, email info@tokunbocentral.com.";

/** Checks a post before it is saved. kind: 'topic' (new discussion) or 'reply' (reply or story comment). */
export async function shieldCheck(uid: string, kind: "topic" | "reply", title: string, bodyHtml: string): Promise<ShieldResult> {
  const [u] = (await sql`select u.role, u."createdAt" created, coalesce(t.trusted, false) trusted,
      (select count(*)::int from forum_posts p where p.user_id = u.id and p.status = 'publish') live
    from "user" u left join spam_trusted t on t.user_id = u.id where u.id = ${uid}`.catch(() => [])) as { role: string | null; created: string; trusted: boolean; live: number }[];
  if (!u) return { ok: true, hold: false };
  if (STAFF_ROLES.has(u.role ?? "")) return { ok: true, hold: false };
  // A community or whole-account restriction set in the admin portal stops posting.
  const [r] = (await sql`select 1 from admin_member_restrictions where user_id = ${uid} and scope in ('community', 'account')
    and lifted_at is null and starts_at <= now() and (ends_at is null or ends_at > now()) limit 1`.catch(() => [])) as unknown[];
  if (r) return { ok: false, message: "Your account can't post in the community right now. If you think this is a mistake, email info@tokunbocentral.com." };
  const ageDays = (Date.now() - new Date(u.created).getTime()) / 86400_000;
  const text = `${title} ${bodyHtml}`;

  const s = spamScore(title, bodyHtml);
  if (s.score >= 3 && !u.trusted) {
    const [st] = (await sql`select count(*)::int n from spam_log where user_id = ${uid} and action = 'blocked' and at > now() - interval '30 days'`) as { n: number }[];
    const strikes = (st?.n ?? 0) + 1;
    await log(uid, kind, "blocked", s.score, s.why, text);
    if (strikes >= 2 || (ageDays < 7 && s.score >= 6)) {
      await suspendForSpam(uid, s.why);
      await log(uid, kind, "suspended", s.score, s.why, text);
    }
    return { ok: false, message: BLOCKED };
  }

  const hash = createHash("sha256").update(plain(bodyHtml).toLowerCase()).digest("hex");
  const [dup] = (await sql`select 1 from spam_log where user_id = ${uid} and action = 'posted' and body_hash = ${hash} and at > now() - interval '24 hours' limit 1`) as unknown[];
  if (dup && plain(bodyHtml).length > 20) {
    await log(uid, kind, "duplicate", s.score, ["same message twice"], text);
    return { ok: false, message: "You've already posted this message. Please don't post the same thing twice." };
  }

  if (ageDays < 7 && !u.trusted) {
    const [c] = (await sql`select
        (select count(*)::int from forum_topics where user_id = ${uid} and created_at > now() - interval '24 hours') topics,
        (select count(*)::int from forum_posts where user_id = ${uid} and not is_first and created_at > now() - interval '24 hours') replies`) as { topics: number; replies: number }[];
    if (kind === "topic" && (c?.topics ?? 0) >= 3) { await log(uid, kind, "limited", s.score, ["new member: 3 discussions a day"], text); return { ok: false, message: "New members can start 3 discussions a day. Please try again tomorrow." }; }
    if (kind === "reply" && (c?.replies ?? 0) >= 8) { await log(uid, kind, "limited", s.score, ["new member: 8 replies a day"], text); return { ok: false, message: "New members can post 8 replies a day. Please try again tomorrow." }; }
  }

  const hold = !u.trusted && u.live < 2 && (s.links > 0 || s.contact);
  await sql`insert into spam_log (user_id, kind, action, score, why, excerpt, body_hash) values (${uid}, ${kind}, ${hold ? "held" : "posted"}, ${s.score}, ${s.why}, ${plain(text).slice(0, 300)}, ${hash})`.catch(() => null);
  return { ok: true, hold };
}

export const HELD_MESSAGE = "Thanks! Because your post has a link or contact details, it will appear once our team has checked it.";

/** Spam is hidden (status 'hidden'), not erased, so staff can restore a mistake from Community in the portal. */
async function hide(topic: string, post: string, first: boolean) {
  if (first) { await sql`update forum_topics set status = 'hidden' where id = ${topic}`; await sql`update forum_posts set status = 'hidden' where topic_id = ${topic}`; }
  else await sql`update forum_posts set status = 'hidden' where id = ${post}`;
}

/** Daily sweep (WordPress tcss_sweep): re-checks the last 3 days of posts and anything held, removes spam,
 *  suspends the posters, hides anything else by suspended accounts, and deletes shield-suspended accounts
 *  after 14 days if nothing of theirs remains. Returns what it did. */
export async function spamSweep() {
  const rows = (await sql`select p.id::text, p.topic_id::text topic, p.is_first, p.user_id, p.body, t.title, u.role, coalesce(tr.trusted, false) trusted
    from forum_posts p join forum_topics t on t.id = p.topic_id left join "user" u on u.id = p.user_id left join spam_trusted tr on tr.user_id = p.user_id
    where p.status <> 'hidden' and (p.created_at > now() - interval '3 days' or p.status = 'pending')`) as { id: string; topic: string; is_first: boolean; user_id: string | null; body: string; title: string; role: string | null; trusted: boolean }[];
  const removed: string[] = [], suspended = new Set<string>();
  for (const r of rows) {
    if (STAFF_ROLES.has(r.role ?? "") || r.trusted) continue;
    const s = spamScore(r.is_first ? r.title : "", r.body);
    if (s.score < 3) continue;
    await hide(r.topic, r.id, r.is_first);
    removed.push(`${r.is_first ? "Discussion" : "Reply"}: ${plain(r.is_first ? r.title : r.body).slice(0, 90)} (${s.why.join(", ")})`);
    await log(r.user_id, r.is_first ? "topic" : "reply", "swept", s.score, s.why, `${r.title} ${r.body}`);
    if (r.user_id && !suspended.has(r.user_id)) { await suspendForSpam(r.user_id, s.why); suspended.add(r.user_id); }
  }
  // Anything else still up from accounts the shield suspended.
  const leftovers = (await sql`select p.id::text, p.topic_id::text topic, p.is_first from forum_posts p
    join admin_member_restrictions r on r.user_id = p.user_id and r.scope = 'account' and r.lifted_at is null and r.reason like 'Spam shield:%'
    where p.status <> 'hidden'`) as { id: string; topic: string; is_first: boolean }[];
  for (const p of leftovers) await hide(p.topic, p.id, p.is_first);
  // Shield-suspended accounts with nothing left, after 14 days (time for staff to lift a mistake).
  const old = (await sql`select distinct r.user_id from admin_member_restrictions r where r.scope = 'account' and r.lifted_at is null
    and r.reason like 'Spam shield:%' and r.starts_at < now() - interval '14 days'
    and not exists (select 1 from forum_posts p where p.user_id = r.user_id and p.status <> 'hidden')`) as { user_id: string }[];
  let deleted = 0;
  for (const o of old) { try { await sql`delete from "user" where id = ${o.user_id}`; deleted++; } catch { /* has other records: leave suspended */ } }
  const held = (await sql`select count(*)::int n from forum_posts where status = 'pending'`) as { n: number }[];
  await sql`insert into admin_settings (key, value) values ('spam_last_sweep', ${JSON.stringify({ at: new Date().toISOString(), removed: removed.length, suspended: suspended.size, deleted, leftovers: leftovers.length })}::jsonb)
    on conflict (key) do update set value = excluded.value`.catch(() => null);
  return { removed, suspended: suspended.size, leftovers: leftovers.length, deleted, held: held[0]?.n ?? 0 };
}

// Disposable email domains refused at sign-up (WordPress registration_errors filter in snippet 277).
const DISPOSABLE = new Set(["mailinator.com", "guerrillamail.com", "10minutemail.com", "tempmail.com", "temp-mail.org", "yopmail.com", "trashmail.com",
  "sharklasers.com", "getnada.com", "dispostable.com", "maildrop.cc", "throwawaymail.com", "fakeinbox.com", "mintemail.com", "mohmal.com", "emailondeck.com",
  "tempail.com", "mailnesia.com", "spamgourmet.com", "moakt.com", "tmpmail.org", "tmail.ws", "burnermail.io", "mailcatch.com", "inboxbear.com"]);
export const disposableEmail = (email: string) => DISPOSABLE.has(email.split("@")[1]?.toLowerCase() ?? "");
