import "server-only";
import { sql } from "@/lib/db";
import type { Staff } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";
import { queueMessage } from "@/lib/admin/outbox";

/**
 * Events & Tickets helpers. The events table is the public record; event_admin carries publication, lifecycle,
 * ticketing mode and sales state as separate fields. External ticket links are referrals: their sales are never
 * counted as Tokunbo tickets or revenue ("Not tracked").
 */
export const BASE = "/manage/events/";
export const NEW_EVENT_MIN = 1_000_000;

export const PUBLICATION = ["draft", "in_review", "changes_requested", "published", "archived"] as const;
export const PUB_LABEL: Record<string, [string, string]> = { draft: ["Draft", "muted"], in_review: ["In review", "warn"], changes_requested: ["Changes requested", "warn"], published: ["Published", "ok"], archived: ["Archived", "muted"] };
export const LIFECYCLE_LABEL: Record<string, [string, string]> = { scheduled: ["Scheduled", ""], rescheduled: ["Rescheduled", "warn"], postponed: ["Postponed", "warn"], cancelled: ["Cancelled", "bad"] };
export const MODE_LABEL: Record<string, string> = { native: "Native tickets", rsvp: "Free RSVP", external: "External link", none: "No ticketing" };
export const SALES_LABEL: Record<string, [string, string]> = { not_applicable: ["Not applicable", "muted"], not_open: ["Sales not open", "muted"], on_sale: ["On sale", "ok"], paused: ["Sales paused", "warn"], closed: ["Sales closed", "muted"] };
export const FEE_LABEL: Record<string, [string, string]> = { not_required: ["No listing fee", "muted"], unpaid: ["Listing fee unpaid", "warn"], paid: ["Listing fee paid", "ok"], waived: ["Fee waived", ""], refund_due: ["Fee refund due", "bad"], refunded: ["Fee refunded", "muted"] };
export const ORDER_STATE: Record<string, [string, string]> = { reserved: ["Reserved", "warn"], confirmed: ["Confirmed", "ok"], expired: ["Expired", "muted"], cancelled: ["Cancelled", "muted"] };
export const PAY_LABEL: Record<string, [string, string]> = { not_required: ["No payment", "muted"], pending: ["Payment pending", "warn"], paid: ["Paid", "ok"], failed: ["Payment failed", "bad"], refunded: ["Refunded", "muted"], partially_refunded: ["Partly refunded", "warn"] };
export const DELIVERY_LABEL: Record<string, [string, string]> = { not_sent: ["Confirmation not sent", "muted"], queued: ["Confirmation queued", ""], sent: ["Confirmation sent", "ok"], failed: ["Confirmation failed", "bad"] };
export const REFUND_LABEL: Record<string, [string, string]> = { none: ["No refund", "muted"], requested: ["Refund requested", "warn"], approved: ["Refund approved", "warn"], recorded: ["Refund recorded", "ok"], rejected: ["Refund rejected", "muted"] };
export const CHECKIN_RESULT: Record<string, [string, string]> = {
  ok: ["Checked in", "ok"], already: ["Already checked in", "warn"], wrong_event: ["Ticket is for a different event", "bad"], refunded: ["Ticket was refunded", "bad"],
  cancelled: ["Ticket was cancelled", "bad"], invalid: ["Not a valid ticket code", "bad"], not_yet_valid: ["Ticket not valid yet", "warn"], expired: ["Ticket has expired", "bad"], reversed: ["Check-in reversed", "muted"],
};
export const ROLE_LABEL: Record<string, string> = { event_manager: "Event manager", ticket_support: "Ticket support", checkin_staff: "Check-in staff" };

/** The fields every list and panel reads: the public event plus its admin overlay and venue. */
export const EVENT_COLS = sql`e.wp_id, e.title, e.path, e.status, e.starts_at, e.ends_at, e.start_local, e.timezone, e.all_day, e.website, e.description_html, e.image_url, e.modified_at,
  coalesce(a.publication, case e.status when 'publish' then 'published' when 'trash' then 'archived' else 'in_review' end) publication,
  coalesce(a.lifecycle, 'scheduled') lifecycle, coalesce(a.ticketing_mode, case when e.website <> '' then 'external' else 'none' end) ticketing_mode,
  coalesce(a.sales_state, 'not_applicable') sales_state, coalesce(a.external_url, e.website) external_url, a.capacity, a.sales_opens_at, a.sales_closes_at,
  coalesce(a.category, '') category, coalesce(a.online, false) online, coalesce(a.online_url, '') online_url, coalesce(a.accessibility, '') accessibility,
  coalesce(a.cancellation_policy, '') cancellation_policy, coalesce(a.policy_version, 1) policy_version, a.organizer_id, o.name organizer,
  coalesce(a.listing_fee_state, 'not_required') listing_fee_state, a.listing_fee_payment, coalesce(a.source, 'wordpress') source, coalesce(a.source_url, '') source_url,
  a.fetched_at, a.import_batch, a.original_starts_at, a.original_ends_at, coalesce(a.status_reason, '') status_reason, coalesce(a.image_rights, 'unknown') image_rights,
  coalesce(a.link_status, 'unchecked') link_status, coalesce(a.curated, '{}') curated, coalesce(a.version, 0) version,
  v.name venue, v.address venue_address, v.city, v.state region, v.country`;
export const EVENT_FROM = sql`events e left join event_admin a on a.event_wp_id = e.wp_id left join event_organizers o on o.id = a.organizer_id left join venues v on v.wp_id = e.venue_wp_id`;

export type Ev = {
  wp_id: number; title: string; path: string; status: string; starts_at: string | null; ends_at: string | null; start_local: string | null; timezone: string | null; all_day: boolean;
  website: string; description_html: string; image_url: string | null; modified_at: string | null; publication: string; lifecycle: string; ticketing_mode: string; sales_state: string;
  external_url: string; capacity: number | null; sales_opens_at: string | null; sales_closes_at: string | null; category: string; online: boolean; online_url: string; accessibility: string;
  cancellation_policy: string; policy_version: number; organizer_id: number | null; organizer: string | null; listing_fee_state: string; listing_fee_payment: number | null; source: string;
  source_url: string; fetched_at: string | null; import_batch: number | null; original_starts_at: string | null; original_ends_at: string | null; status_reason: string; image_rights: string;
  link_status: string; curated: string[]; version: number; venue: string | null; venue_address: string | null; city: string | null; region: string | null; country: string | null;
};

/** Ensures an overlay row exists (events imported after db/170 ran get one on first touch). */
export async function ensureAdmin(wp: number) {
  await sql`insert into event_admin (event_wp_id, publication, ticketing_mode, external_url, original_starts_at, original_ends_at)
    select wp_id, case status when 'publish' then 'published' when 'trash' then 'archived' else 'in_review' end, case when website <> '' then 'external' else 'none' end, website, starts_at, ends_at
    from events where wp_id = ${wp} on conflict (event_wp_id) do nothing`;
}

const isUrl = (u: string) => /^https:\/\/[^\s/$.?#].[^\s]*$/i.test(u);

/** Validation per ticketing mode. External events never need a native checkout; native/RSVP events need capacity and inventory. */
export function modeProblems(mode: string, f: { external_url: string; capacity: number | null; online: boolean; online_url: string }, typeCount: number) {
  const out: string[] = [];
  if (mode === "external" && !isUrl(f.external_url)) out.push("an external ticket link starting with https://");
  if (mode === "rsvp" && !f.capacity) out.push("an RSVP capacity");
  if (mode === "native" && typeCount === 0) out.push("at least one ticket type (add it in the Tickets tab after saving)");
  if (f.online && f.online_url && !isUrl(f.online_url)) out.push("an online-event link starting with https://");
  return out;
}

/** Tells ticket holders about a reschedule or cancellation. One message per order per change, so a retry never sends twice. */
export async function notifyHolders(staff: Staff, wp: number, changeId: number, subject: string, body: string) {
  const orders = (await sql`select id, buyer_user_id, buyer_email from ticket_orders where event_wp_id = ${wp} and state = 'confirmed' and buyer_email <> ''`) as { id: number; buyer_user_id: string | null; buyer_email: string }[];
  let n = 0;
  for (const o of orders) {
    await queueMessage(staff, { toUserId: o.buyer_user_id, toAddress: o.buyer_email, subject, body, objectType: "ticket_order", objectId: String(o.id), key: `event-change:${changeId}:order:${o.id}` });
    n++;
  }
  await sql`update event_changes set notified = ${n} where id = ${changeId}`;
  return n;
}

export async function logEvent(staff: Staff, wp: number | string, action: string, extra: { reason?: string; before?: unknown; after?: unknown } = {}) {
  await audit(staff, { action, type: "event", id: String(wp), ...extra });
}

/** Can this staff member manage tickets for this event? Global capability, or a scoped organizer role on its organizer. */
export async function organizerRole(staffId: string, wp: number) {
  const [r] = (await sql`select t.role from event_admin a join event_organizer_team t on t.organizer_id = a.organizer_id where a.event_wp_id = ${wp} and t.user_id = ${staffId}`) as { role: string }[];
  return r?.role ?? null;
}

/**
 * Review decision on an event submission, shared by Events & Tickets and the Approval Inbox. Approval publishes only
 * when the listing fee is settled (paid, waived or not required) and the ticketing setup is valid; it never touches
 * ticket sales. Rejecting a submission whose fee was paid marks the fee "refund due", which shows in the Refunds tab.
 */
export async function applyEventDecision(staff: Staff, wp: string, decision: string, reason: string): Promise<{ ok: true; before: unknown; after: unknown; note: string } | { ok: false; why: string }> {
  await ensureAdmin(Number(wp));
  const [e] = (await sql`select ${EVENT_COLS}, (select count(*)::int from ticket_types t where t.event_wp_id = e.wp_id and t.active) types from ${EVENT_FROM} where e.wp_id = ${wp}`) as (Ev & { types: number })[];
  if (!e) return { ok: false, why: "That event no longer exists." };
  const before = { publication: e.publication, listing_fee_state: e.listing_fee_state };
  let pub = e.publication; let fee = e.listing_fee_state; let note = "";
  if (decision === "approve") {
    if (!["not_required", "paid", "waived"].includes(fee)) return { ok: false, why: "The listing fee isn't paid. Wait for payment or waive it (with a reason) before approving." };
    const probs = modeProblems(e.ticketing_mode, e, e.types);
    if (probs.length) return { ok: false, why: `Before publishing, add ${probs.join(", ")}.` };
    pub = "published";
  } else if (decision === "changes") pub = "changes_requested";
  else if (decision === "reject") { pub = "archived"; if (fee === "paid") { fee = "refund_due"; note = " The listing fee was paid, so a fee refund is now due (see Refunds)."; } }
  else if (decision === "reopen") pub = "in_review";
  else return { ok: false, why: "Unknown decision." };
  await sql`update event_admin set publication = ${pub}, listing_fee_state = ${fee}, status_reason = ${reason}, version = version + 1, updated_by = ${staff.id}, updated_at = now() where event_wp_id = ${wp}`;
  await sql`update events set status = ${pub === "published" ? "publish" : pub === "archived" ? "trash" : "draft"}, modified_at = now() where wp_id = ${wp}`;
  return { ok: true, before, after: { publication: pub, listing_fee_state: fee }, note };
}

/** Columns an event import file can map. Required ones are marked; everything else is optional. */
export const EVENT_IMPORT_FIELDS: { key: string; label: string; aliases: string[]; required?: boolean }[] = [
  { key: "title", label: "Event title", aliases: ["title", "name", "eventname", "event"], required: true },
  { key: "start", label: "Start (date and time, venue local)", aliases: ["start", "startdate", "starts", "date", "startdatetime"], required: true },
  { key: "end", label: "End", aliases: ["end", "enddate", "ends", "enddatetime"] },
  { key: "timezone", label: "Time zone (IANA)", aliases: ["timezone", "tz", "zone"] },
  { key: "venue", label: "Venue name", aliases: ["venue", "venuename", "location"] },
  { key: "city", label: "City", aliases: ["city", "town"] },
  { key: "country", label: "Country", aliases: ["country"] },
  { key: "ticket_url", label: "Ticket link (external)", aliases: ["ticketurl", "tickets", "ticketlink", "website", "url"] },
  { key: "source_url", label: "Source page (for matching updates)", aliases: ["sourceurl", "source", "link", "permalink"] },
  { key: "description", label: "Description", aliases: ["description", "details", "about", "summary"] },
  { key: "category", label: "Category", aliases: ["category", "type", "genre"] },
  { key: "image", label: "Image link", aliases: ["image", "imageurl", "photo", "poster", "flyer"] },
  { key: "image_rights", label: "Image rights (organizer / licensed / illustrative)", aliases: ["imagerights", "imagelicense", "rights"] },
  { key: "online", label: "Online (yes/no)", aliases: ["online", "virtual"] },
  { key: "status", label: "Status (cancelled / postponed)", aliases: ["status", "eventstatus"] },
];
