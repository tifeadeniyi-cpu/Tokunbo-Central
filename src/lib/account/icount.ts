import { createHash, createHmac, randomBytes } from "node:crypto";
import { sql } from "@/lib/db";
import { esc } from "@/lib/write/core";
import { earn } from "@/lib/rewards/engine";
import { notify } from "@/lib/notify";
import { sendAccountMail, siteOrigin } from "@/lib/mail";

// iCount for members (WordPress snippets 164 + 203). Only THAT a member took part is stored, never which entry.
const SEAL = "/wp-content/uploads/2026/10/icount-seal.webp";
const hash = (t: string) => createHash("sha256").update(t).digest("hex");

export async function markDone(uid: string) {
  await sql`insert into member_icount (user_id, done_at) values (${uid}, now()) on conflict (user_id) do update set done_at = coalesce(member_icount.done_at, now()), updated_at = now()`;
}

/** A real count (signed in, or claimed after counting as a guest): 500 tokens once, plus the badge. */
export async function reward(uid: string) {
  // Members rewarded on WordPress (verified there) already have their 500 tokens in the imported ledger.
  const [had] = (await sql`select 1 from member_icount where user_id = ${uid} and verified_at is not null`) as unknown[];
  if (had) return 0;
  await sql`insert into member_icount (user_id, done_at, verified_at) values (${uid}, now(), now())
    on conflict (user_id) do update set done_at = coalesce(member_icount.done_at, now()), verified_at = coalesce(member_icount.verified_at, now()), updated_at = now()`;
  const got = await earn(uid, "icount", "icount", { note: "Counted in iCount" }).catch(() => 0);
  if (got > 0) await notify(uid, "community", `You earned ${got} tokens and the iCount badge for standing up to be counted.`, { url: "/rewards/", ckey: "icount_reward" });
  return got;
}

/** A guest's count: a one-time claim kept in a cookie for 30 days. */
export async function newClaim() {
  const t = randomBytes(24).toString("hex");
  await sql`insert into icount_claims (token_hash) values (${hash(t)})`;
  return t;
}
export async function claim(uid: string, token: string) {
  if (!/^[a-f0-9]{48}$/.test(token)) return 0;
  const r = (await sql`delete from icount_claims where token_hash = ${hash(token)} and created_at > now() - interval '30 days' returning 1`) as unknown[];
  return r.length ? reward(uid) : 0;
}

export async function hasBadge(uid: string) {
  const [r] = (await sql`select 1 from member_icount where user_id = ${uid} and verified_at is not null`) as unknown[];
  return Boolean(r);
}
export function badge(where: "profile" | "card" = "profile") {
  const tip = "Stood up and was counted in iCount, the global count of Africans abroad";
  return `<a class="tcir-b tcir-${where}" href="/i-count/" title="${tip}" aria-label="${tip}"><img src="${SEAL}" alt="" width="18" height="18" loading="lazy"><span>iCount</span>${where === "profile" ? "<em>Counted</em>" : ""}</a>`;
}

const daysSince = (d: string | Date) => Math.floor((Date.now() - new Date(d).getTime()) / 86400000);

/** The reminder banner, or "" when it shouldn't show. */
export async function bannerHtml(uid: string, path: string) {
  if (/^\/i-count\/?$/.test(path)) return "";
  const [u] = (await sql`select u.name, u."createdAt" created, i.done_at from "user" u left join member_icount i on i.user_id = u.id where u.id = ${uid}`) as { name: string; created: string; done_at: string | null }[];
  if (!u || u.done_at) return "";
  const days = daysSince(u.created), left = Math.max(0, 30 - days), isNew = days < 30;
  const name = u.name.split(/\s+/)[0] || u.name;
  const x = '<button type="button" data-a="later" class="x" aria-label="Remind me later" title="Remind me later">×</button>';
  return `<div id="tcicb" class="${isNew ? "big" : "slim"}" role="region" aria-label="iCount reminder"><div class="in">` + (isNew
    ? `<span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="#c9a14a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="7" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/><path d="M17 3.5l1.5 1.5L21 2.5"/></svg></span>`
      + `<div class="tx"><b>${esc(name)}, stand up and be counted</b><span>Add yourself to iCount, the global count of Africans abroad. It takes a minute and your answers stay anonymous. Earn 500 tokens and an iCount badge on your profile.</span></div>`
      + (left > 0 ? `<div class="days" aria-label="${left} days left in your welcome month"><strong>${left}</strong><small>${left === 1 ? "day left" : "days left"}</small></div>` : "")
      + `<div class="acts"><a class="go" href="/i-count/">Count me in</a><button type="button" data-a="done">I’ve already been counted</button>${x}</div>`
    : `<div class="tx">You haven’t been counted in <b style="display:inline;font:inherit;font-weight:700">iCount</b> yet. Add yourself anonymously in a minute.</div><div class="acts"><a class="go" href="/i-count/">Count me in</a><button type="button" data-a="done">Already counted</button>${x}</div>`)
    + "</div></div>";
}

export const stopKey = (uid: string) => createHmac("sha256", process.env.BETTER_AUTH_SECRET ?? "").update(`icb${uid}`).digest("hex").slice(0, 20);
const stopUrl = (uid: string) => `${siteOrigin()}/api/icount/stop/?u=${encodeURIComponent(uid)}&k=${stopKey(uid)}`;

/** Reminder emails on days 2, 7, 14 and 25 after joining (first 30 days only), at most 100 a run. */
export async function sendDue() {
  const stages = [2, 7, 14, 25];
  const rows = (await sql`select u.id, u.name, u.email, u."createdAt" created, coalesce(i.reminder_stage, 0) stage from "user" u left join member_icount i on i.user_id = u.id
    where u."createdAt" >= now() - interval '30 days' and u."emailVerified" and coalesce(u.role, 'subscriber') not in ('administrator', 'editor', 'author', 'contributor') and i.done_at is null and not coalesce(i.muted, false)
    order by u."createdAt" limit 500`) as { id: string; name: string; email: string; created: string; stage: number }[];
  let sent = 0;
  for (const u of rows) {
    const d = daysSince(u.created); let due = 0; for (const s of stages) if (d >= s && s > u.stage) due = s;
    if (!due) continue;
    await sql`insert into member_icount (user_id, reminder_stage) values (${u.id}, ${due}) on conflict (user_id) do update set reminder_stage = ${due}, updated_at = now()`;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u.email)) continue;
    const nm = u.name.split(/\s+/)[0] || u.name, left = Math.max(1, 30 - d);
    const subj: Record<number, string> = { 2: `Stand up and be counted, ${nm}`, 7: "Have you been counted yet?", 14: "Help us show how many of us there are", 25: "Last reminder: be counted in iCount" };
    const open: Record<number, string> = {
      2: "Welcome again to Tokunbo Central. One quick thing that makes a big difference: add yourself to iCount, our global count of Africans abroad.",
      7: "Just a friendly nudge: you haven’t been counted in iCount yet.",
      14: "Every person counted helps show businesses, media and decision makers how big and how spread out our community really is.",
      25: "This is the last reminder we’ll send about iCount.",
    };
    await sendAccountMail(u.email, subj[due]!, `Hi ${nm},\n\n${open[due]}\n\nIt takes about a minute and your answers stay anonymous: they are never linked to your name, email or account. Count while signed in to earn 500 tokens and an iCount badge on your profile. You'll get a private code in case you ever want to remove it.\n\nCount me in: ${siteOrigin()}/i-count/\n\nAlready counted? Sign in and tap "I've already been counted" on the banner and we'll stop reminding you.${due !== 25 ? `\n\nYou have ${left} ${left === 1 ? "day" : "days"} left in your welcome month.` : ""}\n\nStop these reminders: ${stopUrl(u.id)}`).catch(() => false);
    if (++sent >= 100) break;
  }
  return sent;
}
