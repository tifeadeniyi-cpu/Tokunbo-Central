"use server";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { assertCap } from "@/lib/admin/permissions";
import { addNote } from "@/lib/admin/audit";
import { queueMessage, outboxSummary } from "@/lib/admin/outbox";
import { slugify } from "@/lib/admin/content";
import { done, text } from "@/lib/admin/work";
import { zonedToUtc, isZone } from "@/lib/admin/tz";
import { BASE, NEXT, EVENT_FOR, gigFees, logGig, bookingEvent, applyGigDecision, applyCaseDecision } from "@/lib/admin/gigs";

const touch = () => revalidatePath(BASE);
const idOf = (form: FormData, key: string) => { const v = String(form.get(key) ?? ""); return /^\d{1,12}$/.test(v) ? Number(v) : null; };
const money = (v: FormDataEntryValue | null) => { const s = String(v ?? "").trim(); if (!s) return null; const n = Number(s); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : NaN; };
const isHttps = (u: string) => /^https:\/\/[^\s/$.?#].[^\s]*$/i.test(u);
const CUR = /^[a-z]{3}$/;

async function member(login: string) {
  const [u] = (await sql`select id, name, email from "user" where lower(email) = lower(${login}) or lower(username) = lower(${login}) or id = ${login} limit 1`) as { id: string; name: string; email: string }[];
  return u ?? null;
}
async function providerFor(userId: string) {
  await sql`insert into gig_providers (user_id) values (${userId}) on conflict (user_id) do nothing`;
  const [p] = (await sql`select id, selling_restricted from gig_providers where user_id = ${userId}`) as { id: number; selling_restricted: boolean }[];
  return p!;
}

// ---------- Fee settings ----------

/** The admin's copy of the fee rule. Bookings keep the rule they were made under (fee_snapshot), so changes never rewrite history. */
export async function saveFees(form: FormData) {
  const staff = await assertCap("plans.manage");
  const listing = money(form.get("listing_fee"));
  const rate = Number(String(form.get("rate") ?? "").trim()) / 100;
  const free = Number(form.get("free_gigs"));
  const max = Number(form.get("max_active"));
  const cur = text(form, "currency", 3).toLowerCase();
  if (listing === null || Number.isNaN(listing) || !(rate >= 0 && rate <= 0.5) || !Number.isInteger(free) || free < 0 || !Number.isInteger(max) || max < 1 || !CUR.test(cur)) done(form, BASE, "Check the values: fee in currency units, rate as a percentage up to 50, whole numbers for limits.", "err");
  const reason = text(form, "reason", 500);
  if (reason.length < 5) done(form, BASE, "Say why the fee rule is changing (it's recorded).", "err");
  const before = await gigFees();
  const after = { ...before, currency: cur, listing_fee_minor: listing, booking_fee_rate: rate, free_gigs: free, max_active: max, source: `Set in the admin by ${staff.name}` };
  await sql`insert into admin_settings (key, value, updated_by, updated_at) values ('gig_fees', ${JSON.stringify(after)}, ${staff.id}, now()) on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`;
  await logGig(staff, "gig", "fees", "gig.fees_changed", { reason, before, after });
  touch();
  done(form, BASE, "Fee rule saved for the new app. WordPress keeps charging from its own settings until the marketplace moves.");
}

// ---------- Gigs ----------

function readPackages(form: FormData, errs: string[]) {
  const out: { name: string; price_minor: number; deliverables: string; duration_min?: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const name = text(form, `pk_name_${i}`, 60);
    const price = money(form.get(`pk_price_${i}`));
    if (!name && price === null) continue;
    if (!name || price === null || Number.isNaN(price)) { errs.push(`a name and price for package ${i + 1}`); continue; }
    const dur = Number(form.get(`pk_dur_${i}`) || 0);
    out.push({ name, price_minor: price, deliverables: text(form, `pk_del_${i}`, 500), ...(dur > 0 ? { duration_min: Math.round(dur) } : {}) });
  }
  return out;
}

export async function saveGig(form: FormData) {
  const staff = await assertCap("gigs.edit");
  const id = idOf(form, "gig");
  const errs: string[] = [];
  const title = text(form, "title", 140);
  const cur = text(form, "currency", 3).toLowerCase() || "usd";
  const mode = String(form.get("delivery_mode") ?? "");
  const packages = readPackages(form, errs);
  const images = text(form, "images", 2000).split(/\s+/).filter(Boolean);
  if (title.length < 4) errs.push("a title");
  if (!CUR.test(cur)) errs.push("a three-letter currency");
  if (!["online", "in_person", "both"].includes(mode)) errs.push("how the service is delivered");
  if (!packages.length) errs.push("at least one package with a price");
  if (images.some((u) => !isHttps(u))) errs.push("image links starting with https://");
  if (mode !== "online" && !text(form, "service_area", 200)) errs.push("the service area for in-person work");
  if (errs.length) done(form, BASE, `Add ${errs.join(", ")}.`, "err");
  const vals = {
    category: text(form, "category", 80), description: text(form, "description", 8000), area: text(form, "service_area", 200), availability: text(form, "availability", 500),
    requirements: text(form, "requirements", 2000), policy: text(form, "cancellation_policy", 3000), rights: String(form.get("image_rights") ?? "unknown"),
    duration: Number(form.get("duration_min") || 0) || null, from: Math.min(...packages.map((p) => p.price_minor)),
  };
  if (id) {
    const [g] = (await sql`select version, cancellation_policy, publication from gigs where id = ${id}`) as { version: number; cancellation_policy: string; publication: string }[];
    if (!g || g.version !== Number(form.get("version"))) done(form, BASE, "Someone else changed this gig since you opened it. Reload and try again.", "err");
    await sql`update gigs set title = ${title}, category = ${vals.category}, description = ${vals.description}, currency = ${cur}, price_from_minor = ${vals.from}, packages = ${JSON.stringify(packages)},
      delivery_mode = ${mode}, service_area = ${vals.area}, duration_min = ${vals.duration}, availability = ${vals.availability}, requirements = ${vals.requirements},
      cancellation_policy = ${vals.policy}, policy_version = policy_version + ${g.cancellation_policy !== vals.policy ? 1 : 0}, images = ${JSON.stringify(images)}, image_rights = ${vals.rights},
      version = version + 1, updated_at = now(), updated_by = ${staff.id} where id = ${id}`;
    await logGig(staff, "gig", id, "gig.edit", { after: { title, packages: packages.length, policy_changed: g.cancellation_policy !== vals.policy } });
    touch();
    form.set("return", `${BASE}?tab=gigs&open=${id}`);
    done(form, BASE, "Gig saved. Existing bookings keep the terms they were bought under.");
  }
  const who = await member(text(form, "provider", 120));
  if (!who) done(form, BASE, "The provider needs a member account. No member matches that email or username.", "err");
  const prov = await providerFor(who.id);
  if (prov.selling_restricted) done(form, BASE, "This member's selling is restricted.", "err");
  const fees = await gigFees();
  const [active] = (await sql`select count(*)::int n from gigs where provider_id = ${prov.id} and publication in ('published','in_review','paused')`) as { n: number }[];
  if (active!.n >= fees.max_active) done(form, BASE, `This provider already has ${active!.n} active gigs; the limit is ${fees.max_active}.`, "err");
  // A free slot is claimed in one statement, so a retried submit can't use two.
  const [free] = (await sql`update gig_providers set free_gigs_used = free_gigs_used + 1 where id = ${prov.id} and free_gigs_used < ${fees.free_gigs} returning free_gigs_used`) as { free_gigs_used: number }[];
  const base = slugify(title) || "gig";
  const [g] = (await sql`insert into gigs (provider_id, title, slug, category, description, currency, price_from_minor, packages, delivery_mode, service_area, duration_min, availability, requirements,
      cancellation_policy, images, image_rights, entitlement, listing_fee_state, updated_by)
    values (${prov.id}, ${title}, ${base} || '-' || substr(md5(random()::text), 1, 6), ${vals.category}, ${vals.description}, ${cur}, ${vals.from}, ${JSON.stringify(packages)}, ${mode}, ${vals.area}, ${vals.duration},
      ${vals.availability}, ${vals.requirements}, ${vals.policy}, ${JSON.stringify(images)}, ${vals.rights}, ${free ? "free_allowance" : "listing_fee"}, ${free ? "not_required" : "unpaid"}, ${staff.id}) returning id`) as { id: number }[];
  await logGig(staff, "gig", g!.id, "gig.create", { after: { provider: prov.id, entitlement: free ? "free_allowance" : "listing_fee" } });
  touch();
  form.set("return", `${BASE}?tab=gigs&open=${g!.id}`);
  done(form, BASE, free ? `Gig created as a draft using free gig ${free.free_gigs_used} of ${fees.free_gigs}.` : `Gig created as a draft. The ${(fees.listing_fee_minor / 100).toFixed(2)} ${fees.currency.toUpperCase()} listing fee is unpaid; it can be published once paid or waived.`);
}

export async function setGigPublication(form: FormData) {
  const op = String(form.get("op") ?? "");
  const staff = await assertCap(op === "submit" ? "gigs.edit" : "gigs.publish");
  const id = String(idOf(form, "gig") ?? "");
  const reason = text(form, "reason", 1000);
  const [g] = (await sql`select publication from gigs where id = ${id}`) as { publication: string }[];
  if (!g) done(form, BASE, "Unknown gig.", "err");
  let after: unknown;
  if (["approve", "changes", "reject"].includes(op)) {
    if (op !== "approve" && reason.length < 3) done(form, BASE, "Give a reason; it's shared with the provider.", "err");
    const r = await applyGigDecision(staff, id, op, reason);
    if (!r.ok) done(form, BASE, r.why, "err");
    after = r.after;
  } else {
    const moves: Record<string, [string[], string]> = { submit: [["draft", "changes_requested"], "in_review"], pause: [["published"], "paused"], resume: [["paused"], "published"], archive: [["draft", "in_review", "changes_requested", "published", "paused"], "archived"], restore: [["archived"], "draft"] };
    const m = moves[op];
    if (!m) done(form, BASE, "Unknown action.", "err");
    if (["pause", "archive"].includes(op) && reason.length < 3) done(form, BASE, "Give a reason.", "err");
    const [ok] = (await sql`update gigs set publication = ${m[1]}, review_reason = case when ${reason} <> '' then ${reason} else review_reason end, version = version + 1, updated_at = now(), updated_by = ${staff.id}
      where id = ${id} and publication = any(${m[0]}) returning id`) as { id: number }[];
    if (!ok) done(form, BASE, "That change isn't possible from the gig's current state.", "err");
    after = { publication: m[1] };
  }
  await logGig(staff, "gig", id, `gig.${op}`, { reason, before: { publication: g.publication }, after });
  touch();
  done(form, BASE, { approve: "Gig published.", changes: "Changes requested.", reject: "Gig rejected. A paid listing fee is now marked refund due for Finance.", submit: "Submitted for review.", pause: "Gig paused. Its page stops taking bookings; existing bookings continue.", resume: "Gig published again.", archive: "Gig archived. Its record and bookings are kept.", restore: "Gig restored as a draft." }[op] ?? "Updated.");
}

/** Listing-fee bookkeeping. Payment refs are unique, so a fee can't be recorded twice for two gigs. */
export async function setListingFee(form: FormData) {
  const op = String(form.get("op") ?? "");
  const staff = await assertCap(op === "paid" ? "bookings.finance" : "finance.refund");
  const id = idOf(form, "gig");
  const ref = text(form, "ref", 120);
  const to = { paid: "paid", waive: "waived", refunded: "refunded" }[op];
  if (!to) done(form, BASE, "Unknown action.", "err");
  if (op === "paid" && !/^(cs|pi|ch|py)_[A-Za-z0-9_]+$/.test(ref) && !/^T\d{6,}$|^[a-z0-9]{10,}$/i.test(ref)) done(form, BASE, "Enter the payment reference (Stripe cs_/pi_ id or Paystack reference).", "err");
  if (op === "refunded" && !/^(re|pyr)_[A-Za-z0-9]+$/.test(ref)) done(form, BASE, "Enter the Stripe refund id (re_…) after making the refund.", "err");
  if (op === "waive" && text(form, "reason", 300).length < 5) done(form, BASE, "Give a reason for waiving the fee.", "err");
  try {
    await sql`update gigs set listing_fee_state = ${to}, listing_payment_ref = case when ${op} = 'paid' then ${ref} else listing_payment_ref end, version = version + 1, updated_at = now() where id = ${id}`;
  } catch { done(form, BASE, "That payment reference is already recorded on another gig.", "err"); }
  await logGig(staff, "gig", id!, `gig.listing_fee_${op}`, { reason: text(form, "reason", 300), after: { listing_fee: to, ref: ref || undefined } });
  touch();
  done(form, BASE, `Listing fee marked ${to}.`);
}

export async function gigNote(form: FormData) {
  const staff = await assertCap("gigs.view");
  const type = String(form.get("type") ?? "");
  const id = String(form.get("id") ?? "");
  if (!["gig", "gig_booking", "gig_provider", "gig_case"].includes(type) || !/^\d{1,12}$/.test(id)) done(form, BASE, "Unknown record.", "err");
  await addNote(staff, type, id, text(form, "body", 4000));
  touch();
  done(form, BASE, "Note added.");
}

// ---------- Providers ----------

export async function updateProvider(form: FormData) {
  const staff = await assertCap("providers.review");
  const id = idOf(form, "provider");
  const op = String(form.get("op") ?? "");
  const reason = text(form, "reason", 1000);
  const [p] = (await sql`select p.*, u.email, u.name from gig_providers p join "user" u on u.id = p.user_id where p.id = ${id}`) as { id: number; user_id: string; email: string; name: string; selling_restricted: boolean; version: number }[];
  if (!p) done(form, BASE, "Unknown provider.", "err");
  let msg = "Provider updated.";
  if (op === "restrict") {
    if (reason.length < 5) done(form, BASE, "Give a reason (the provider can appeal).", "err");
    await sql`update gig_providers set selling_restricted = true, restriction_reason = ${reason}, version = version + 1 where id = ${id}`;
    await sql`update gigs set publication = 'paused', review_reason = 'Selling restricted', version = version + 1, updated_at = now() where provider_id = ${id} and publication = 'published'`;
    msg = "Selling restricted and their published gigs paused. Existing bookings are not cancelled.";
  } else if (op === "restore") {
    if (reason.length < 3) done(form, BASE, "Give a reason.", "err");
    await sql`update gig_providers set selling_restricted = false, restriction_reason = '', version = version + 1 where id = ${id}`;
    msg = "Selling restored. Paused gigs stay paused until each is resumed.";
  } else if (op === "verify") {
    const v = String(form.get("verification") ?? "");
    if (!["unverified", "pending", "verified"].includes(v)) done(form, BASE, "Choose a verification state.", "err");
    await sql`update gig_providers set profile_verification = ${v}, background_checked = ${form.get("background") === "on"}, version = version + 1 where id = ${id}`;
    msg = "Profile verification saved. This is separate from the payment provider's identity checks.";
  } else if (op === "correction") {
    if (reason.length < 10) done(form, BASE, "Write what needs correcting.", "err");
    const r = await queueMessage(staff, { toUserId: p.user_id, toAddress: p.email, subject: "Please update your gig profile on Tokunbo Central", body: reason, objectType: "gig_provider", objectId: String(p.id), key: `gig-correction:${p.id}:${reason.slice(0, 60)}` });
    msg = `Correction requested. ${outboxSummary(r)}`;
  } else done(form, BASE, "Unknown action.", "err");
  await logGig(staff, "gig_provider", id!, `provider.${op}`, { reason });
  touch();
  done(form, BASE, msg);
}

// ---------- Bookings ----------

export async function updateBooking(form: FormData) {
  const staff = await assertCap("bookings.manage");
  const id = idOf(form, "booking");
  const [b] = (await sql`select status, version, timezone, service_at from gig_bookings where id = ${id}`) as { status: string; version: number; timezone: string; service_at: string | null }[];
  if (!b) done(form, BASE, "Unknown booking.", "err");
  if (b.version !== Number(form.get("version"))) done(form, BASE, "This booking changed since you opened it. Reload and try again.", "err");
  const op = String(form.get("op") ?? "");
  const reason = text(form, "reason", 1000);
  if (op === "status") {
    const to = String(form.get("status") ?? "");
    if (!NEXT[b.status]?.includes(to)) done(form, BASE, `A ${b.status.replace(/_/g, " ")} booking can't move to ${to.replace(/_/g, " ")}.`, "err");
    if (["declined", "cancelled", "expired"].includes(to) && reason.length < 3) done(form, BASE, "Give a reason.", "err");
    await sql`update gig_bookings set status = ${to}, version = version + 1, updated_at = now() where id = ${id} and version = ${b.version}`;
    await bookingEvent(staff, id!, EVENT_FOR[to] ?? to, reason);
    await logGig(staff, "gig_booking", id!, "booking.status", { reason, before: { status: b.status }, after: { status: to } });
    touch();
    done(form, BASE, to === "cancelled" ? "Booking cancelled. Any refund goes through a cancellation case and the refund workflow; nothing was refunded automatically." : "Booking updated.");
  }
  if (op === "reschedule") {
    const tz = String(form.get("timezone") ?? b.timezone);
    const at = isZone(tz) ? zonedToUtc(String(form.get("service_local") ?? ""), tz) : null;
    if (!at || reason.length < 3) done(form, BASE, "Give the new date, a supported time zone and a reason.", "err");
    await sql`update gig_bookings set service_at = ${at.toISOString()}, timezone = ${tz}, version = version + 1, updated_at = now() where id = ${id}`;
    await bookingEvent(staff, id!, "Service rescheduled", `${b.service_at ? new Date(b.service_at).toISOString() : "no date"} → ${at.toISOString()} (${tz}). ${reason}`);
    await logGig(staff, "gig_booking", id!, "booking.reschedule", { reason, before: { service_at: b.service_at }, after: { service_at: at.toISOString(), timezone: tz } });
    touch();
    done(form, BASE, "Service date changed. The original date is kept in the timeline.");
  }
  if (op === "assign") {
    const login = text(form, "assignee", 120);
    const u = login ? await member(login) : null;
    if (login && !u) done(form, BASE, "No staff member matches that assignee.", "err");
    await sql`update gig_bookings set assignee_id = ${u?.id ?? null}, support_ref = ${text(form, "support_ref", 60)}, version = version + 1, updated_at = now() where id = ${id}`;
    await logGig(staff, "gig_booking", id!, "booking.assign", { after: { assignee: u?.id ?? null } });
    touch();
    done(form, BASE, "Assignment saved.");
  }
  done(form, BASE, "Unknown action.", "err");
}

// ---------- Cancellations and disputes ----------

export async function openCase(form: FormData) {
  const staff = await assertCap("bookings.manage");
  const id = idOf(form, "booking");
  const kind = String(form.get("kind") ?? "");
  const by = String(form.get("raised_by") ?? "");
  const reason = text(form, "reason", 2000);
  if (!["cancellation", "dispute"].includes(kind) || !["buyer", "provider", "staff", "processor"].includes(by) || reason.length < 5) done(form, BASE, "Choose the case type and who raised it, and describe the issue.", "err");
  const ref = text(form, "processor_ref", 80);
  if (by === "processor" && !/^dp_[A-Za-z0-9]+$/.test(ref)) done(form, BASE, "A processor dispute needs its Stripe dispute id (dp_…).", "err");
  const [b] = (await sql`select service_snapshot, (select policy_version from gigs where id = gig_id) gv from gig_bookings where id = ${id}`) as { service_snapshot: { policy?: string; policy_version?: number }; gv: number | null }[];
  if (!b) done(form, BASE, "Unknown booking.", "err");
  const tz = String(form.get("timezone") ?? "UTC");
  const due = String(form.get("respond_local") ?? "") ? zonedToUtc(String(form.get("respond_local")), isZone(tz) ? tz : "UTC") : null;
  try {
    const [c] = (await sql`insert into gig_cases (booking_id, kind, raised_by, reason, policy_version, policy_text, evidence, processor_ref, respond_by, created_by)
      values (${id}, ${kind}, ${by}, ${reason}, ${b.service_snapshot.policy_version ?? b.gv}, ${b.service_snapshot.policy ?? ""}, ${text(form, "evidence", 4000)}, ${ref}, ${due ? due.toISOString() : sql`admin_due(now(), 48)`}, ${staff.id}) returning id`) as { id: number }[];
    await bookingEvent(staff, id!, kind === "dispute" ? "Dispute opened" : "Cancellation requested", `Case #${c!.id} · raised by ${by}`);
    await logGig(staff, "gig_case", c!.id, `case.open_${kind}`, { after: { booking: id, raised_by: by } });
    touch();
    form.set("return", `${BASE}?tab=${kind === "dispute" ? "disputes" : "cancellations"}&open=${c!.id}`);
    done(form, BASE, `Case #${c!.id} opened. The booking's own status is unchanged until a decision is made.`);
  } catch (e) {
    if (String((e as Error).message).includes("gig_cases_open")) done(form, BASE, `This booking already has an open ${kind} case.`, "err");
    throw e;
  }
}

export async function updateCase(form: FormData) {
  const staff = await assertCap("bookings.disputes");
  const id = idOf(form, "case");
  const op = String(form.get("op") ?? "");
  const reason = text(form, "reason", 2000);
  const [c] = (await sql`select c.*, b.buyer_user_id, b.buyer_email, u.email buyer_mail from gig_cases c join gig_bookings b on b.id = c.booking_id left join "user" u on u.id = b.buyer_user_id where c.id = ${id}`) as { id: number; booking_id: number; status: string; version: number; buyer_user_id: string | null; buyer_email: string; buyer_mail: string | null }[];
  if (!c) done(form, BASE, "Unknown case.", "err");
  if (c.version !== Number(form.get("version"))) done(form, BASE, "This case changed since you opened it. Reload and try again.", "err");
  if (op === "details") {
    const outcome = String(form.get("proposed_outcome") ?? "none");
    const amount = money(form.get("proposed_refund"));
    if (!["none", "full_refund", "partial_refund", "no_refund", "reschedule"].includes(outcome) || Number.isNaN(amount)) done(form, BASE, "Check the proposed outcome and amount.", "err");
    const login = text(form, "assignee", 120);
    const u = login ? await member(login) : null;
    await sql`update gig_cases set provider_response = ${text(form, "provider_response", 4000)}, evidence = ${text(form, "evidence", 4000)}, proposed_outcome = ${outcome}, proposed_refund_minor = ${amount},
      assignee_id = coalesce(${u?.id ?? null}, assignee_id), version = version + 1 where id = ${id}`;
    await logGig(staff, "gig_case", id!, "case.details", { after: { proposed_outcome: outcome, proposed_refund_minor: amount } });
    touch();
    done(form, BASE, "Case details saved.");
  }
  if (["changes", "reject", "approve"].includes(op) && reason.length < 3) done(form, BASE, "Give a reason; it's kept in the decision history.", "err");
  const r = await applyCaseDecision(staff, String(id), op, reason);
  if (!r.ok) done(form, BASE, r.why, "err");
  let sent = "";
  const to = c.buyer_mail || c.buyer_email;
  if (op === "changes" && form.get("tell") === "on" && to) {
    const m = await queueMessage(staff, { toUserId: c.buyer_user_id, toAddress: to, subject: `Your booking case #${c.id}`, body: reason, objectType: "gig_case", objectId: String(c.id), key: `gig-case-info:${c.id}:${c.version}` });
    sent = ` ${outboxSummary(m)}`;
  }
  await bookingEvent(staff, c.booking_id, { approve: "Case upheld", reject: "Case not upheld", changes: "Information requested", escalate: "Case escalated", close: "Case closed", reopen: "Case reopened" }[op] ?? op, `Case #${c.id}${reason ? ` · ${reason}` : ""}`);
  await logGig(staff, "gig_case", id!, `case.${op}`, { reason, before: r.before, after: r.after });
  touch();
  done(form, BASE, (op === "approve" ? "Decision recorded. If money should move, request a refund below; nothing was refunded automatically." : "Case updated.") + sent);
}

// ---------- Refunds ----------

export async function requestRefund(form: FormData) {
  const staff = await assertCap("bookings.disputes");
  const id = idOf(form, "booking");
  const amount = money(form.get("amount"));
  const reason = text(form, "reason", 1000);
  const [b] = (await sql`select total_minor, refunded_minor, currency, payment_state from gig_bookings where id = ${id}`) as { total_minor: number; refunded_minor: number; currency: string; payment_state: string }[];
  if (!b) done(form, BASE, "Unknown booking.", "err");
  if (!["paid", "partially_refunded"].includes(b.payment_state)) done(form, BASE, "Only a paid booking can be refunded.", "err");
  if (!amount || Number.isNaN(amount) || amount > b.total_minor - b.refunded_minor) done(form, BASE, `Enter an amount up to ${((b.total_minor - b.refunded_minor) / 100).toFixed(2)} ${b.currency.toUpperCase()}.`, "err");
  if (reason.length < 5) done(form, BASE, "Give the reason and the policy that applies.", "err");
  try {
    await sql`insert into gig_refunds (booking_id, case_id, amount_minor, currency, reason, requested_by) values (${id}, ${idOf(form, "case")}, ${amount}, ${b.currency}, ${reason}, ${staff.id})`;
  } catch { done(form, BASE, "This booking already has a refund waiting for a decision.", "err"); }
  await bookingEvent(staff, id!, "Refund requested", `${(amount / 100).toFixed(2)} ${b.currency.toUpperCase()}`);
  await logGig(staff, "gig_booking", id!, "booking.refund_requested", { reason, after: { amount_minor: amount } });
  touch();
  done(form, BASE, "Refund requested. Finance approves it, makes it with the payment provider, then records the refund id.");
}

export async function decideRefund(form: FormData) {
  const staff = await assertCap("finance.refund");
  const id = idOf(form, "refund");
  const op = String(form.get("op") ?? "");
  const [r] = (await sql`select r.*, b.total_minor, b.refunded_minor from gig_refunds r join gig_bookings b on b.id = r.booking_id where r.id = ${id}`) as { id: number; booking_id: number; status: string; amount_minor: number; currency: string; requested_by: string | null; total_minor: number; refunded_minor: number }[];
  if (!r) done(form, BASE, "Unknown refund.", "err");
  if (op === "approve" || op === "reject") {
    if (r.status !== "requested") done(form, BASE, "Only requested refunds can be approved or rejected.", "err");
    if (op === "approve" && r.requested_by === staff.id) done(form, BASE, "A different person must approve a refund they requested.", "err");
    await sql`update gig_refunds set status = ${op === "approve" ? "approved" : "rejected"}, decided_by = ${staff.id}, decided_at = now() where id = ${r.id} and status = 'requested'`;
  } else if (op === "record") {
    const ref = text(form, "ref", 120);
    if (r.status !== "approved") done(form, BASE, "Approve the refund first.", "err");
    if (!/^(re|pyr)_[A-Za-z0-9]+$/.test(ref) && !/^[A-Za-z0-9_-]{8,}$/.test(ref)) done(form, BASE, "Enter the refund id from the payment provider (Stripe re_…, or the Paystack refund reference).", "err");
    const [won] = (await sql`update gig_refunds set status = 'recorded', provider_ref = ${ref} where id = ${r.id} and status = 'approved' returning id`) as { id: number }[];
    if (!won) done(form, BASE, "This refund was already recorded.", "err");
    const total = r.refunded_minor + r.amount_minor;
    await sql`update gig_bookings set refunded_minor = ${total}, payment_state = ${total >= r.total_minor ? "refunded" : "partially_refunded"}, version = version + 1, updated_at = now() where id = ${r.booking_id}`;
    await bookingEvent(staff, r.booking_id, "Refund made", `${(r.amount_minor / 100).toFixed(2)} ${r.currency.toUpperCase()} · ${ref}`);
  } else if (op === "failed") {
    const why = text(form, "failure", 300);
    if (r.status !== "approved" || why.length < 3) done(form, BASE, "Only an approved refund can be marked failed, with the provider's error.", "err");
    await sql`update gig_refunds set status = 'failed', failure = ${why} where id = ${r.id}`;
  } else done(form, BASE, "Unknown action.", "err");
  await logGig(staff, "gig_booking", r.booking_id, `booking.refund_${op}`, { after: { refund: r.id } });
  touch();
  done(form, BASE, { approve: "Refund approved. Make it with the payment provider, then record the refund id.", reject: "Refund rejected.", record: "Refund recorded on the booking.", failed: "Marked failed. It's listed under Payment exceptions." }[op] ?? "Updated.");
}

export async function exceptionNote(form: FormData) {
  const staff = await assertCap("bookings.finance");
  const key = text(form, "key", 120);
  const status = form.get("op") === "resolve" ? "resolved" : "open";
  const note = text(form, "note", 1000);
  if (!/^[a-z]+:[A-Za-z0-9_-]+$/.test(key)) done(form, BASE, "Unknown exception.", "err");
  if (status === "resolved" && note.length < 5) done(form, BASE, "Say how it was resolved (for example, the refund was retried in Stripe and its id).", "err");
  await sql`insert into gig_exception_notes (key, status, note, updated_by) values (${key}, ${status}, ${note}, ${staff.id}) on conflict (key) do update set status = excluded.status, note = excluded.note, updated_by = excluded.updated_by, updated_at = now()`;
  await logGig(staff, "gig_booking", key, `exception.${status}`, { reason: note });
  touch();
  done(form, BASE, status === "resolved" ? "Marked resolved. It comes back if the records still disagree after the next change." : "Reopened.");
}

