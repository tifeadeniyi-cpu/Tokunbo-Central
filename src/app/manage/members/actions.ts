"use server";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { assertCap } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";
import { done, text, ID } from "@/lib/admin/work";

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
  const [u] = (await sql`select role from "user" where id = ${user}`) as { role: string }[];
  if (!u) done(form, FALLBACK, "Member not found.", "err");
  if (["administrator", "editor"].includes(u.role) && !staff.caps.has("settings.staff")) done(form, FALLBACK, "Only an owner can restrict a staff account.", "err");
  const ends = days > 0 ? new Date(Date.now() + Math.min(days, 3650) * 86400_000).toISOString() : null;
  const [r] = (await sql`insert into admin_member_restrictions (user_id, scope, reason, ends_at, created_by) values (${user}, ${scope}, ${reason}, ${ends}, ${staff.id}) returning id`) as { id: number }[];
  let revoked = 0;
  if (scope === "account") revoked = ((await sql`delete from session where "userId" = ${user} returning id`) as unknown[]).length;
  await audit(staff, { action: "member.restrict", type: "member", id: user, reason, after: { restriction: r!.id, scope, ends_at: ends, sessions_revoked: revoked } });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, scope === "account" ? `Account suspended${ends ? ` until ${ends.slice(0, 10)}` : ""}. ${revoked} active session${revoked === 1 ? "" : "s"} signed out.` : `Restriction recorded (${scope}).`);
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
  revalidatePath(FALLBACK);
  done(form, FALLBACK, "Restriction lifted. The member can sign in again.");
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
