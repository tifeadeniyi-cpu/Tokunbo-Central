"use server";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { assertCap } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";
import { addNote } from "@/lib/admin/audit";
import { queueMessage, outboxSummary } from "@/lib/admin/outbox";
import { underLimit } from "@/lib/admin/rate";
import { done, text, ID } from "@/lib/admin/work";
import { appleRevoke } from "@/lib/apple";

const FALLBACK = "/manage/members/";

export async function restrict(form: FormData) {
  const staff = await assertCap("members.suspend");
  const user = String(form.get("user") ?? "");
  const scope = String(form.get("scope") ?? "");
  const days = Number(form.get("days") ?? 0);
  const reason = text(form, "reason", 1000);
  if (!ID.test(user) || !["account", "community", "marketplace"].includes(scope)) done(form, FALLBACK, "Choose what to restrict.", "err");
  if (reason.length < 5) done(form, FALLBACK, "Give a reason. The member may appeal it.", "err");
  if (user === staff.id) done(form, FALLBACK, "You can't restrict your own account.", "err");
  const [u] = (await sql`select role, name, email from "user" where id = ${user}`) as { role: string; name: string; email: string }[];
  if (!u) done(form, FALLBACK, "Member not found.", "err");
  if (["administrator", "editor"].includes(u.role) && !staff.caps.has("settings.staff")) done(form, FALLBACK, "Only an owner can restrict a staff account.", "err");
  const ends = days > 0 ? new Date(Date.now() + Math.min(days, 3650) * 86400_000).toISOString() : null;
  const [r] = (await sql`insert into admin_member_restrictions (user_id, scope, reason, ends_at, created_by) values (${user}, ${scope}, ${reason}, ${ends}, ${staff.id}) returning id`) as { id: number }[];
  let revoked = 0;
  if (scope === "account") revoked = ((await sql`delete from session where "userId" = ${user} returning id`) as unknown[]).length;
  await audit(staff, { action: "member.restrict", type: "member", id: user, reason, after: { restriction: r!.id, scope, ends_at: ends, sessions_revoked: revoked } });
  let sent = "";
  if (form.get("notify") === "on") {
    const res = await queueMessage(staff, { toUserId: user, toAddress: u.email, subject: "About your Tokunbo Central account",
      body: restrictionNotice(u.name, scope, ends, text(form, "member_message", 2000) || reason), objectType: "member", objectId: user, key: `restrict:${r!.id}` });
    sent = ` ${outboxSummary(res)}`;
  }
  revalidatePath(FALLBACK);
  done(form, FALLBACK, (scope === "account" ? `Account suspended${ends ? ` until ${ends.slice(0, 10)}` : ""}. ${revoked} active session${revoked === 1 ? "" : "s"} signed out.` : `Restriction recorded (${scope}).`) + sent);
}

export async function lift(form: FormData) {
  const staff = await assertCap("members.suspend");
  const id = String(form.get("restriction") ?? "");
  const reason = text(form, "reason", 1000);
  if (!/^\d{1,12}$/.test(id)) done(form, FALLBACK, "Unknown restriction.", "err");
  if (reason.length < 3) done(form, FALLBACK, "Say why the restriction is lifted.", "err");
  const r = (await sql`update admin_member_restrictions set lifted_at = now(), lifted_by = ${staff.id}, lift_reason = ${reason}
    where id = ${id} and lifted_at is null returning user_id`) as { user_id: string }[];
  if (!r.length) done(form, FALLBACK, "That restriction was already lifted.", "err");
  await audit(staff, { action: "member.restore", type: "member", id: r[0]!.user_id, reason, after: { restriction: Number(id) } });
  let sent = "";
  if (form.get("notify") === "on") {
    const [m] = (await sql`select name, email from "user" where id = ${r[0]!.user_id}`) as { name: string; email: string }[];
    if (m) sent = " " + outboxSummary(await queueMessage(staff, { toUserId: r[0]!.user_id, toAddress: m.email, subject: "Your Tokunbo Central account restriction was lifted",
      body: `Hi ${m.name},\n\nThe restriction on your Tokunbo Central account has been lifted. Thank you for your patience.\n\nTokunbo Central`, objectType: "member", objectId: r[0]!.user_id, key: `lift:${id}` }));
  }
  revalidatePath(FALLBACK);
  done(form, FALLBACK, "Restriction lifted." + sent);
}

/** Revealing a member's email is allowed for people with members.pii, and logged each time. */
export async function revealContact(form: FormData) {
  const staff = await assertCap("members.pii");
  const user = String(form.get("user") ?? "");
  const why = text(form, "why", 300);
  if (!ID.test(user)) done(form, FALLBACK, "Unknown member.", "err");
  if (why.length < 3) done(form, FALLBACK, "Say why you need the contact details.", "err");
  await audit(staff, { action: "member.reveal_contact", type: "member", id: user, reason: why });
  done(form, FALLBACK, "Contact details are shown for 10 minutes. This view was logged.");
}

const SCOPE_TEXT: Record<string, string> = { account: "signing in to your account", community: "posting in the community", marketplace: "selling in the marketplace" };

function restrictionNotice(name: string, scope: string, ends: string | null, why: string) {
  return `Hi ${name},\n\nWe've paused ${SCOPE_TEXT[scope] ?? "part of your account"} on Tokunbo Central${ends ? ` until ${ends.slice(0, 10)}` : " until further review"}.\n\nReason: ${why}\n\nIf you think this is a mistake, reply to this email with anything we should know and a different team member will review it.\n\nTokunbo Central`;
}

/** Internal note on a member. Never shown to the member. */
export async function memberNote(form: FormData) {
  const staff = await assertCap("members.view");
  const user = String(form.get("user") ?? "");
  const body = text(form, "note", 5000);
  if (!ID.test(user) || body.length < 2) done(form, FALLBACK, "Write a note first.", "err");
  await addNote(staff, "member", user, body);
  revalidatePath(FALLBACK);
  done(form, FALLBACK, "Internal note added. Members never see notes.");
}

/** Records a member's appeal against a restriction or warning, received by email or support. */
export async function openAppeal(form: FormData) {
  const staff = await assertCap("members.view");
  const user = String(form.get("user") ?? "");
  const object = String(form.get("object") ?? "");
  const statement = text(form, "statement", 4000);
  const m = /^(restriction|warning):(\d{1,12})$/.exec(object);
  if (!ID.test(user) || !m) done(form, FALLBACK, "Choose what the member is appealing.", "err");
  if (statement.length < 5) done(form, FALLBACK, "Add the member's statement.", "err");
  const dup = (await sql`select 1 from moderation_appeals where object_type = ${m![1]!} and object_id = ${m![2]!} and status = 'open'`) as unknown[];
  if (dup.length) done(form, FALLBACK, "There's already an open appeal for that.", "err");
  const [a] = (await sql`insert into moderation_appeals (user_id, object_type, object_id, statement, opened_by) values (${user}, ${m![1]!}, ${m![2]!}, ${statement}, ${staff.id}) returning id`) as { id: number }[];
  await audit(staff, { action: "appeal.open", type: "member", id: user, after: { appeal: a!.id, object } });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, "Appeal opened. It's in Community → Appeals for someone other than the original moderator.");
}

/**
 * Starts a read-only "view as member" session: a reason, a 15-minute expiry, an audit entry, and a limit of
 * 10 per hour per staff member. It shows only what the member can see on their own pages. No passwords,
 * private messages or résumés, and nothing can be changed while viewing.
 */
export async function startViewAs(form: FormData) {
  const staff = await assertCap("members.view_as");
  const user = String(form.get("user") ?? "");
  const reason = text(form, "reason", 300);
  if (!ID.test(user)) done(form, FALLBACK, "Unknown member.", "err");
  if (reason.length < 5) done(form, FALLBACK, "Say why you need to see the member's view (it is logged).", "err");
  if (user === staff.id) done(form, FALLBACK, "Use the website itself to see your own account.", "err");
  const [u] = (await sql`select role from "user" where id = ${user}`) as { role: string | null }[];
  if (!u) done(form, FALLBACK, "Member not found.", "err");
  if (["administrator", "editor"].includes(u.role ?? "") && !staff.caps.has("settings.staff")) done(form, FALLBACK, "Only an owner can view a staff account as the member.", "err");
  if (!(await underLimit(staff, ["member.view_as"], 10, 60))) done(form, FALLBACK, "You've started 10 member views in the last hour. Try again later.", "err");
  const [g] = (await sql`insert into admin_view_grants (staff_id, member_id, reason, expires_at) values (${staff.id}, ${user}, ${reason}, now() + interval '15 minutes') returning id`) as { id: number }[];
  await audit(staff, { action: "member.view_as", type: "member", id: user, reason, after: { grant: g!.id, minutes: 15 } });
  const { redirect } = await import("next/navigation");
  redirect(`/manage/members/view/${encodeURIComponent(user)}/?grant=${g!.id}`);
}

export async function endViewAs(form: FormData) {
  const staff = await assertCap("members.view_as");
  const grant = String(form.get("grant") ?? "");
  const user = String(form.get("user") ?? "");
  if (/^\d{1,12}$/.test(grant)) {
    await sql`update admin_view_grants set expires_at = now() where id = ${grant} and staff_id = ${staff.id} and expires_at > now()`;
    await audit(staff, { action: "member.view_as_end", type: "member", id: user, after: { grant: Number(grant) } });
  }
  const { redirect } = await import("next/navigation");
  redirect(`/manage/members/?open=${encodeURIComponent(user)}&mtab=activity`);
}

/** Permanently deletes a member's account (a confirmed privacy "remove" request, or an account that must go).
 *  Owners only. Cancels the member's Sign in with Apple link first, as Apple requires (WordPress snippet 225). */
export async function eraseMember(form: FormData) {
  const staff = await assertCap("settings.staff");
  const user = String(form.get("user") ?? "");
  const reason = text(form, "reason", 1000);
  if (!ID.test(user)) done(form, FALLBACK, "Member not found.", "err");
  if (user === staff.id) done(form, FALLBACK, "You can't delete your own account here.", "err");
  if (String(form.get("confirm") ?? "").trim() !== "DELETE") done(form, FALLBACK, "Type DELETE to confirm.", "err");
  if (reason.length < 5) done(form, FALLBACK, "Give a reason for the record.", "err");
  const [u] = (await sql`select role, email from "user" where id = ${user}`) as { role: string; email: string }[];
  if (!u) done(form, FALLBACK, "Member not found.", "err");
  if (["administrator", "editor"].includes(u.role)) done(form, FALLBACK, "Remove their staff role before deleting a staff account.", "err");
  const apple = (await sql`select "refreshToken" rt from account where "userId" = ${user} and "providerId" = 'apple' and "refreshToken" is not null`) as { rt: string }[];
  let appleDone = 0;
  for (const a of apple) if (await appleRevoke(a.rt)) appleDone++;
  try {
    await sql`delete from "user" where id = ${user}`;
  } catch {
    await audit(staff, { action: "member.erase_failed", type: "member", id: user, reason, after: { apple_links_cancelled: appleDone } });
    done(form, FALLBACK, "This account still has records that are linked to it (orders, tickets, listings or posts), so it can't be deleted outright. Suspend the whole account instead and remove those records first.", "err");
  }
  await audit(staff, { action: "member.erase", type: "member", id: user, reason, after: { apple_links: apple.length, apple_links_cancelled: appleDone } });
  revalidatePath(FALLBACK);
  done(form, "/manage/members/", `Account deleted.${apple.length ? ` Apple sign-in link ${appleDone ? "cancelled" : "could not be cancelled (check the Apple key in Vercel)"}.` : ""}`);
}
