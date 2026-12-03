import "server-only";
import { sql } from "@/lib/db";

/**
 * The Approval Inbox reads each authoritative table directly (no copies) and overlays workflow fields from
 * admin_work. Due times come from admin_work.due_at, or from the queue type's service commitment when the
 * owner has switched that commitment on in Settings.
 */
export const QUEUE_TYPES = {
  claim: { label: "Ownership claim", team: "Marketplace", cap: "directory.manage" },
  listing: { label: "Directory listing", team: "Marketplace", cap: "directory.manage" },
  review: { label: "Listing review", team: "Moderation", cap: "community.moderate" },
  story: { label: "Story submission", team: "Editorial", cap: "content.edit" },
  forum: { label: "Held community post", team: "Moderation", cap: "community.moderate" },
  flag: { label: "Spam-shield flag", team: "Moderation", cap: "community.moderate" },
  advert: { label: "Advertising order", team: "Campaigns", cap: "comms.manage" },
  dirsub: { label: "Directory submission", team: "Marketplace", cap: "directory.manage" },
  job: { label: "Job safety review", team: "Marketplace", cap: "jobs.safety" },
  event: { label: "Event submission", team: "Marketplace", cap: "events.publish" },
  artist_claim: { label: "Artist representative claim", team: "Moderation", cap: "artists.claims" },
  release: { label: "Release review", team: "Editorial", cap: "releases.manage" },
  gig: { label: "Gig listing review", team: "Marketplace", cap: "gigs.publish" },
  gig_case: { label: "Booking cancellation or dispute", team: "Marketplace", cap: "bookings.disputes" },
  recognition: { label: "Recognition review", team: "Moderation", cap: "recognition.review" },
  nomination: { label: "Spotlight nomination", team: "Editorial", cap: "nominations.manage" },
} as const;
export type QueueType = keyof typeof QUEUE_TYPES;
export const isQueueType = (t: string): t is QueueType => t in QUEUE_TYPES;

export type QueueRow = {
  type: QueueType; id: string; title: string; subtitle: string; submitter: string; received_at: string; state: string; done: boolean;
  assignee_id: string | null; assignee: string | null; priority: string; due_at: string | null; escalated: boolean; waiting: boolean; version: number;
};

const BASE = `
  with items as (
    select 'claim' as type, c.id::text id, 'Ownership: ' || coalesce(l.name, 'listing #' || c.listing_wp_id) title,
      initcap(c.kind) || ' claim' || case when c.paid_at is not null then ' · paid' else '' end subtitle,
      coalesce(u.name, '') submitter, c.received_at, c.status state, c.status in ('approved','rejected','withdrawn') done
    from listing_claims c left join listings l on l.wp_id = c.listing_wp_id left join "user" u on u.id = c.user_id
    union all
    select 'listing', l.wp_id::text, l.name, initcap(l.directory::text) || coalesce(' · ' || nullif(l.city, ''), '') || coalesce(', ' || nullif(l.country, ''), ''),
      '', coalesce(l.modified_at, l.published_at, now()), 'draft', false
    from listings l where l.status = 'draft'
    union all
    select 'review', r.id::text, r.rating || '★ review of ' || l.name, left(r.body, 90), u.name, r.created_at, r.status, r.status <> 'pending'
    from listing_reviews r join listings l on l.wp_id = r.listing_wp_id join "user" u on u.id = r.user_id
    union all
    select 'story', s.id::text, s.title, initcap(s.kind) || coalesce(' · ' || nullif(s.category, ''), '') || case when s.publish_consent then ' · consent to publish' else ' · private only' end,
      case when s.publish_consent then s.name else 'Anonymous' end, s.received_at, s.status, s.status in ('approved','declined','spam','published')
    from content_submissions s
    union all
    select 'forum', p.id::text, case when p.is_first then t.title else 'Reply in ' || t.title end, left(regexp_replace(p.body, '<[^>]+>', ' ', 'g'), 90),
      coalesce(u.name, 'Guest'), p.created_at, p.status, p.status <> 'pending'
    from forum_posts p join forum_topics t on t.id = p.topic_id left join "user" u on u.id = p.user_id
    where p.status = 'pending' or exists (select 1 from admin_work w where w.object_type = 'forum' and w.object_id = p.id::text)
    union all
    select 'flag', f.id::text, initcap(f.kind) || ' flag on a ' || f.content_type, left(f.preview, 90), coalesce(u.name, 'Guest'), f.created_at,
      f.status, f.status <> 'open'
    from moderation_flags f left join "user" u on u.id = f.user_id
    union all
    select case when o.kind = 'promotion' then 'advert' else 'dirsub' end, o.id::text,
      coalesce(nullif(o.business, ''), 'Order #' || o.id) || case when o.is_test then ' (test)' else '' end,
      coalesce(nullif(array_to_string(o.products, ', '), ''), initcap(replace(o.kind, '_', ' '))) ||
        case o.payment_state when 'paid' then ' · paid' when 'checkout_started' then ' · unpaid' else '' end,
      o.name, o.received_at, o.review_status, o.review_status in ('approved','rejected')
    from service_orders o
    union all
    select 'job', s.id::text, 'Job: ' || j.title,
      coalesce(nullif(array_to_string(s.flags, ', '), ''), initcap(s.source)) || case when j.hiring_entity = 'household' then ' · household' else '' end ||
        case when j.entitlement <> 'none' then ' · paid' else '' end,
      coalesce(u.name, ''), s.received_at, case s.status when 'open' then 'pending' when 'escalated' then 'in_review' else s.status end,
      s.status not in ('open','escalated')
    from job_safety_reviews s join jobs j on j.id = s.job_id left join "user" u on u.id = j.employer_user_id
    union all
    select 'event', e.wp_id::text, 'Event: ' || e.title,
      initcap(replace(a.ticketing_mode, '_', ' ')) || ' · ' || replace(a.listing_fee_state, '_', ' ') || coalesce(' · ' || to_char(e.starts_at, 'Mon DD'), ''),
      coalesce(o.name, initcap(a.source)), coalesce(a.updated_at, e.modified_at, now()),
      case a.publication when 'in_review' then 'pending' else a.publication end, a.publication not in ('in_review','changes_requested')
    from event_admin a join events e on e.wp_id = a.event_wp_id left join event_organizers o on o.id = a.organizer_id
    where a.publication in ('in_review','changes_requested') or exists (select 1 from admin_work w where w.object_type = 'event' and w.object_id = e.wp_id::text)
    union all
    select 'artist_claim', c.id::text, 'Artist: ' || p.name,
      initcap(c.relationship) || ' claim' || case when p.rep_user_id is not null and p.rep_user_id <> c.claimant_id then ' · has a representative' else '' end,
      coalesce(u.name, ''), c.created_at,
      case c.status when 'submitted' then 'pending' when 'needs_info' then 'needs_evidence' when 'disputed' then 'in_review' else c.status end,
      c.status not in ('submitted','needs_info','disputed')
    from artist_claims c join artist_profiles p on p.id = c.artist_id left join "user" u on u.id = c.claimant_id
    union all
    select 'release', r.id::text, 'Release: ' || r.title,
      initcap(r.kind) || coalesce(' · ' || (select string_agg(p.name, ', ') from artist_release_artists x join artist_profiles p on p.id = x.artist_id where x.release_id = r.id and x.role = 'primary'), ''),
      coalesce(u.name, ''), r.updated_at, case r.review when 'in_review' then 'pending' else r.review end, r.review not in ('in_review','changes_requested')
    from artist_releases r left join "user" u on u.id = r.created_by
    where r.review in ('in_review','changes_requested') or exists (select 1 from admin_work w where w.object_type = 'release' and w.object_id = r.id::text)
    union all
    select 'gig', g.id::text, 'Gig: ' || g.title,
      coalesce(nullif(g.category, ''), 'Gig') || ' · ' || replace(g.entitlement, '_', ' ') || case when g.listing_fee_state in ('unpaid') then ' · fee unpaid' else '' end,
      coalesce(u.name, ''), g.updated_at, case g.publication when 'in_review' then 'pending' else g.publication end, g.publication not in ('in_review','changes_requested')
    from gigs g join gig_providers p on p.id = g.provider_id left join "user" u on u.id = p.user_id
    where g.publication in ('in_review','changes_requested') or exists (select 1 from admin_work w where w.object_type = 'gig' and w.object_id = g.id::text)
    union all
    select 'gig_case', c.id::text, initcap(c.kind) || ': ' || coalesce(g.title, b.service_snapshot->>'title', 'booking #' || b.id),
      'Booking #' || b.id || ' · raised by ' || c.raised_by,
      coalesce(bu.name, b.buyer_name, ''), c.created_at,
      case c.status when 'open' then 'pending' when 'info_requested' then 'needs_evidence' when 'escalated' then 'in_review' else c.status end,
      c.status not in ('open','info_requested','escalated')
    from gig_cases c join gig_bookings b on b.id = c.booking_id left join gigs g on g.id = b.gig_id left join "user" bu on bu.id = b.buyer_user_id
    where c.status in ('open','info_requested','escalated') or exists (select 1 from admin_work w where w.object_type = 'gig_case' and w.object_id = c.id::text)
    union all
    select 'recognition', r.id::text, 'Recognition: ' || coalesce(nullif(r.title, ''), coalesce(t.name, r.to_name)),
      'For ' || coalesce(t.name, r.to_name) || case when r.flagged then ' · flagged' else '' end || case when r.token_cost > 0 then ' · ' || r.token_cost || ' tokens' else '' end,
      coalesce(f.name, case r.attribution when 'team' then 'Tokunbo team' else 'Staff' end), r.created_at,
      case r.review when 'submitted' then 'pending' when 'changes_requested' then 'needs_evidence' else r.review end, r.review in ('approved','rejected')
    from recognitions r left join "user" t on t.id = r.to_user_id left join "user" f on f.id = r.from_user_id
    where r.review in ('submitted','in_review','changes_requested') or exists (select 1 from admin_work w where w.object_type = 'recognition' and w.object_id = r.id::text)
    union all
    select 'nomination', n.id::text, 'Spotlight: ' || n.nominee_name,
      initcap(replace(n.funding, '_', ' ')) || ' · ' || replace(n.funding_state, '_', ' ') || ' · consent ' || replace(n.consent, '_', ' '),
      coalesce(u.name, n.nominator_name), n.created_at,
      case n.stage when 'submitted' then 'pending' when 'changes_requested' then 'needs_evidence' when 'under_review' then 'in_review' else n.stage end, n.stage not in ('submitted','under_review','changes_requested')
    from spotlight_nominations n left join "user" u on u.id = n.nominator_id
    where n.stage in ('submitted','under_review','changes_requested') or exists (select 1 from admin_work w where w.object_type = 'nomination' and w.object_id = n.id::text)
  )
  select i.*, w.assignee_id, a.name assignee, coalesce(w.priority, 'normal') priority,
    coalesce(w.due_at, case when s.active then admin_due(i.received_at, s.hours) end) due_at,
    case when w.due_at is not null then 'set' when s.active then 'commitment' end due_kind,
    coalesce(w.escalated, false) escalated, coalesce(w.waiting_on_submitter, false) waiting, coalesce(w.version, 0) version
  from items i
  left join admin_work w on w.object_type = i.type and w.object_id = i.id
  left join "user" a on a.id = w.assignee_id
  left join admin_sla s on s.type = i.type`;

/** The shared queue query, for the dashboard board and counts (same rows as the inbox, so nothing is counted twice). */
export const queueBoardRows = { base: BASE };

export type QueueFilter = { tab: string; type?: string; q?: string; me: string; types: QueueType[]; page: number; assignee?: string; state?: string; from?: string; to?: string };

function where(f: QueueFilter) {
  const conds: string[] = [`type = any($1)`];
  const params: unknown[] = [f.types];
  const p = (v: unknown) => { params.push(v); return `$${params.length}`; };
  if (f.tab === "completed") conds.push("done"); else conds.push("not done");
  if (f.tab === "mine") conds.push(`assignee_id = ${p(f.me)}`);
  if (f.tab === "overdue") conds.push("due_at < now()");
  if (f.tab === "waiting") conds.push("waiting");
  if (f.tab === "escalated") conds.push("escalated");
  if (f.type && isQueueType(f.type)) conds.push(`type = ${p(f.type)}`);
  if (f.assignee === "none") conds.push("assignee_id is null");
  else if (f.assignee && /^[0-9A-Za-z_-]{1,64}$/.test(f.assignee)) conds.push(`assignee_id = ${p(f.assignee)}`);
  if (f.state === "waiting") conds.push("waiting");
  else if (f.state === "escalated") conds.push("escalated");
  else if (f.state && /^[a-z_]{2,30}$/.test(f.state)) conds.push(`state = ${p(f.state)}`);
  if (f.from && /^\d{4}-\d{2}-\d{2}$/.test(f.from)) conds.push(`received_at >= ${p(f.from)}::date`);
  if (f.to && /^\d{4}-\d{2}-\d{2}$/.test(f.to)) conds.push(`received_at < ${p(f.to)}::date + 1`);
  if (f.q) conds.push(`(title ilike ${p(`%${f.q}%`)} or subtitle ilike $${params.length} or submitter ilike $${params.length})`);
  return { sql: conds.join(" and "), params };
}

export const PAGE_SIZE = 25;

export async function queueList(f: QueueFilter) {
  const w = where(f);
  const order = f.tab === "completed" ? "received_at desc" : "(due_at is null), due_at, received_at";
  const rows = (await sql.query(`select * from (${BASE}) q where ${w.sql} order by ${order} limit ${PAGE_SIZE + 1} offset ${(f.page - 1) * PAGE_SIZE}`, w.params)) as QueueRow[];
  return { rows: rows.slice(0, PAGE_SIZE), more: rows.length > PAGE_SIZE };
}

export async function queueCounts(me: string, types: QueueType[]) {
  const [c] = (await sql.query(`select count(*) filter (where not done)::int open, count(*) filter (where not done and assignee_id = $2)::int mine,
    count(*) filter (where not done and due_at < now())::int overdue, count(*) filter (where not done and waiting)::int waiting,
    count(*) filter (where not done and escalated)::int escalated, count(*) filter (where not done and due_at < now() + interval '24 hours')::int due_today
    from (${BASE}) q where type = any($1)`, [types, me])) as { open: number; mine: number; overdue: number; waiting: number; escalated: number; due_today: number }[];
  return c!;
}

export async function queueItem(type: QueueType, id: string) {
  const rows = (await sql.query(`select * from (${BASE}) q where type = $1 and id = $2`, [type, id])) as QueueRow[];
  return rows[0] ?? null;
}

/** Human labels for queue states, shared by the inbox and the dashboard. */
export const STATE_LABEL: Record<string, string> = { pending: "Pending", draft: "Draft", open: "Flagged", needs_evidence: "Needs evidence", changes_requested: "Changes requested", in_review: "In review", approved: "Approved", rejected: "Rejected", waiting: "Waiting on submitter" };
