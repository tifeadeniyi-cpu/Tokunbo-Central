import "server-only";
import { cache } from "react";
import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { queueCounts, QUEUE_TYPES, type QueueType } from "@/lib/admin/queue";

export type Notice = { key?: string; text: string; href: string; tone: "bad" | "warn" | "info" };

const FEEDS: [string, string, number][] = [["markets", "Markets", 6], ["diaspora-feed", "News", 24], ["fashion", "Fashion", 48], ["music", "Music", 48]];

/** What needs this person's attention, limited to what they can act on. Shown in the header bell. */
export const noticesFor = cache(async (staff: Staff): Promise<Notice[]> => {
  const out: Notice[] = [];
  const types = (Object.keys(QUEUE_TYPES) as QueueType[]).filter((t) => staff.caps.has(QUEUE_TYPES[t].cap));
  const jobs: Promise<void>[] = [];
  if (can(staff, "queue.review") && types.length) jobs.push(queueCounts(staff.id, types).then((c) => {
    if (c.overdue) out.push({ key: "overdue", text: `${c.overdue} overdue review${c.overdue === 1 ? "" : "s"}`, href: "/manage/inbox/?tab=overdue", tone: "bad" });
    if (c.mine) out.push({ key: "assigned", text: `${c.mine} item${c.mine === 1 ? "" : "s"} assigned to you`, href: "/manage/inbox/?tab=mine", tone: "info" });
  }));
  if (can(staff, "support.handle")) jobs.push((async () => {
    const [s] = (await sql`select count(*) filter (where m.status = 'new')::int fresh,
      count(*) filter (where m.status in ('new','open') and w.assignee_id = ${staff.id})::int mine from support_messages m
      left join admin_work w on w.object_type = 'support' and w.object_id = m.id::text`) as { fresh: number; mine: number }[];
    if (s!.fresh) out.push({ key: "support_new", text: `${s!.fresh} new support message${s!.fresh === 1 ? "" : "s"}`, href: "/manage/support/?tab=unassigned", tone: "warn" });
    if (s!.mine) out.push({ key: "support_mine", text: `${s!.mine} support ticket${s!.mine === 1 ? "" : "s"} assigned to you`, href: "/manage/support/?tab=mine", tone: "info" });
    const [f] = (await sql`select count(*)::int n from admin_messages where status in ('failed','not_sent') and created_at > now() - interval '7 days'`) as { n: number }[];
    if (f!.n) out.push({ key: "delivery_failed", text: `${f!.n} member message${f!.n === 1 ? "" : "s"} not delivered this week`, href: "/manage/support/?tab=delivery", tone: "warn" });
  })());
  if (can(staff, "community.moderate")) jobs.push((async () => {
    const [a] = (await sql`select count(*)::int n from moderation_appeals where status = 'open'`) as { n: number }[];
    if (a!.n) out.push({ key: "appeals", text: `${a!.n} open appeal${a!.n === 1 ? "" : "s"}`, href: "/manage/community/?tab=appeals", tone: "warn" });
  })());
  if (can(staff, "content.edit")) jobs.push((async () => {
    const rows = (await sql`select key, updated_at from feed_cache`) as { key: string; updated_at: string }[];
    for (const [k, l, h] of FEEDS) {
      const r = rows.find((x) => x.key === k);
      if (!r || Date.now() - new Date(r.updated_at).getTime() > h * 2 * 3600_000) out.push({ key: "feeds", text: `${l} feed is stale`, href: `/manage/content/?type=${k === "diaspora-feed" ? "news" : k === "markets" ? "news" : k}`, tone: "warn" });
    }
    const [r] = (await sql`select count(*)::int n from editorial_items where workflow = 'in_review'`) as { n: number }[];
    if (r!.n) out.push({ key: "articles", text: `${r!.n} article${r!.n === 1 ? "" : "s"} waiting for review`, href: "/manage/content/?status=in_review", tone: "info" });
  })());
  await Promise.all(jobs);
  // Platform rules (Settings → Notifications) and this person's own mutes. A missing rule means on.
  try {
    const [r] = (await sql`select (select value from admin_settings where key = 'notification_rules') rules,
      (select value from admin_preferences where user_id = ${staff.id} and key = 'muted_notices') muted`) as { rules: Record<string, { inapp?: boolean }> | null; muted: string[] | null }[];
    const muted = new Set(r?.muted ?? []);
    return out.filter((n) => !n.key || (r?.rules?.[n.key]?.inapp !== false && !muted.has(n.key)));
  } catch { return out; }
});
