import "server-only";
import { sql } from "@/lib/db";

/* Member notification centre, ported from WordPress snippet 168 (TC: Notification centre).
   Members only ever see their own notifications. Every helper here fails quietly: a notification must never
   break the action that triggered it. */

export const TYPES: Record<string, [string, string, boolean]> = {
  messages: ["Messages", "Private messages and message requests", true],
  connections: ["Connections", "Connection requests and acceptances", true],
  community: ["Community", "Replies, @mentions and comments on your posts", true],
  business: ["Business & directory", "Listings, service requests, verification and feedback", true],
  jobs: ["Jobs", "Applications, job matches and employer messages", true],
  news: ["Announcements", "Updates from the Tokunbo Central team", true],
  account: ["Account", "Payments, renewals and important account notices", false], // can't be muted
};

const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&#0?39;|&#8217;/g, "’").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#8211;/g, "–");
const plain = (s: string) => decode(String(s ?? "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
export const trim22 = (s: string) => { const w = plain(s).split(" ").filter(Boolean); return w.length > 22 ? w.slice(0, 22).join(" ") + "…" : w.join(" "); };

/** Only links on this site; anything else points at the notification centre. */
export function cleanUrl(u: string) {
  const s = String(u ?? "").trim();
  if (!s) return "/notifications/";
  const m = s.match(/^https?:\/\/(?:www\.)?tokunbocentral\.com(\/.*)?$/i);
  if (m) return m[1] || "/";
  if (s.startsWith("/") && !s.startsWith("//")) return s;
  return "/notifications/";
}

export type NotifyOpts = { actor?: string | null; body?: string; url?: string; ckey?: string; titleN?: string };

export async function notify(uid: string | null | undefined, type: string, title: string, a: NotifyOpts = {}): Promise<number> {
  try {
    if (!uid) return 0;
    if (!TYPES[type]) type = "account";
    if (a.actor && a.actor === uid) return 0;
    const [u] = (await sql`select coalesce((select off from notification_prefs where user_id = ${uid}), '{}') off from "user" where id = ${uid}`) as { off: string[] }[];
    if (!u) return 0;
    if (TYPES[type]![2] && u.off.includes(type)) return 0;
    const t = plain(title).slice(0, 250), body = plain(a.body ?? "").slice(0, 290), url = cleanUrl(a.url ?? ""), ckey = (a.ckey ?? "").slice(0, 64);
    if (ckey) {
      const [ex] = (await sql`select id, cnt from notifications where user_id = ${uid} and ckey = ${ckey} and not is_read order by id desc limit 1`) as { id: number; cnt: number }[];
      if (ex) {
        const nt = a.titleN ? a.titleN.replace("%n", String(ex.cnt + 1)) : t;
        await sql`update notifications set title = ${plain(nt).slice(0, 250)}, body = ${body}, url = ${url}, cnt = cnt + 1, created_at = now() where id = ${ex.id}`;
        return Number(ex.id);
      }
    } else {
      // The same thing twice within 10 minutes (e.g. a site email about something already notified): skip.
      const [dup] = (await sql`select 1 from notifications where user_id = ${uid} and url = ${url} and title = ${t} and created_at > now() - interval '10 minutes' limit 1`) as unknown[];
      if (dup) return 0;
    }
    const [r] = (await sql`insert into notifications (user_id, type, actor_id, title, body, url, ckey) values (${uid}, ${type}, ${a.actor ?? null}, ${t}, ${body}, ${url}, ${ckey}) returning id`) as { id: number }[];
    return Number(r?.id ?? 0);
  } catch (e) {
    console.error("notify failed", (e as Error).message);
    return 0;
  }
}

export async function unread(uid: string) {
  const [r] = (await sql`select count(*)::int n from notifications where user_id = ${uid} and not is_read`) as { n: number }[];
  return r?.n ?? 0;
}

export async function readKey(uid: string, ckey: string) {
  try { await sql`update notifications set is_read = true where user_id = ${uid} and ckey = ${ckey} and not is_read`; } catch { /* table missing */ }
}

export async function nameOf(uid: string | null | undefined) {
  if (!uid) return "Someone";
  const [r] = (await sql`select name from "user" where id = ${uid}`) as { name: string }[];
  return r?.name ? decode(r.name) : "A member";
}

/** @username mentions in forum posts and comments. */
export async function mentions(text: string, from: string, url: string, where: string, skip: (string | null | undefined)[] = []) {
  try {
    const found = [...new Set([...plain(text).matchAll(/(?<![\w.])@([a-z0-9][a-z0-9._-]{2,49})/gi)].map((m) => m[1]!.toLowerCase()))].slice(0, 10);
    if (!found.length) return;
    const users = (await sql`select id from "user" where lower(username) = any(${found}::text[])`) as { id: string }[];
    const who = await nameOf(from);
    for (const u of users) if (!skip.includes(u.id)) await notify(u.id, "community", `${who} mentioned you ${where}`, { actor: from, body: trim22(text), url });
  } catch { /* never block the post */ }
}

/** A reply in a community conversation: tell the person who started it (collapsed per topic) and anyone @mentioned. */
export async function forumReplied(topicId: string | number, postId: string | number, from: string, body: string) {
  try {
    const [t] = (await sql`select t.user_id, t.title, t.slug, f.slug forum_slug from forum_topics t join forums f on f.id = t.forum_id where t.id = ${topicId}`) as { user_id: string | null; title: string; slug: string; forum_slug: string }[];
    if (!t) return;
    const url = `/community/${t.forum_slug}/${t.slug}/#post-${postId}`;
    if (t.user_id && t.user_id !== from) {
      await notify(t.user_id, "community", `${await nameOf(from)} replied to “${decode(t.title)}”`, { actor: from, body: trim22(body), url, ckey: `tr:${topicId}`, titleN: `%n new replies to “${decode(t.title)}”` });
    }
    await mentions(body, from, url, `in “${decode(t.title)}”`, [t.user_id, from]);
  } catch { /* never block the post */ }
}

export async function topicStarted(topicId: string | number, from: string, title: string, body: string) {
  try {
    const [t] = (await sql`select t.slug, f.slug forum_slug from forum_topics t join forums f on f.id = t.forum_id where t.id = ${topicId}`) as { slug: string; forum_slug: string }[];
    if (!t) return;
    const url = `/community/${t.forum_slug}/${t.slug}/`;
    await mentions(body, from, url, `in “${title}”`, [from]);
    await categoryFollowers(topicId, from, title, url);
  } catch { /* never block the post */ }
}

/** People who follow the category hear about a new discussion there (an email too once the site is live). */
async function categoryFollowers(topicId: string | number, from: string, title: string, url: string) {
  const rows = (await sql`select u.id, u.email, f.title forum from forum_follows ff join forum_topics t on t.forum_id = ff.forum_id join forums f on f.id = t.forum_id
    join "user" u on u.id = ff.user_id where t.id = ${topicId} and ff.user_id <> ${from} limit 500`) as { id: string; email: string; forum: string }[];
  if (!rows.length) return;
  const who = await nameOf(from);
  const { sendAccountMail, siteOrigin } = await import("@/lib/mail");
  for (const r of rows) {
    const forum = plain(r.forum), head = `New discussion in ${forum}`;
    if (process.env.SITE_LIVE === "1" && r.email) await sendAccountMail(r.email, `${head}: ${plain(title)}`, `${who} started a new discussion in ${forum}, a Community category you follow:\n\n${plain(title)}\n\nRead and reply: ${siteOrigin()}${url}\n\nTo stop these emails, open the category and press Following.`).catch(() => false);
    else await notify(r.id, "community", `${who} started “${trim22(title)}” in ${forum}`, { actor: from, url });
  }
}

/** A comment on a story: tell the parent comment's author, the story's author (collapsed per story), and anyone @mentioned. */
export async function storyCommented(pid: number, from: string, body: string, parentPostId: number | null, url: string) {
  try {
    const [p] = (await sql`select title, coalesce(author_user_id, (select u.id from "user" u where u."wpUserId" = posts.author_wp_id limit 1)) author from posts where wp_id = ${pid}`) as { title: string; author: string | null }[];
    if (!p) return;
    const title = plain(p.title), who = await nameOf(from), told: (string | null)[] = [from];
    if (parentPostId) {
      const [pc] = (await sql`select user_id from forum_posts where id = ${parentPostId}`) as { user_id: string | null }[];
      if (pc?.user_id && !told.includes(pc.user_id)) { await notify(pc.user_id, "community", `${who} replied to your comment on “${title}”`, { actor: from, body: trim22(body), url }); told.push(pc.user_id); }
    }
    if (p.author && !told.includes(p.author)) {
      await notify(p.author, "community", `${who} commented on “${title}”`, { actor: from, body: trim22(body), url, ckey: `pc:${pid}`, titleN: `%n new comments on “${title}”` });
      told.push(p.author);
    }
    await mentions(body, from, url, `in a comment on “${title}”`, told);
  } catch { /* never block the comment */ }
}

const SKIP_SUBJECT = /password|confirm|verify your|verification code|one[- ]time|log ?in|sign ?in|activat|reset|security|welcome to|private message|message request|wants to connect|accepted your connection|be counted|been counted|icount|replied to|commented|mentioned you|new reply|new topic|digest/i;

/** Any site email to a member also lands in their notification centre (applications, service requests, listings, verification…). */
export async function notifyFromEmail(to: string, subject: string, text: string) {
  try {
    const subj = decode(subject);
    if (SKIP_SUBJECT.test(subj)) return;
    const email = to.replace(/^.*<([^>]+)>.*$/, "$1").trim().toLowerCase();
    if (!email || ["info@tokunbocentral.com", "sales@mysasun.com"].includes(email)) return;
    const [u] = (await sql`select id from "user" where lower(email) = ${email} limit 1`) as { id: string }[];
    if (!u) return;
    let url = "";
    for (const m of text.matchAll(/https?:\/\/[^\s<>"')]+/gi)) {
      const x = m[0].replace(/[.,;:]+$/, "");
      if (/^https?:\/\/(www\.)?tokunbocentral\.com/i.test(x) && !/unsub|optout|opt-out|_stop=|action=rp|[?&]key=|wp-login|confirm|token=|reset/i.test(x)) { url = x; break; }
    }
    const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
    if (lines.length && /^(hi|hello|dear)\b/i.test(lines[0]!)) lines.shift();
    const type = /job|applica|candidate|employer|resume|hiring|vacanc/i.test(subj) ? "jobs"
      : /listing|business|claim|verif|feedback|service|request|directory|church|mosque|inquir|enquir|booking|photo/i.test(subj) ? "business" : "account";
    await notify(u.id, type, subj, { body: lines[0] ?? "", url: url || "/my-account/" });
  } catch { /* never block the email */ }
}
