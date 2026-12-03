import "server-only";
import { cache } from "react";
import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { QUEUE_TYPES, queueBoardRows, type QueueType } from "@/lib/admin/queue";
import { isZone, zonedToUtc, utcToZonedInput } from "@/lib/admin/tz";
import { iso } from "@/lib/admin/format";

/**
 * Dashboard aggregation layer. Every figure is read from its authoritative table at request time (no copies and no
 * shared cache, so one person's permitted counts can never be served to another). Each loader checks the caller's
 * capabilities itself and returns bounded results; the page renders each widget independently, so one failing
 * query shows a retry state for that widget only.
 */

// ---------- Reporting period ----------

export const PRESETS = { today: "Today", "7d": "Last 7 days", "30d": "Last 30 days", month: "This month", custom: "Custom range" } as const;
export type PresetKey = keyof typeof PRESETS;
export type Period = { preset: PresetKey; tz: string; start: Date; end: Date; from: string; to: string; label: string };

export const reportingZone = cache(async () => {
  try {
    const [r] = (await sql`select value #>> '{}' z from admin_settings where key = 'reporting_timezone'`) as { z: string }[];
    return r && isZone(r.z) ? r.z : "UTC";
  } catch { return "UTC"; }
});

const dayKey = (d: Date, tz: string) => utcToZonedInput(d, tz).slice(0, 10);
const addDays = (key: string, n: number) => { const d = new Date(`${key}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const startOf = (key: string, tz: string) => zonedToUtc(`${key}T00:00`, tz)!;

/** Turns ?p=&from=&to=&tz= into a UTC window. Custom ranges are whole days in the reporting zone, at most 366 days. */
export function periodFrom(sp: Record<string, string | undefined>, defaultTz: string, now = new Date()): Period {
  const tz = sp.tz && isZone(sp.tz) ? sp.tz : defaultTz;
  const preset: PresetKey = sp.p && sp.p in PRESETS ? (sp.p as PresetKey) : "30d";
  const today = dayKey(now, tz);
  let from = today; let to = today;
  if (preset === "7d") from = addDays(today, -6);
  else if (preset === "30d") from = addDays(today, -29);
  else if (preset === "month") from = `${today.slice(0, 8)}01`;
  else if (preset === "custom") {
    const ok = (v?: string) => Boolean(v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)));
    from = ok(sp.from) ? sp.from! : addDays(today, -29);
    to = ok(sp.to) ? sp.to! : today;
    if (to > today) to = today;
    if (from > to) [from, to] = [to, from];
    if ((Date.parse(to) - Date.parse(from)) / 86400000 > 365) from = addDays(to, -365);
  }
  const start = startOf(from, tz);
  const end = to === today ? now : startOf(addDays(to, 1), tz);
  const fmt = (k: string) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: k.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric", timeZone: "UTC" }).format(new Date(`${k}T12:00:00Z`));
  const label = preset === "custom" ? `${fmt(from)} – ${fmt(to)}` : PRESETS[preset];
  return { preset, tz, start, end, from, to, label };
}

export const periodParams = (p: Period) => ({ p: p.preset, tz: p.tz, from: p.preset === "custom" ? p.from : undefined, to: p.preset === "custom" ? p.to : undefined });

// ---------- Revenue (shared definition with Finance) ----------

/**
 * Net platform revenue = what customers paid for products the platform itself sells (claims, listing and promotion
 * fees, spotlights, job posts, plans), minus refunds that completed, per currency. Marketplace sales (gig bookings,
 * tickets) are mostly seller/organizer funds, so their gross value is reported separately and never counted as
 * platform revenue. The platform's commission on them isn't recorded per payment yet, so it isn't added either.
 * Payments carry no tax or provider-fee columns yet, so the figure is before Stripe fees and taxes are not split out.
 * Currencies are never added together: there is no reporting currency or dated conversion source.
 */
export const MARKETPLACE_TYPES = ["gig_order", "ticket", "booking"];
export const REVENUE_DEFINITION = "Platform-sold products minus completed refunds, per currency. Excludes seller and organizer funds from gig bookings and tickets. Before Stripe fees; taxes aren't recorded separately.";

export type RevenueRow = { currency: string; platform_gross: number; refunded: number; net: number; marketplace_gross: number; payments: number };

export async function revenue(start: Date, end: Date | null): Promise<RevenueRow[]> {
  const rows = (await sql`select currency,
      coalesce(sum(amount_minor) filter (where not (product_type = any(${MARKETPLACE_TYPES}))), 0)::bigint platform_gross,
      coalesce(sum(amount_minor) filter (where not (product_type = any(${MARKETPLACE_TYPES})) and refund_state = 'refunded'), 0)::bigint refunded,
      coalesce(sum(amount_minor) filter (where product_type = any(${MARKETPLACE_TYPES})), 0)::bigint marketplace_gross,
      count(*)::int payments
    from payments where paid_at >= ${start.toISOString()} and (${end ? end.toISOString() : null}::timestamptz is null or paid_at < ${end ? end.toISOString() : null}::timestamptz)
    group by currency order by currency`) as { currency: string; platform_gross: string; refunded: string; marketplace_gross: string; payments: number }[];
  return rows.map((r) => ({ currency: r.currency, platform_gross: Number(r.platform_gross), refunded: Number(r.refunded), net: Number(r.platform_gross) - Number(r.refunded), marketplace_gross: Number(r.marketplace_gross), payments: r.payments }));
}

// ---------- Summary cards ----------

export async function summary(staff: Staff, p: Period, types: QueueType[]) {
  const seeQueue = can(staff, "queue.review") && types.length > 0;
  const [rev, active, approvals, delivery] = await Promise.all([
    can(staff, "finance.view") ? revenue(p.start, p.end) : null,
    can(staff, "members.view")
      ? (sql`select count(distinct "userId")::int n from session where "updatedAt" >= ${p.start.toISOString()} and "createdAt" < ${p.end.toISOString()}` as unknown as Promise<{ n: number }[]>).then((r) => r[0]!.n)
      : null,
    seeQueue
      ? (sql.query(`select count(*)::int open, count(*) filter (where due_at < now())::int overdue, count(*) filter (where assignee_id = $2)::int mine from (${queueBoardRows.base}) q where type = any($1) and not done`, [types, staff.id]) as unknown as Promise<{ open: number; overdue: number; mine: number }[]>).then((r) => r[0]!)
      : null,
    can(staff, "finance.view")
      ? (sql`select
          (select count(*)::int from payments where amount_minor > 0 and fulfillment in ('unfulfilled','in_progress') and refund_state = 'none') payments,
          (select count(*)::int from service_orders o where o.payment_state = 'paid' and not o.is_test and o.review_status <> 'rejected' and o.fulfillment in ('not_started','scheduled')
             and not exists (select 1 from payments x where x.order_ref = o.id::text and x.product_type in ('ad','listing','promotion'))) orders` as unknown as Promise<{ payments: number; orders: number }[]>).then((r) => r[0]!)
      : null,
  ]);
  return { rev, active, approvals, delivery };
}

// ---------- Priorities board ----------

export type BoardCard = { key: string; title: string; source: string; ref: string; href: string; assignee: string | null; due: string | null; dueKind: "set" | "commitment" | null; status: string; column: "review" | "progress" | "overdue" };
export type Board = { columns: Record<BoardCard["column"], { total: number; cards: BoardCard[] }>; sources: string[]; missing: string[] };

const STATUS: Record<string, string> = { pending: "Pending", draft: "Draft", open: "Flagged", needs_evidence: "Needs evidence", changes_requested: "Changes requested", in_review: "In review", waiting: "Waiting on submitter", new: "New", not_started: "Not started", scheduled: "Scheduled" };
const MODULE: Record<string, string> = { claim: "Directory", listing: "Directory", dirsub: "Directory", review: "Directory", story: "Content", forum: "Community", flag: "Community", advert: "Campaigns", job: "Jobs", event: "Events", artist_claim: "Artists", release: "Artists", gig: "Gigs", gig_case: "Gigs" };

/**
 * One board over the existing queues. Overdue = unresolved and past its due time. In progress = not overdue and
 * already being handled (assigned, or in a working state). Needs review = everything else. Each item lands in exactly
 * one column; its own status is shown unchanged. Read-only: cards link to the source record, where its rules apply.
 */
export async function board(staff: Staff, types: QueueType[], mine: boolean, per = 4): Promise<Board> {
  const col = (due: string | null, assigned: boolean, working: boolean): BoardCard["column"] => (due && new Date(due) < new Date() ? "overdue" : assigned || working ? "progress" : "review");
  const cards: BoardCard[] = [];
  const totals = { review: 0, progress: 0, overdue: 0 };
  const sources: string[] = [];
  const missing: string[] = ["Recognition production (its tables haven't moved from WordPress yet)"];
  const jobs: Promise<void>[] = [];
  const me = mine ? staff.id : null;

  if (can(staff, "queue.review") && types.length) {
    sources.push("Approval Inbox");
    jobs.push((async () => {
      const COL = `case when due_at < now() then 'overdue' when assignee_id is not null or waiting or state in ('in_review','changes_requested','needs_evidence','waiting') then 'progress' else 'review' end`;
      const where = `type = any($1) and not done and ($2::text is null or assignee_id = $2)`;
      const [counts, rows] = await Promise.all([
        sql.query(`select ${COL} col, count(*)::int n from (${queueBoardRows.base}) q where ${where} group by 1`, [types, me]) as unknown as Promise<{ col: BoardCard["column"]; n: number }[]>,
        sql.query(`select * from (select q.*, ${COL} col, row_number() over (partition by ${COL} order by (due_at is null), due_at, received_at) rn from (${queueBoardRows.base}) q where ${where}) x where rn <= ${per}`, [types, me]) as unknown as Promise<Record<string, unknown>[]>,
      ]);
      for (const c of counts) totals[c.col] += c.n;
      for (const r of rows) {
        const t = r.type as QueueType;
        cards.push({ key: `${t}:${r.id}`, title: String(r.title), source: `${MODULE[t] ?? "Approvals"} · ${QUEUE_TYPES[t].label}`, ref: `#${r.id}`, href: `/manage/inbox/?open=${t}:${r.id}`,
          assignee: (r.assignee as string) ?? null, due: iso(r.due_at), dueKind: (r.due_kind as BoardCard["dueKind"]) ?? null, status: r.escalated ? "Escalated" : STATUS[String(r.state)] ?? String(r.state).replace(/_/g, " "), column: r.col as BoardCard["column"] });
      }
    })());
  }
  if (can(staff, "support.handle")) {
    sources.push("Support");
    jobs.push((async () => {
      const rows = (await sql`with s as (
          select m.id, m.subject, m.name, m.status, a.name assignee, w.assignee_id,
            coalesce(w.due_at, case when sla.active and m.status in ('new','open') then admin_due(coalesce(m.last_activity_at, m.received_at), sla.hours) end) due,
            case when w.due_at is not null then 'set' when sla.active and m.status in ('new','open') then 'commitment' end due_kind, m.received_at
          from support_messages m left join admin_work w on w.object_type = 'support' and w.object_id = m.id::text left join "user" a on a.id = w.assignee_id
          left join admin_sla sla on sla.type = 'support'
          where m.status in ('new','open','waiting') and (${me}::text is null or w.assignee_id = ${me}))
        select *, case when due < now() then 'overdue' when assignee_id is not null or status in ('open','waiting') then 'progress' else 'review' end col,
          count(*) over (partition by case when due < now() then 'overdue' when assignee_id is not null or status in ('open','waiting') then 'progress' else 'review' end)::int n
        from s order by (due is null), due, received_at limit 60`) as Record<string, unknown>[];
      const seen = { review: 0, progress: 0, overdue: 0 };
      const counted = new Set<string>();
      for (const r of rows) {
        const c = r.col as BoardCard["column"];
        if (!counted.has(c)) { totals[c] += Number(r.n); counted.add(c); }
        if (seen[c]++ >= per) continue;
        cards.push({ key: `support:${r.id}`, title: String(r.subject || `Message from ${r.name}`), source: "Support · Case", ref: `#${r.id}`, href: `/manage/support/?open=${r.id}`,
          assignee: (r.assignee as string) ?? null, due: iso(r.due), dueKind: (r.due_kind as BoardCard["dueKind"]) ?? null, status: ({ new: "New", open: "Awaiting reply", waiting: "Waiting on customer" } as Record<string, string>)[String(r.status)] ?? String(r.status), column: c });
      }
    })());
  }
  if (can(staff, "comms.manage")) {
    sources.push("Campaign delivery");
    jobs.push((async () => {
      // Approved promotion orders still to deliver. They left the approval queue on approval, so they are not counted twice.
      const rows = (await sql`select o.id, coalesce(nullif(o.business, ''), 'Order #' || o.id) title, o.fulfillment, a.name assignee, w.assignee_id, w.due_at,
          count(*) over ()::int n
        from service_orders o left join admin_work w on w.object_type = 'advert' and w.object_id = o.id::text left join "user" a on a.id = w.assignee_id
        where o.kind = 'promotion' and o.review_status = 'approved' and o.fulfillment in ('not_started','scheduled') and not o.is_test and o.payment_state <> 'refunded'
          and (${me}::text is null or w.assignee_id = ${me})
        order by (w.due_at is null), w.due_at, o.received_at limit 20`) as Record<string, unknown>[];
      const seen = { review: 0, progress: 0, overdue: 0 };
      for (const r of rows) {
        const c = col(iso(r.due_at), true, true);
        totals[c]++;
        if (seen[c]++ >= per) continue;
        cards.push({ key: `delivery:${r.id}`, title: `Deliver: ${r.title}`, source: "Campaigns · Delivery", ref: `#${r.id}`, href: `/manage/inbox/?type=advert&tab=completed&open=advert:${r.id}`,
          assignee: (r.assignee as string) ?? null, due: iso(r.due_at), dueKind: r.due_at ? "set" : null, status: STATUS[String(r.fulfillment)] ?? String(r.fulfillment), column: c });
      }
    })());
  }
  await Promise.all(jobs);
  const rank = (c: BoardCard) => (c.key.startsWith("support:") ? 2 : c.key.startsWith("delivery:") ? 1 : 0);
  const byDue = (a: BoardCard, b: BoardCard) => ((a.due ? Date.parse(a.due) : Infinity) - (b.due ? Date.parse(b.due) : Infinity)) || rank(a) - rank(b);
  const pick = (c: BoardCard["column"]) => ({ total: totals[c], cards: cards.filter((x) => x.column === c).sort(byDue).slice(0, per) });
  return { columns: { review: pick("review"), progress: pick("progress"), overdue: pick("overdue") }, sources, missing };
}

// ---------- Publishing schedule ----------

export type ScheduleItem = { key: string; at: string; title: string; kind: string; owner: string | null; state: "scheduled" | "ready" | "review" | "draft"; href: string };

/** Upcoming editorial work from today (in the reporting zone). Only a post WordPress has queued, or one the new app has set to Scheduled, is labelled scheduled. */
export async function schedule(tz: string, limit = 5): Promise<ScheduleItem[]> {
  const from = startOf(dayKey(new Date(), tz), tz);
  const rows = (await sql`select p.wp_id, p.title, p.status, coalesce(e.scheduled_for, p.published_at) at, e.workflow, u.name owner,
      (select string_agg(t.name, ', ') from post_terms pt join terms t on t.wp_id = pt.term_wp_id and t.taxonomy = pt.taxonomy where pt.post_wp_id = p.wp_id and pt.taxonomy = 'category') cats
    from posts p left join editorial_items e on e.source = 'post' and e.ref = p.wp_id::text left join "user" u on u.id = e.owner_id
    where p.status <> 'publish' and coalesce(e.workflow, '') not in ('archived','published')
      and (p.status = 'future' or e.scheduled_for is not null) and coalesce(e.scheduled_for, p.published_at) >= ${from.toISOString()}
    order by 4 limit ${limit}`) as { wp_id: number; title: string; status: string; at: unknown; workflow: string | null; owner: string | null; cats: string | null }[];
  return rows.map((r) => {
    const wf = r.workflow ?? (r.status === "future" ? "scheduled" : "draft");
    const state: ScheduleItem["state"] = wf === "scheduled" || (r.status === "future" && !r.workflow) ? "scheduled" : wf === "approved" ? "ready" : wf === "in_review" || wf === "changes_requested" ? "review" : "draft";
    const cats = (r.cats ?? "").toLowerCase();
    const kind = /music/.test(cats) ? "Music roundup" : /spotlight/.test(cats) ? "Spotlight" : /video/.test(cats) ? "Video" : /newsletter/.test(cats) ? "Newsletter" : "Article";
    return { key: `post:${r.wp_id}`, at: iso(r.at)!, title: r.title, kind, owner: r.owner, state, href: `/manage/content/?type=article&open=post:${r.wp_id}` };
  });
}

// ---------- Platform attention ----------

export type Check = { key: string; system: string; condition: string; status: "healthy" | "attention" | "failing" | "not_connected" | "unknown"; checked: string; team: string; href: string };
const FEEDS: [string, string, number][] = [["markets", "Markets feed", 15 * 60], ["diaspora-feed", "Diaspora news feed", 3600], ["fashion", "Fashion feed", 6 * 3600], ["music", "Music feed", 12 * 3600]];

/** Every status is backed by a check run now. Without a real check the status is Not connected or Unknown, never Healthy. */
export async function attention(staff: Staff): Promise<Check[]> {
  const now = new Date().toISOString();
  const out: Check[] = [];
  const sys = can(staff, "settings.system");
  const health = sys ? "/manage/settings/?tab=health" : "";
  const [feeds, att] = await Promise.all([
    sql`select key, updated_at, extract(epoch from now() - updated_at)::int age from feed_cache where key = any(${FEEDS.map((f) => f[0])})` as unknown as Promise<{ key: string; updated_at: unknown; age: number }[]>,
    sql`select
        (select count(*)::int from admin_messages where status = 'failed' and created_at > now() - interval '7 days') failed,
        (select count(*)::int from admin_messages where status = 'not_sent' and created_at > now() - interval '7 days') not_sent,
        (select count(*)::int from admin_messages where status = 'sent' and created_at > now() - interval '7 days') sent,
        (select max(created_at) from admin_messages where status in ('failed','not_sent')) last_fail,
        (select count(*)::int from editorial_items where workflow = 'scheduled' and scheduled_for < now() - interval '15 minutes') late,
        (select min(scheduled_for) from editorial_items where workflow = 'scheduled' and scheduled_for < now() - interval '15 minutes') late_since,
        (select count(*)::int from refund_requests where status = 'approved') refunds_unrecorded,
        (select count(*)::int from payments where refund_state = 'failed') refunds_failed,
        (select count(*)::int from posts where status = 'publish' and path like '/?%') bad_paths,
        (select count(*)::int from media where blob_url is null) media_on_wp,
        (select (value #>> '{}')::int from admin_settings where key = 'icount_min_group') icount_k` as unknown as Promise<Record<string, number | null>[]>,
  ]);
  const a = att[0]!;
  for (const [k, label, every] of FEEDS) {
    const f = feeds.find((x) => x.key === k);
    out.push(!f ? { key: k, system: label, condition: "Never built on this database", status: "unknown", checked: now, team: "Editorial", href: health || "/manage/content/" }
      : { key: k, system: label, condition: f.age > every * 2 ? `Stale: last refreshed ${Math.round(f.age / 3600)} h ago (expected every ${every >= 3600 ? `${every / 3600} h` : `${every / 60} min`})` : "Refreshed on schedule", status: f.age > every * 2 ? "attention" : "healthy", checked: iso(f.updated_at)!, team: "Editorial", href: health || "/manage/content/" });
  }
  out.push({ key: "fx", system: "FX rates", condition: "No exchange-rate source on the new app yet, so currencies are never converted", status: "not_connected", checked: now, team: "Finance", href: health || "/manage/finance/" });
  const resend = Boolean(process.env.RESEND_API_KEY);
  out.push({ key: "email", system: "Email delivery", team: "Support", href: "/manage/support/?tab=delivery", checked: iso(a.last_fail) ?? now,
    ...(!resend ? { status: "not_connected" as const, condition: `No Resend key on this deployment. ${a.not_sent ?? 0} message${a.not_sent === 1 ? "" : "s"} saved but not sent in the last 7 days` }
      : a.failed ? { status: "failing" as const, condition: `${a.failed} failed in the last 7 days` }
      : { status: "healthy" as const, condition: `${a.sent ?? 0} sent, none failed in the last 7 days` }) });
  if (can(staff, "finance.view")) {
    out.push({ key: "pay-provider", system: "Payments: provider", condition: "Stripe status isn't checked from the new app (no Stripe key here)", status: "unknown", checked: now, team: "Finance", href: "/manage/finance/" });
    out.push({ key: "pay-callbacks", system: "Payments: callbacks", condition: "Stripe webhooks still land on WordPress, so callback processing can't be checked here", status: "not_connected", checked: now, team: "Finance", href: "/manage/finance/" });
    const rec = Number(a.refunds_unrecorded ?? 0) + Number(a.refunds_failed ?? 0);
    out.push({ key: "pay-recon", system: "Payments: reconciliation", condition: rec ? `${a.refunds_unrecorded} approved refund${a.refunds_unrecorded === 1 ? "" : "s"} not yet recorded from Stripe · ${a.refunds_failed} failed` : "No approved-but-unrecorded or failed refunds", status: rec ? "attention" : "healthy", checked: now, team: "Finance", href: "/manage/finance/?tab=refunds" });
  }
  const cron = Boolean(process.env.CRON_SECRET);
  out.push({ key: "cron", system: "Scheduled publishing job", team: "Editorial", href: "/manage/content/?status=scheduled", checked: iso(a.late_since) ?? now,
    ...(!cron ? { status: "not_connected" as const, condition: "CRON_SECRET isn't set, so the 5-minute publish job can't run" }
      : a.late ? { status: "failing" as const, condition: `${a.late} scheduled article${a.late === 1 ? "" : "s"} more than 15 minutes past their time` }
      : { status: "healthy" as const, condition: "No scheduled article is past its time" }) });
  out.push({ key: "import", system: "WordPress import", condition: a.bad_paths ? `${a.bad_paths} published articles without a clean address · ${a.media_on_wp} files still served from WordPress` : `${a.media_on_wp} files still served from WordPress until cutover`, status: a.bad_paths ? "attention" : "unknown", checked: now, team: "Engineering", href: health || "/manage/content/" });
  if (can(staff, "icount.view") || sys) {
    const k = a.icount_k;
    out.push({ key: "icount", system: "iCount privacy threshold", condition: k == null ? "No minimum group size is set" : k < 10 ? `Minimum group size is ${k}, below the policy floor of 10` : `Groups under ${k} responses are hidden in every aggregate`, status: k == null || k < 10 ? "failing" : "healthy", checked: now, team: "Insights", href: "/manage/icount/?tab=publication&sub=methodology" });
  }
  const rank = { failing: 0, attention: 1, not_connected: 2, unknown: 3, healthy: 4 };
  return out.sort((x, y) => rank[x.status] - rank[y.status]);
}

// ---------- Marketplace and support snapshots ----------

export async function marketplace(staff: Staff) {
  const dir = can(staff, "directory.manage");
  const [r] = (await sql`select
      case when ${dir} then (select count(*)::int from listings where status = 'publish' and directory = 'business') end businesses,
      case when ${dir} then (select count(*)::int from listings where status = 'publish' and directory = 'church') end churches,
      case when ${dir} then (select count(*)::int from listings where status = 'publish' and directory = 'mosque') end mosques,
      case when ${dir} then (select count(*)::int from events where status = 'publish' and starts_at >= now()) end events`) as Record<string, number | null>[];
  let jobs: number | null = null;
  if (can(staff, "jobs.view")) {
    const [j] = (await sql`select count(*)::int n from jobs where publication = 'live' and expires_at > now()`) as { n: number }[];
    jobs = j!.n;
  }
  return { businesses: r!.businesses, churches: r!.churches, mosques: r!.mosques, events: r!.events, jobs, bookings: dir ? ("not_connected" as const) : null };
}

export async function supportSummary(staff: Staff) {
  const [r] = (await sql`select
      case when ${can(staff, "support.handle")} then (select count(*)::int from support_messages where status in ('new','open','waiting')) end tickets,
      case when ${can(staff, "support.handle")} then (select count(*)::int from support_messages m join admin_sla s on s.type = 'support' where s.active and m.status in ('new','open') and admin_due(coalesce(m.last_activity_at, m.received_at), s.hours) < now()) end tickets_overdue,
      case when ${can(staff, "community.moderate")} then (select count(*)::int from moderation_flags where status = 'open') end reports,
      case when ${can(staff, "community.moderate")} then (select count(*)::int from moderation_flags where status = 'open' and created_at < now() - interval '48 hours') end reports_old,
      case when ${can(staff, "community.moderate")} then (select count(*)::int from moderation_appeals where status = 'open') end appeals`) as Record<string, number | null>[];
  return r!;
}

// ---------- Global search ----------

export type Hit = { id: string; title: string; context: string; href: string };
export type HitGroup = { type: string; label: string; hits: Hit[] };
const strip = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#0?39;|&rsquo;/g, "’").replace(/&quot;/g, '"').replace(/&[a-z]+;/g, " ").trim();

/**
 * Grouped search over the records this person may see. Each group runs only if the caller has its capability, and
 * snippets carry no protected data: no email addresses, phone numbers, message bodies, resumes or iCount answers.
 */
export async function search(staff: Staff, raw: string, per = 5): Promise<HitGroup[]> {
  const q = raw.trim().slice(0, 80);
  if (q.length < 2) return [];
  const like = `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
  const num = /^\d{1,12}$/.test(q) ? q : null;
  const groups: Promise<HitGroup | null>[] = [];
  const add = (type: string, label: string, p: Promise<Hit[]>) => groups.push(p.then((hits) => (hits.length ? { type, label, hits } : null)));
  const dirTab: Record<string, string> = { business: "businesses", church: "churches", mosque: "mosques" };
  if (can(staff, "members.view")) add("member", "Members", (sql`select id, name, username, "createdAt" from "user" where name ilike ${like} or username ilike ${like} or id = ${q} order by name limit ${per}` as unknown as Promise<{ id: string; name: string; username: string; createdAt: unknown }[]>)
    .then((r) => r.map((m) => ({ id: m.id, title: m.name || m.username, context: `@${m.username} · joined ${String(iso(m.createdAt)).slice(0, 10)}`, href: `/manage/members/?open=${encodeURIComponent(m.id)}` }))));
  if (can(staff, "directory.manage")) add("listing", "Directory listings", (sql`select wp_id, name, directory::text directory, city, country, status from listings where name ilike ${like} or wp_id::text = ${num} order by (status = 'publish') desc, name limit ${per}` as unknown as Promise<{ wp_id: number; name: string; directory: string; city: string; country: string; status: string }[]>)
    .then((r) => r.map((l) => ({ id: `#${l.wp_id}`, title: strip(l.name), context: [l.directory, [l.city, l.country].filter(Boolean).join(", "), l.status === "publish" ? "published" : l.status].filter(Boolean).join(" · "), href: `/manage/directory/?tab=${dirTab[l.directory] ?? "businesses"}&open=${l.wp_id}` }))));
  if (can(staff, "finance.view")) add("payment", "Payments", (sql`select id, product_type, order_ref, amount_minor, currency, paid_at from payments where id::text = ${num} or order_ref = ${q} or provider_ref = ${q} order by paid_at desc nulls last limit ${per}` as unknown as Promise<{ id: number; product_type: string; order_ref: string; amount_minor: number; currency: string; paid_at: unknown }[]>)
    .then((r) => r.map((p) => ({ id: `#${p.id}`, title: `${p.product_type.replace(/_/g, " ")} order ${p.order_ref}`, context: `${new Intl.NumberFormat("en-US", { style: "currency", currency: p.currency.toUpperCase() }).format(Number(p.amount_minor) / 100)} · ${String(iso(p.paid_at) ?? "").slice(0, 10)}`, href: `/manage/finance/?open=${p.id}` }))));
  if (can(staff, "comms.manage") || can(staff, "directory.manage")) add("order", "Orders", (sql`select id, kind, business, review_status, payment_state from service_orders where business ilike ${like} or id::text = ${num} order by received_at desc limit ${per}` as unknown as Promise<{ id: number; kind: string; business: string; review_status: string; payment_state: string }[]>)
    .then((r) => r.map((o) => ({ id: `#${o.id}`, title: o.business || `Order ${o.id}`, context: `${o.kind.replace(/_/g, " ")} · ${o.review_status.replace(/_/g, " ")} · ${o.payment_state.replace(/_/g, " ")}`, href: `/manage/inbox/?open=${o.kind === "promotion" ? "advert" : "dirsub"}:${o.id}` }))));
  if (can(staff, "jobs.view")) add("job", "Jobs", (sql`select id, title, company_name, publication from jobs where title ilike ${like} or company_name ilike ${like} or id::text = ${num} order by updated_at desc limit ${per}` as unknown as Promise<{ id: number; title: string; company_name: string; publication: string }[]>)
    .then((r) => r.map((j) => ({ id: `#${j.id}`, title: j.title, context: `${j.company_name || "Employer"} · ${j.publication.replace(/_/g, " ")}`, href: `/manage/jobs/?open=${j.id}` }))).catch(() => []));
  if (can(staff, "content.edit")) {
    add("article", "Articles", (sql`select wp_id, title, status, published_at from posts where title ilike ${like} or wp_id::text = ${num} order by published_at desc nulls last limit ${per}` as unknown as Promise<{ wp_id: number; title: string; status: string; published_at: unknown }[]>)
      .then((r) => r.map((p) => ({ id: `#${p.wp_id}`, title: strip(p.title), context: `${p.status === "publish" ? "published" : p.status} · ${String(iso(p.published_at) ?? "").slice(0, 10)}`, href: `/manage/content/?type=article&open=post:${p.wp_id}` }))));
    add("submission", "Submissions", (sql`select id, title, kind, status from content_submissions where title ilike ${like} or id::text = ${num} order by received_at desc limit ${per}` as unknown as Promise<{ id: number; title: string; kind: string; status: string }[]>)
      .then((r) => r.map((s) => ({ id: `#${s.id}`, title: s.title, context: `${s.kind} · ${s.status}`, href: `/manage/stories/?open=${s.id}` }))));
  }
  if (can(staff, "directory.manage")) add("event", "Events", (sql`select wp_id, title, starts_at from events where title ilike ${like} or wp_id::text = ${num} order by starts_at desc nulls last limit ${per}` as unknown as Promise<{ wp_id: number; title: string; starts_at: unknown }[]>)
    .then((r) => r.map((e) => ({ id: `#${e.wp_id}`, title: strip(e.title), context: `Event · ${String(iso(e.starts_at) ?? "").slice(0, 10)}`, href: `/manage/events/?tab=${e.starts_at && new Date(String(iso(e.starts_at))) >= new Date() ? "upcoming" : "past"}&q=${encodeURIComponent(strip(e.title).slice(0, 60))}` }))));
  if (can(staff, "support.handle")) add("support", "Support cases", (sql`select id, subject, status, received_at from support_messages where subject ilike ${like} or id::text = ${num} order by received_at desc limit ${per}` as unknown as Promise<{ id: number; subject: string; status: string; received_at: unknown }[]>)
    .then((r) => r.map((c) => ({ id: `#${c.id}`, title: c.subject || "(no subject)", context: `${c.status} · ${String(iso(c.received_at)).slice(0, 10)}`, href: `/manage/support/?open=${c.id}` }))));
  const settled = await Promise.allSettled(groups);
  for (const s of settled) if (s.status === "rejected") console.error("[search] group failed", s.reason instanceof Error ? s.reason.message : s.reason);
  return settled.flatMap((s) => (s.status === "fulfilled" && s.value ? [s.value] : []));
}
