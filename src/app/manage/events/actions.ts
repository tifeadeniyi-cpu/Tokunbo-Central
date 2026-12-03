"use server";
import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { sql } from "@/lib/db";
import { assertCap, can } from "@/lib/admin/permissions";
import { addNote } from "@/lib/admin/audit";
import { queueMessage, outboxSummary } from "@/lib/admin/outbox";
import { slugify } from "@/lib/admin/content";
import { done, text } from "@/lib/admin/work";
import { zonedToUtc, isZone } from "@/lib/admin/tz";
import { BASE, EVENT_COLS, EVENT_FROM, type Ev, ensureAdmin, modeProblems, notifyHolders, logEvent, applyEventDecision, organizerRole } from "@/lib/admin/events";

const touch = () => { revalidatePath(BASE); revalidatePath("/events/"); };
const num = (v: FormDataEntryValue | null) => (v === null || String(v).trim() === "" ? null : Number(v));
const wpOf = (form: FormData) => { const v = String(form.get("event") ?? ""); return /^\d{1,12}$/.test(v) ? Number(v) : null; };
const isHttps = (u: string) => /^https:\/\/[^\s/$.?#].[^\s]*$/i.test(u);

async function load(wp: number) {
  await ensureAdmin(wp);
  const [e] = (await sql`select ${EVENT_COLS}, (select count(*)::int from ticket_types t where t.event_wp_id = e.wp_id and t.active) types,
      (select count(*)::int from tickets k where k.event_wp_id = e.wp_id and k.status = 'valid') valid_tickets
    from ${EVENT_FROM} where e.wp_id = ${wp}`) as (Ev & { types: number; valid_tickets: number })[];
  return e ?? null;
}

/** Create or edit an event. Dates of a published event change only through Reschedule, so holders are told. */
export async function saveEvent(form: FormData) {
  const staff = await assertCap("events.edit");
  const wp = wpOf(form);
  const cur = wp ? await load(wp) : null;
  if (wp && !cur) done(form, BASE, "That event no longer exists.", "err");
  if (cur && Number(form.get("version")) !== cur.version) done(form, BASE, "Someone else changed this event since you opened it. Reload and try again.", "err");
  const title = text(form, "title", 200);
  const description = text(form, "description", 20000);
  const tz = String(form.get("timezone") ?? "");
  const mode = String(form.get("ticketing_mode") ?? "none");
  const f = {
    category: text(form, "category", 80), external_url: text(form, "external_url", 500), capacity: num(form.get("capacity")),
    online: form.get("online") === "on", online_url: text(form, "online_url", 500), accessibility: text(form, "accessibility", 2000),
    cancellation_policy: text(form, "cancellation_policy", 2000), image_url: text(form, "image_url", 500), image_rights: String(form.get("image_rights") ?? "unknown"),
    organizer_id: num(form.get("organizer_id")), venue_id: num(form.get("venue_id")),
  };
  const errs: string[] = [];
  if (title.length < 3) errs.push("a title");
  if (description.length < 20) errs.push("a description (20+ characters)");
  if (!isZone(tz)) errs.push("the event's time zone");
  if (!["native", "rsvp", "external", "none"].includes(mode)) errs.push("a ticketing mode");
  if (!["unknown", "organizer", "licensed", "own", "illustrative"].includes(f.image_rights)) errs.push("image rights");
  if (f.image_url && !isHttps(f.image_url)) errs.push("an image link starting with https://");
  if (f.capacity !== null && !(Number.isInteger(f.capacity) && f.capacity > 0 && f.capacity <= 1_000_000)) errs.push("a whole-number capacity");
  const datesLocked = Boolean(cur && cur.publication === "published");
  const start = datesLocked ? null : zonedToUtc(String(form.get("starts_local") ?? ""), tz);
  const end = datesLocked ? null : zonedToUtc(String(form.get("ends_local") ?? ""), tz);
  if (!datesLocked && !start) errs.push("a start date and time");
  if (start && end && end <= start) errs.push("an end after the start");
  errs.push(...modeProblems(mode, f, cur?.types ?? 0).filter((p) => !(mode === "native" && !cur && p.startsWith("at least one ticket type"))));
  if (errs.length) done(form, BASE, `Add ${errs.join(", ")}.`, "err");
  if (!f.online && !f.venue_id) done(form, BASE, "Choose a venue, or mark the event as online.", "err");

  // Changing ticketing mode once tickets exist needs an impact review: the count is shown in the form, and a reason is required.
  if (cur && cur.ticketing_mode !== mode && cur.valid_tickets > 0) {
    if (form.get("confirm_mode") !== "on" || text(form, "mode_reason", 500).length < 5) done(form, BASE, `This event has ${cur.valid_tickets} valid tickets. Tick the impact confirmation and give a reason to change its ticketing mode. Existing tickets stay valid.`, "err");
    if (cur.ticketing_mode === "native" && mode === "external") done(form, BASE, "Native tickets have been issued. Close sales instead of switching to an external link, so existing holders keep a clear record.", "err");
  }

  const startLocal = start ? new Intl.DateTimeFormat("en-US", { timeZone: tz, dateStyle: "medium", timeStyle: "short" }).format(start) : null;
  if (!cur) {
    const [seq] = (await sql`select nextval('new_event_wp_id')::bigint id`) as { id: number }[];
    const id = seq!.id;
    let slug = slugify(title);
    if (((await sql`select 1 from events where path = ${`/events/${slug}/`}`) as unknown[]).length) slug = `${slug}-${String(id).slice(-4)}`;
    await sql`insert into events (wp_id, slug, path, status, title, description_html, starts_at, ends_at, start_local, timezone, website, venue_wp_id, image_url, published_at, modified_at)
      values (${id}, ${slug}, ${`/events/${slug}/`}, 'draft', ${title}, ${description}, ${start!.toISOString()}, ${end ? end.toISOString() : null}, ${startLocal}, ${tz},
        ${mode === "external" ? f.external_url : ""}, ${f.online ? null : f.venue_id}, ${f.image_url || null}, null, now())`;
    await sql`insert into event_admin (event_wp_id, publication, ticketing_mode, sales_state, external_url, capacity, category, online, online_url, accessibility, cancellation_policy,
        organizer_id, source, image_rights, original_starts_at, original_ends_at, updated_by)
      values (${id}, 'draft', ${mode}, ${mode === "native" || mode === "rsvp" ? "not_open" : "not_applicable"}, ${f.external_url}, ${f.capacity}, ${f.category}, ${f.online}, ${f.online_url},
        ${f.accessibility}, ${f.cancellation_policy}, ${f.organizer_id}, 'admin', ${f.image_rights}, ${start!.toISOString()}, ${end ? end.toISOString() : null}, ${staff.id})`;
    await logEvent(staff, id, "event.create", { after: { title, mode } });
    touch();
    form.set("return", `${BASE}?open=${id}`);
    done(form, BASE, `Event #${id} created as a draft.${mode === "native" ? " Add ticket types in the Tickets tab before submitting it for review." : " Submit it for review when it's ready."}`);
  }
  const c = cur!;
  const changed = ["title", "description", "category", "external_url", "capacity", "online", "online_url", "accessibility", "cancellation_policy", "image_url", "image_rights", "organizer_id", "venue_id", "ticketing_mode"]
    .filter((k) => {
      const now = k === "title" ? title : k === "description" ? description : k === "ticketing_mode" ? mode : (f as Record<string, unknown>)[k];
      const was = k === "description" ? c.description_html : k === "image_url" ? c.image_url ?? "" : k === "venue_id" ? null : (c as unknown as Record<string, unknown>)[k];
      return k !== "venue_id" && String(now ?? "") !== String(was ?? "");
    });
  await sql`update events set title = ${title}, description_html = ${description}, website = ${mode === "external" ? f.external_url : ""}, image_url = ${f.image_url || null},
      venue_wp_id = case when ${f.online} then null else coalesce(${f.venue_id}, venue_wp_id) end,
      starts_at = coalesce(${start ? start.toISOString() : null}::timestamptz, starts_at), ends_at = case when ${datesLocked} then ends_at else ${end ? end.toISOString() : null}::timestamptz end,
      start_local = coalesce(${startLocal}, start_local), timezone = ${tz}, modified_at = now() where wp_id = ${c.wp_id}`;
  await sql`update event_admin set ticketing_mode = ${mode}, external_url = ${f.external_url}, capacity = ${f.capacity}, category = ${f.category}, online = ${f.online}, online_url = ${f.online_url},
      accessibility = ${f.accessibility}, cancellation_policy = ${f.cancellation_policy}, policy_version = policy_version + case when cancellation_policy <> ${f.cancellation_policy} then 1 else 0 end,
      organizer_id = ${f.organizer_id}, image_rights = ${f.image_rights}, curated = (select array(select distinct unnest(curated || ${changed}::text[]))),
      sales_state = case when ${mode} in ('native','rsvp') and sales_state = 'not_applicable' then 'not_open' when ${mode} in ('external','none') then 'not_applicable' else sales_state end,
      original_starts_at = coalesce(original_starts_at, ${start ? start.toISOString() : null}::timestamptz),
      version = version + 1, updated_by = ${staff.id}, updated_at = now() where event_wp_id = ${c.wp_id}`;
  if (c.ticketing_mode !== mode) await sql`insert into event_changes (event_wp_id, kind, from_value, to_value, reason, created_by) values (${c.wp_id}, 'mode_change', ${JSON.stringify({ mode: c.ticketing_mode })}, ${JSON.stringify({ mode })}, ${text(form, "mode_reason", 500) || "Set before sales"}, ${staff.id})`;
  await logEvent(staff, c.wp_id, "event.edit", { after: { changed } });
  touch();
  form.set("return", `${BASE}?open=${c.wp_id}`);
  done(form, BASE, changed.length ? `Saved (${changed.join(", ").replace(/_/g, " ")}).` : "Saved. Nothing changed.");
}

/** Publication: submit, publish, request changes, archive, restore. Lifecycle and sales are separate actions. */
export async function setPublication(form: FormData) {
  const wp = wpOf(form);
  const op = String(form.get("op") ?? "");
  const staff = await assertCap(op === "submit" ? "events.edit" : "events.publish");
  if (!wp) done(form, BASE, "Unknown event.", "err");
  const reason = text(form, "reason", 1000);
  if (op === "submit") {
    const e = await load(wp);
    if (!e || !["draft", "changes_requested"].includes(e.publication)) done(form, BASE, "Only drafts or events with requested changes can be submitted.", "err");
    const probs = modeProblems(e.ticketing_mode, e, e.types);
    if (probs.length) done(form, BASE, `Before submitting, add ${probs.join(", ")}.`, "err");
    await sql`update event_admin set publication = 'in_review', version = version + 1, updated_by = ${staff.id}, updated_at = now() where event_wp_id = ${wp}`;
    await logEvent(staff, wp, "event.submit");
    touch();
    done(form, BASE, "Submitted. It's in the Approval Inbox for review.");
  }
  if (op === "archive" || op === "restore") {
    if (reason.length < 3) done(form, BASE, "Give a reason. It's kept in the event's history.", "err");
    const pub = op === "archive" ? "archived" : "in_review";
    await sql`update event_admin set publication = ${pub}, status_reason = ${reason}, version = version + 1, updated_by = ${staff.id}, updated_at = now() where event_wp_id = ${wp}`;
    await sql`update events set status = ${op === "archive" ? "trash" : "draft"}, modified_at = now() where wp_id = ${wp}`;
    await logEvent(staff, wp, `event.${op}`, { reason });
    touch();
    done(form, BASE, op === "archive" ? "Archived. It's off the public site; tickets already issued stay valid." : "Restored to review.");
  }
  const decision = { publish: "approve", changes: "changes", reject: "reject" }[op];
  if (!decision) done(form, BASE, "Unknown action.", "err");
  if (decision !== "approve" && reason.length < 3) done(form, BASE, "Give a reason. It's shared with the organizer.", "err");
  const r = await applyEventDecision(staff, String(wp), decision, reason);
  if (!r.ok) done(form, BASE, r.why, "err");
  await logEvent(staff, wp, `event.${op}`, { reason, before: r.before, after: r.after });
  touch();
  done(form, BASE, `${op === "publish" ? "Published" : op === "changes" ? "Changes requested" : "Rejected"}.${r.note}`);
}

/**
 * Lifecycle: reschedule, postpone, cancel, restore; plus open/close sales. Original dates are kept, the reason is
 * recorded, ticket holders get one message per change, and cancelling stops sales and opens refund requests for
 * paid orders (Finance approves and records them; nothing is refunded automatically).
 */
export async function changeLifecycle(form: FormData) {
  const staff = await assertCap("events.publish");
  const wp = wpOf(form);
  const op = String(form.get("op") ?? "");
  if (!wp) done(form, BASE, "Unknown event.", "err");
  const e = await load(wp);
  if (!e) done(form, BASE, "Unknown event.", "err");
  const reason = text(form, "reason", 1000);
  if (reason.length < 5) done(form, BASE, "Give a reason (5+ characters). It's recorded and used in the message to ticket holders.", "err");
  const notify = form.get("notify") === "on";
  const label = e.title.replace(/<[^>]+>/g, "");
  if (op === "open_sales" || op === "close_sales") {
    if (!["native", "rsvp"].includes(e.ticketing_mode)) done(form, BASE, "Sales only apply to native tickets or RSVPs.", "err");
    if (op === "open_sales" && (e.lifecycle === "cancelled" || e.publication !== "published")) done(form, BASE, "Only a published, not-cancelled event can go on sale.", "err");
    if (op === "open_sales" && e.types === 0) done(form, BASE, "Add a ticket type first.", "err");
    await sql`update event_admin set sales_state = ${op === "open_sales" ? "on_sale" : "closed"}, version = version + 1, updated_by = ${staff.id}, updated_at = now() where event_wp_id = ${wp}`;
    await sql`insert into event_changes (event_wp_id, kind, reason, created_by) values (${wp}, ${op}, ${reason}, ${staff.id})`;
    await logEvent(staff, wp, `event.${op}`, { reason });
    touch();
    done(form, BASE, op === "open_sales" ? "Sales are open." : "Sales closed. Issued tickets stay valid.");
  }
  if (op === "reschedule") {
    const tz = e.timezone && isZone(e.timezone) ? e.timezone : "UTC";
    const start = zonedToUtc(String(form.get("starts_local") ?? ""), tz);
    const end = zonedToUtc(String(form.get("ends_local") ?? ""), tz);
    if (!start) done(form, BASE, `Enter the new start date and time (${tz}).`, "err");
    if (end && end <= start) done(form, BASE, "The end must be after the start.", "err");
    const [ch] = (await sql`insert into event_changes (event_wp_id, kind, from_value, to_value, reason, created_by)
      values (${wp}, 'reschedule', ${JSON.stringify({ starts_at: e.starts_at, ends_at: e.ends_at })}, ${JSON.stringify({ starts_at: start.toISOString(), ends_at: end?.toISOString() ?? null })}, ${reason}, ${staff.id}) returning id`) as { id: number }[];
    await sql`update events set starts_at = ${start.toISOString()}, ends_at = ${end ? end.toISOString() : null}, start_local = ${new Intl.DateTimeFormat("en-US", { timeZone: tz, dateStyle: "medium", timeStyle: "short" }).format(start)}, modified_at = now() where wp_id = ${wp}`;
    await sql`update event_admin set lifecycle = 'rescheduled', original_starts_at = coalesce(original_starts_at, ${e.starts_at}::timestamptz), original_ends_at = coalesce(original_ends_at, ${e.ends_at}::timestamptz),
      status_reason = ${reason}, version = version + 1, updated_by = ${staff.id}, updated_at = now() where event_wp_id = ${wp}`;
    const n = notify ? await notifyHolders(staff, wp, ch!.id, `New date: ${label}`, `${label} has moved to ${new Intl.DateTimeFormat("en-US", { timeZone: tz, dateStyle: "full", timeStyle: "short" }).format(start)} (${tz}).\n\nReason: ${reason}\n\nYour ticket stays valid for the new date.`) : 0;
    await logEvent(staff, wp, "event.reschedule", { reason, before: { starts_at: e.starts_at }, after: { starts_at: start.toISOString() } });
    touch();
    done(form, BASE, `Rescheduled. Original date kept in the history.${notify ? ` ${n} ticket holder message${n === 1 ? "" : "s"} saved to the outbox.` : " Holders were not notified."}`);
  }
  if (op === "postpone" || op === "cancel" || op === "restore") {
    if (op === "cancel" && form.get("confirm") !== "on") done(form, BASE, "Tick the confirmation to cancel the event.", "err");
    const lifecycle = op === "postpone" ? "postponed" : op === "cancel" ? "cancelled" : "scheduled";
    const [ch] = (await sql`insert into event_changes (event_wp_id, kind, from_value, to_value, reason, created_by) values (${wp}, ${op}, ${JSON.stringify({ lifecycle: e.lifecycle })}, ${JSON.stringify({ lifecycle })}, ${reason}, ${staff.id}) returning id`) as { id: number }[];
    await sql`update event_admin set lifecycle = ${lifecycle}, sales_state = case when ${op} in ('postpone','cancel') and ticketing_mode in ('native','rsvp') then ${op === "cancel" ? "closed" : "paused"} else sales_state end,
      status_reason = ${reason}, version = version + 1, updated_by = ${staff.id}, updated_at = now() where event_wp_id = ${wp}`;
    let refunds = 0;
    if (op === "cancel") {
      const r = (await sql`insert into event_refunds (order_id, amount_minor, currency, reason, policy_version, requested_by)
        select o.id, o.total_minor, o.currency, ${`Event cancelled: ${reason}`}, ${e.policy_version}, ${staff.id} from ticket_orders o
        where o.event_wp_id = ${wp} and o.state = 'confirmed' and o.kind = 'paid' and o.payment_state = 'paid' and o.total_minor > 0
        on conflict do nothing returning order_id`) as { order_id: number }[];
      refunds = r.length;
      if (refunds) await sql`update ticket_orders set refund_state = 'requested' where id = any(${r.map((x) => x.order_id)}::bigint[]) and refund_state = 'none'`;
    }
    const n = notify && op !== "restore" ? await notifyHolders(staff, wp, ch!.id, `${op === "cancel" ? "Cancelled" : "Postponed"}: ${label}`, `${label} has been ${op === "cancel" ? "cancelled" : "postponed"}.\n\nReason: ${reason}\n\n${op === "cancel" ? "If you paid for tickets, a refund is being processed under the event's refund policy." : "Your ticket stays valid. We'll tell you the new date."}`) : 0;
    await logEvent(staff, wp, `event.${op}`, { reason, after: { lifecycle, refunds } });
    touch();
    done(form, BASE, `${op === "cancel" ? "Cancelled. Sales are closed" : op === "postpone" ? "Postponed. Sales are paused" : "Restored to scheduled"}.${refunds ? ` ${refunds} refund request${refunds === 1 ? "" : "s"} opened for Finance.` : ""}${notify && op !== "restore" ? ` ${n} holder message${n === 1 ? "" : "s"} saved to the outbox.` : ""}`);
  }
  done(form, BASE, "Unknown action.", "err");
}

export async function setListingFee(form: FormData) {
  const staff = await assertCap("events.publish");
  const wp = wpOf(form);
  const state = String(form.get("state") ?? "");
  const reason = text(form, "reason", 500);
  if (!wp || !["not_required", "unpaid", "waived", "refunded"].includes(state)) done(form, BASE, "Unknown change.", "err");
  if (state === "waived" && !can(staff, "finance.refund") && !can(staff, "plans.manage")) done(form, BASE, "Waiving a fee needs a Finance permission.", "err");
  if (reason.length < 5) done(form, BASE, "Give a reason. Fee changes are audited.", "err");
  if (state === "refunded" && !can(staff, "finance.refund")) done(form, BASE, "Only Finance can record a fee refund (after it's made in Stripe).", "err");
  await ensureAdmin(wp);
  const [b] = (await sql`select listing_fee_state from event_admin where event_wp_id = ${wp}`) as { listing_fee_state: string }[];
  await sql`update event_admin set listing_fee_state = ${state}, version = version + 1, updated_by = ${staff.id}, updated_at = now() where event_wp_id = ${wp}`;
  await logEvent(staff, wp, "event.listing_fee", { reason, before: b, after: { listing_fee_state: state } });
  touch();
  done(form, BASE, "Listing fee status updated. Paid status comes only from a recorded payment.");
}

// ---------- Ticket inventory and orders ----------

export async function saveTicketType(form: FormData) {
  const staff = await assertCap("tickets.manage");
  const wp = wpOf(form);
  if (!wp) done(form, BASE, "Unknown event.", "err");
  const id = num(form.get("type"));
  const name = text(form, "name", 120);
  const kind = String(form.get("kind") ?? "paid");
  const price = Math.round(Number(form.get("price") ?? 0) * 100);
  const qty = Number(form.get("quantity"));
  const limit = Number(form.get("per_order_limit") || 10);
  const currency = String(form.get("currency") ?? "usd").toLowerCase();
  const tz = String(form.get("tz") ?? "UTC");
  const at = (k: string) => (String(form.get(k) ?? "") ? zonedToUtc(String(form.get(k)), isZone(tz) ? tz : "UTC")?.toISOString() ?? null : null);
  if (name.length < 2) done(form, BASE, "Name the ticket type.", "err");
  if (!["paid", "free", "complimentary"].includes(kind)) done(form, BASE, "Choose paid, free or complimentary.", "err");
  if (kind === "paid" && !(price > 0)) done(form, BASE, "A paid ticket needs a price above zero.", "err");
  if (!/^[a-z]{3}$/.test(currency)) done(form, BASE, "Use a three-letter currency code.", "err");
  if (!(Number.isInteger(qty) && qty > 0 && qty <= 100000)) done(form, BASE, "Quantity must be a whole number above zero.", "err");
  if (!(Number.isInteger(limit) && limit >= 1 && limit <= 100)) done(form, BASE, "Per-order limit must be 1 to 100.", "err");
  const price_minor = kind === "paid" ? price : 0;
  if (id) {
    const [inv] = (await sql`select sold + rsvps + comps + held used from ticket_inventory where ticket_type_id = ${id}`) as { used: number }[];
    if (inv && qty < inv.used) done(form, BASE, `Quantity can't go below the ${inv.used} already sold, reserved or issued.`, "err");
    const [t] = (await sql`select price_minor, currency, version from ticket_types where id = ${id} and event_wp_id = ${wp}`) as { price_minor: number; currency: string; version: number }[];
    if (!t) done(form, BASE, "Unknown ticket type.", "err");
    if (Number(form.get("version")) !== t.version) done(form, BASE, "This ticket type changed since you opened it. Reload and try again.", "err");
    if (inv && inv.used > 0 && (t.price_minor !== price_minor || t.currency !== currency)) done(form, BASE, "Tickets have been issued at the current price. Add a new ticket type for a new price; past orders keep what they paid.", "err");
    await sql`update ticket_types set name = ${name}, kind = ${kind}, price_minor = ${price_minor}, currency = ${currency}, quantity = ${qty}, per_order_limit = ${limit},
      sales_opens_at = ${at("opens")}, sales_closes_at = ${at("closes")}, valid_from = ${at("valid_from")}, valid_until = ${at("valid_until")}, fee_mode = ${String(form.get("fee_mode") ?? "absorb")},
      restrictions = ${text(form, "restrictions", 500)}, active = ${form.get("active") === "on"}, version = version + 1 where id = ${id}`;
  } else {
    await ensureAdmin(wp);
    await sql`insert into ticket_types (event_wp_id, name, kind, price_minor, currency, quantity, per_order_limit, sales_opens_at, sales_closes_at, valid_from, valid_until, fee_mode, restrictions)
      values (${wp}, ${name}, ${kind}, ${price_minor}, ${currency}, ${qty}, ${limit}, ${at("opens")}, ${at("closes")}, ${at("valid_from")}, ${at("valid_until")}, ${String(form.get("fee_mode") ?? "absorb")}, ${text(form, "restrictions", 500)})`;
  }
  await logEvent(staff, wp, id ? "tickets.type_edit" : "tickets.type_add", { after: { name, kind, price_minor, currency, qty } });
  touch();
  done(form, BASE, "Ticket type saved.");
}

/**
 * Issues complimentary tickets or RSVPs from the admin. Goes through the same reservation and confirmation as a sale,
 * so capacity is respected and a double click can't issue twice (the form carries a one-time key).
 */
export async function issueTickets(form: FormData) {
  const staff = await assertCap("tickets.manage");
  const wp = wpOf(form);
  const type = num(form.get("type"));
  const qty = Number(form.get("qty") ?? 1);
  const name = text(form, "holder", 120);
  const email = text(form, "email", 200).toLowerCase();
  const nonce = String(form.get("nonce") ?? "");
  if (!wp || !type) done(form, BASE, "Choose a ticket type.", "err");
  if (name.length < 2) done(form, BASE, "Enter the attendee's name.", "err");
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) done(form, BASE, "That email isn't valid.", "err");
  if (!/^[0-9a-f-]{36}$/.test(nonce)) done(form, BASE, "Reload the page and try again.", "err");
  const [t] = (await sql`select kind from ticket_types where id = ${type} and event_wp_id = ${wp}`) as { kind: string }[];
  if (!t) done(form, BASE, "Unknown ticket type.", "err");
  if (t.kind === "paid") done(form, BASE, "Paid tickets are sold through checkout. Use a complimentary or free ticket type to issue tickets here.", "err");
  const kind = t.kind === "free" ? "rsvp" : "complimentary";
  let order: number;
  try {
    const [o] = (await sql`select tickets_reserve(${wp}, ${type}, ${qty}, ${`admin:${nonce}`}, ${kind}, null, ${name}, ${email}, 15, ${staff.id}) id`) as { id: number }[];
    order = o!.id;
    await sql`select tickets_confirm(${order}, 'admin', null)`;
  } catch (e) {
    done(form, BASE, (e as Error).message.replace(/^.*?ERROR:\s*/, ""), "err");
  }
  await logEvent(staff, wp, "tickets.issue", { after: { order, kind, qty } });
  touch();
  form.set("return", `${BASE}?tab=orders&open=${order}`);
  done(form, BASE, `Issued ${qty} ${kind === "rsvp" ? "RSVP" : "complimentary ticket"}${qty === 1 ? "" : "s"} (order #${order}). No email was sent; use Resend confirmation if the attendee should get one.`);
}

export async function expireReservations(form: FormData) {
  const staff = await assertCap("tickets.manage");
  const [r] = (await sql`select tickets_expire() n`) as { n: number }[];
  await logEvent(staff, "all", "tickets.expire_run", { after: { released: r!.n } });
  touch();
  done(form, BASE, `${r!.n} expired reservation${r!.n === 1 ? "" : "s"} released back to inventory.`);
}

/** Sends (or re-sends) an order confirmation. A failed email never changes the tickets' validity. */
export async function resendConfirmation(form: FormData) {
  const staff = await assertCap("attendees.view");
  const id = num(form.get("order"));
  const [o] = (await sql`select o.*, e.title from ticket_orders o join events e on e.wp_id = o.event_wp_id where o.id = ${id}`) as { id: number; buyer_user_id: string | null; buyer_email: string; buyer_name: string; state: string; title: string; event_wp_id: number }[];
  if (!o) done(form, BASE, "Unknown order.", "err");
  if (o.state !== "confirmed") done(form, BASE, "Only confirmed orders have tickets to send.", "err");
  if (!o.buyer_email) done(form, BASE, "This order has no email address. Correct the delivery details first.", "err");
  const n = (await sql`select count(*)::int n from tickets where order_id = ${o.id} and status = 'valid'`) as { n: number }[];
  const r = await queueMessage(staff, { toUserId: o.buyer_user_id, toAddress: o.buyer_email, subject: `Your tickets: ${o.title.replace(/<[^>]+>/g, "")}`,
    body: `Hi ${o.buyer_name || "there"},\n\nYou have ${n[0]!.n} valid ticket${n[0]!.n === 1 ? "" : "s"} for ${o.title.replace(/<[^>]+>/g, "")} (order #${o.id}). Show your ticket code at the door.`,
    objectType: "ticket_order", objectId: String(o.id), key: `ticket-confirm:${o.id}:${String(form.get("nonce") ?? randomUUID())}` });
  await sql`update ticket_orders set delivery_state = ${r.status === "sent" ? "sent" : r.status === "failed" ? "failed" : r.status === "queued" ? "queued" : "not_sent"} where id = ${o.id}`;
  await logEvent(staff, o.event_wp_id, "tickets.resend", { after: { order: o.id, outbox: r.id, status: r.status } });
  touch();
  done(form, BASE, `${outboxSummary(r)} The tickets stay valid either way.`);
}

/** Corrects the delivery address on an order (audited; the old address is not logged in full). */
export async function correctDelivery(form: FormData) {
  const staff = await assertCap("attendees.view");
  const id = num(form.get("order"));
  const email = text(form, "email", 200).toLowerCase();
  const reason = text(form, "reason", 500);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) done(form, BASE, "Enter a valid email.", "err");
  if (reason.length < 5) done(form, BASE, "Say how the correct address was confirmed (for example, the buyer replied from it).", "err");
  const [o] = (await sql`select buyer_email, event_wp_id from ticket_orders where id = ${id}`) as { buyer_email: string; event_wp_id: number }[];
  if (!o) done(form, BASE, "Unknown order.", "err");
  await sql`update ticket_orders set buyer_email = ${email}, delivery_state = 'not_sent' where id = ${id}`;
  await logEvent(staff, o.event_wp_id, "tickets.delivery_corrected", { reason, before: { email: o.buyer_email.replace(/^(.{2})[^@]*/, "$1***") }, after: { order: id, email: email.replace(/^(.{2})[^@]*/, "$1***") } });
  touch();
  done(form, BASE, "Delivery address corrected. Use Resend confirmation to send the tickets.");
}

export async function requestRefund(form: FormData) {
  const staff = await assertCap("attendees.view");
  const id = num(form.get("order"));
  const reason = text(form, "reason", 1000);
  const amount = Math.round(Number(form.get("amount") ?? 0) * 100);
  const [o] = (await sql`select o.*, a.policy_version from ticket_orders o left join event_admin a on a.event_wp_id = o.event_wp_id where o.id = ${id}`) as { id: number; kind: string; payment_state: string; total_minor: number; currency: string; event_wp_id: number; policy_version: number | null }[];
  if (!o) done(form, BASE, "Unknown order.", "err");
  if (o.kind !== "paid" || o.payment_state !== "paid") done(form, BASE, "Only paid orders can be refunded.", "err");
  if (!(amount > 0 && amount <= o.total_minor)) done(form, BASE, "Enter an amount up to the order total.", "err");
  if (reason.length < 5) done(form, BASE, "Give a reason and the policy it falls under.", "err");
  try {
    await sql`insert into event_refunds (order_id, amount_minor, currency, reason, policy_version, requested_by) values (${o.id}, ${amount}, ${o.currency}, ${reason}, ${o.policy_version ?? 1}, ${staff.id})`;
  } catch { done(form, BASE, "This order already has an open refund request.", "err"); }
  await sql`update ticket_orders set refund_state = 'requested' where id = ${o.id}`;
  await logEvent(staff, o.event_wp_id, "tickets.refund_requested", { reason, after: { order: o.id, amount } });
  touch();
  done(form, BASE, "Refund requested. Finance approves it, makes it in Stripe and records the refund id here.");
}

/** Finance decision on a ticket refund. Recording needs the Stripe refund id; tickets are voided only when it's recorded. */
export async function decideRefund(form: FormData) {
  const staff = await assertCap("finance.refund");
  const id = num(form.get("refund"));
  const op = String(form.get("op") ?? "");
  const [r] = (await sql`select r.*, o.event_wp_id, o.total_minor from event_refunds r join ticket_orders o on o.id = r.order_id where r.id = ${id}`) as { id: number; order_id: number; status: string; amount_minor: number; total_minor: number; event_wp_id: number; requested_by: string | null }[];
  if (!r) done(form, BASE, "Unknown refund.", "err");
  if (op === "approve" || op === "reject") {
    if (r.status !== "requested") done(form, BASE, "Only requested refunds can be approved or rejected.", "err");
    if (op === "approve" && r.requested_by === staff.id) done(form, BASE, "A different person must approve a refund they requested.", "err");
    await sql`update event_refunds set status = ${op === "approve" ? "approved" : "rejected"}, decided_by = ${staff.id}, decided_at = now() where id = ${r.id}`;
    await sql`update ticket_orders set refund_state = ${op === "approve" ? "approved" : "rejected"} where id = ${r.order_id}`;
  } else if (op === "record") {
    const ref = text(form, "ref", 120);
    if (r.status !== "approved") done(form, BASE, "Approve the refund first.", "err");
    if (!/^(re|pyr)_[A-Za-z0-9]+$/.test(ref)) done(form, BASE, "Enter the Stripe refund id (re_…) after making the refund in Stripe.", "err");
    const full = r.amount_minor >= r.total_minor;
    await sql`update event_refunds set status = 'recorded', provider_ref = ${ref} where id = ${r.id}`;
    await sql`update ticket_orders set refund_state = 'recorded', payment_state = ${full ? "refunded" : "partially_refunded"} where id = ${r.order_id}`;
    if (full) await sql`update tickets set status = 'refunded' where order_id = ${r.order_id} and status = 'valid'`;
  } else done(form, BASE, "Unknown action.", "err");
  await logEvent(staff, r.event_wp_id, `tickets.refund_${op}`, { after: { refund: r.id, order: r.order_id } });
  touch();
  done(form, BASE, op === "record" ? "Refund recorded. Fully refunded tickets are no longer valid at check-in." : `Refund ${op === "approve" ? "approved. Make it in Stripe, then record the refund id" : "rejected"}.`);
}

export async function voidTicket(form: FormData) {
  const staff = await assertCap("tickets.manage");
  const id = num(form.get("ticket"));
  const reason = text(form, "reason", 500);
  if (reason.length < 5) done(form, BASE, "Give a reason.", "err");
  const [t] = (await sql`select k.event_wp_id, o.kind from tickets k join ticket_orders o on o.id = k.order_id where k.id = ${id}`) as { event_wp_id: number; kind: string }[];
  if (!t) done(form, BASE, "Unknown ticket.", "err");
  if (t.kind === "paid") done(form, BASE, "A paid ticket is voided by recording its refund, so the money and the ticket stay in step.", "err");
  await sql`update tickets set status = 'cancelled' where id = ${id} and status = 'valid'`;
  await logEvent(staff, t.event_wp_id, "tickets.void", { reason, after: { ticket: id } });
  touch();
  done(form, BASE, "Ticket cancelled.");
}

// ---------- Check-in ----------

/** Validates a scanned or typed code on the server. The database prevents two scanners admitting the same ticket. */
export async function checkIn(form: FormData) {
  const staff = await assertCap("portal.view");
  const wp = wpOf(form);
  const code = String(form.get("code") ?? "").trim().replace(/^.*[?&]t=/, "").slice(0, 120);
  if (!wp) done(form, BASE, "Choose the event you're checking in for.", "err");
  if (!can(staff, "checkin.manage") && (await organizerRole(staff.id, wp)) !== "checkin_staff") done(form, BASE, "You aren't check-in staff for this event.", "err");
  if (!/^[0-9a-f]{16,80}$/i.test(code)) done(form, `${BASE}?tab=checkin&event=${wp}&r=invalid`, "Not a valid ticket code.", "err");
  const [r] = (await sql`select * from tickets_checkin(${code}, ${wp}, ${staff.id})`) as { result: string; ticket_id: number | null; holder: string | null; type_name: string | null; at: string | null }[];
  form.set("return", `${BASE}?tab=checkin&event=${wp}&r=${r!.result}${r!.ticket_id ? `&t=${r!.ticket_id}` : ""}`);
  revalidatePath(BASE);
  done(form, BASE, r!.result === "ok" ? `Checked in: ${r!.holder || "ticket"} · ${r!.type_name}` : r!.result === "already" ? `Already checked in (${r!.holder || "ticket"})` : "Not admitted. See the result below.", r!.result === "ok" ? "ok" : "err");
}

export async function reverseCheckIn(form: FormData) {
  const staff = await assertCap("checkin.manage");
  const id = num(form.get("ticket"));
  const reason = text(form, "reason", 500);
  if (reason.length < 5) done(form, BASE, "Give a reason for reversing the check-in.", "err");
  const [t] = (await sql`update tickets set checked_in_at = null, checked_in_by = null where id = ${id} and checked_in_at is not null returning event_wp_id, right(credential, 4) hint`) as { event_wp_id: number; hint: string }[];
  if (!t) done(form, BASE, "That ticket isn't checked in.", "err");
  await sql`insert into ticket_checkins (ticket_id, event_wp_id, code_hint, result, reason, created_by) values (${id}, ${t.event_wp_id}, ${t.hint}, 'reversed', ${reason}, ${staff.id})`;
  await logEvent(staff, t.event_wp_id, "checkin.reverse", { reason, after: { ticket: id } });
  revalidatePath(BASE);
  done(form, BASE, "Check-in reversed.");
}

// ---------- Organizers ----------

export async function saveOrganizer(form: FormData) {
  const staff = await assertCap("organizers.manage");
  const id = num(form.get("organizer"));
  const name = text(form, "name", 160);
  const login = text(form, "member", 120);
  if (name.length < 2) done(form, BASE, "Enter the organizer's name.", "err");
  let userId: string | null = null;
  if (login) {
    const [u] = (await sql`select id from "user" where lower(email) = lower(${login}) or lower(username) = lower(${login}) limit 1`) as { id: string }[];
    if (!u) done(form, BASE, "No member matches that email or username.", "err");
    userId = u.id;
  }
  const ver = String(form.get("verification") ?? "unverified");
  const vreason = text(form, "verification_note", 500);
  if (!["unverified", "pending", "verified"].includes(ver)) done(form, BASE, "Unknown verification state.", "err");
  if (ver === "verified" && vreason.length < 5) done(form, BASE, "Say how the organizer was verified.", "err");
  const fields = { name, user_id: userId, public_email: text(form, "public_email", 200), verification: ver, ticketing_eligible: form.get("ticketing_eligible") === "on", listing_wp_id: num(form.get("listing")) };
  try {
    if (id) {
      const [o] = (await sql`select version from event_organizers where id = ${id}`) as { version: number }[];
      if (!o || o.version !== Number(form.get("version"))) done(form, BASE, "This organizer changed since you opened it. Reload and try again.", "err");
      await sql`update event_organizers set name = ${name}, user_id = coalesce(${userId}, user_id), public_email = ${fields.public_email}, verification = ${ver}, ticketing_eligible = ${fields.ticketing_eligible},
        listing_wp_id = ${fields.listing_wp_id}, version = version + 1 where id = ${id}`;
    } else {
      const [o] = (await sql`insert into event_organizers (name, user_id, public_email, verification, ticketing_eligible, listing_wp_id) values (${name}, ${userId}, ${fields.public_email}, ${ver}, ${fields.ticketing_eligible}, ${fields.listing_wp_id}) returning id`) as { id: number }[];
      form.set("return", `${BASE}?tab=organizers&open=${o!.id}`);
    }
  } catch (e) {
    if (String((e as Error).message).includes("event_organizers_name_uq")) done(form, BASE, "An organizer with that name already exists.", "err");
    throw e;
  }
  await logEvent(staff, `organizer:${id ?? "new"}`, "organizer.save", { reason: vreason, after: { ...fields, user_id: userId ? "linked" : null } });
  touch();
  done(form, BASE, "Organizer saved. Payment onboarding status comes from the payment provider, not from this form.");
}

export async function organizerTeam(form: FormData) {
  const staff = await assertCap("organizers.manage");
  const id = num(form.get("organizer"));
  const op = String(form.get("op") ?? "");
  const login = text(form, "member", 120);
  const role = String(form.get("role") ?? "");
  const [u] = (await sql`select id from "user" where lower(email) = lower(${login}) or lower(username) = lower(${login}) or id = ${login} limit 1`) as { id: string }[];
  if (!u) done(form, BASE, "No member matches that email or username.", "err");
  if (op === "add") {
    if (!["event_manager", "ticket_support", "checkin_staff"].includes(role)) done(form, BASE, "Choose a role.", "err");
    await sql`insert into event_organizer_team (organizer_id, user_id, role, added_by) values (${id}, ${u.id}, ${role}, ${staff.id}) on conflict (organizer_id, user_id) do update set role = excluded.role`;
  } else await sql`delete from event_organizer_team where organizer_id = ${id} and user_id = ${u.id}`;
  await logEvent(staff, `organizer:${id}`, `organizer.team_${op}`, { after: { role } });
  touch();
  done(form, BASE, op === "add" ? "Team member added. Their access covers this organizer's events only." : "Team member removed.");
}

export async function restrictOrganizer(form: FormData) {
  const staff = await assertCap("organizers.manage");
  const id = num(form.get("organizer"));
  const on = form.get("op") === "restrict";
  const reason = text(form, "reason", 500);
  if (reason.length < 5) done(form, BASE, "Give a reason.", "err");
  await sql`update event_organizers set restricted = ${on}, restriction_reason = ${on ? reason : ""}, version = version + 1 where id = ${id}`;
  await logEvent(staff, `organizer:${id}`, on ? "organizer.restrict" : "organizer.unrestrict", { reason });
  touch();
  done(form, BASE, on ? "Organizer restricted from new events and ticketing. Existing tickets stay valid." : "Restriction lifted.");
}

export async function eventNote(form: FormData) {
  const staff = await assertCap("events.view");
  const id = String(form.get("id") ?? "");
  const body = text(form, "body", 4000);
  if (!/^[0-9A-Za-z:_-]{1,64}$/.test(id) || body.length < 2) done(form, BASE, "Write a note.", "err");
  await addNote(staff, "event", id, body);
  done(form, BASE, "Note added (internal, never shown to organizers or attendees).");
}

/** Checks external ticket links (up to 25 per run, oldest first). A failed check marks the link broken; nothing is unpublished. */
export async function checkTicketLinks(form: FormData) {
  const staff = await assertCap("events.edit");
  const rows = (await sql`select a.event_wp_id, a.external_url from event_admin a join events e on e.wp_id = a.event_wp_id
    where a.ticketing_mode = 'external' and a.external_url like 'http%' and e.starts_at > now() order by a.link_checked_at nulls first limit 25`) as { event_wp_id: number; external_url: string }[];
  let broken = 0;
  await Promise.all(rows.map(async (r) => {
    let status = "ok";
    try {
      const res = await fetch(r.external_url, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(6000), headers: { "User-Agent": "TokunboCentral-LinkCheck/1.0" } });
      status = res.status >= 400 ? "broken" : res.status >= 300 ? "redirected" : "ok";
    } catch { status = "broken"; }
    if (status === "broken") broken++;
    await sql`update event_admin set link_status = ${status}, link_checked_at = now() where event_wp_id = ${r.event_wp_id}`;
  }));
  await logEvent(staff, "all", "event.link_check", { after: { checked: rows.length, broken } });
  touch();
  done(form, BASE, `Checked ${rows.length} ticket links: ${broken} broken. Broken links are flagged, not removed.`);
}
