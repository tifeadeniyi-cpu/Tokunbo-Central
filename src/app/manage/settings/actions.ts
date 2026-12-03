"use server";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { assertCap, PRESETS, type Preset } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";
import { done, text, ID } from "@/lib/admin/work";
import { canGrant, otherAdmins } from "@/lib/admin/grants";

const FALLBACK = "/manage/settings/?tab=team";

export async function grantPreset(form: FormData) {
  const staff = await assertCap("settings.staff");
  const who = text(form, "who", 200).toLowerCase();
  const preset = String(form.get("preset") ?? "") as Preset;
  const days = Number(form.get("days") ?? 0);
  if (!(preset in PRESETS)) done(form, FALLBACK, "Choose a role.", "err");
  const [u] = (await sql`select id, name from "user" where lower(email) = ${who} or lower(username) = ${who} or id = ${text(form, "who", 200)} limit 1`) as { id: string; name: string }[];
  if (!u) done(form, FALLBACK, "No member with that email or username. They need an account first (sign-up still runs on WordPress).", "err");
  if (u.id === staff.id) done(form, FALLBACK, "You can't change your own roles. Ask another owner.", "err");
  const why = await canGrant(staff, preset);
  if (why) done(form, FALLBACK, why, "err");
  const expires = days > 0 ? new Date(Date.now() + Math.min(days, 365) * 86400_000).toISOString() : null;
  await sql`insert into admin_staff_roles (user_id, preset, granted_by, expires_at) values (${u.id}, ${preset}, ${staff.id}, ${expires})
    on conflict (user_id, preset) do update set granted_by = excluded.granted_by, granted_at = now(), expires_at = excluded.expires_at`;
  await audit(staff, { action: "staff.grant", type: "member", id: u.id, reason: text(form, "reason", 300), after: { preset, expires_at: expires } });
  revalidatePath("/manage/settings/");
  done(form, FALLBACK, `${u.name} now has ${PRESETS[preset].label}${expires ? ` until ${expires.slice(0, 10)}` : ""}.`);
}

/** Removing a role also signs the person out everywhere and leaves their open work unassigned for reassignment. */
export async function revokePreset(form: FormData) {
  const staff = await assertCap("settings.staff");
  const user = String(form.get("user") ?? "");
  const preset = String(form.get("preset") ?? "");
  if (!ID.test(user) || !(preset in PRESETS)) done(form, FALLBACK, "Unknown role.", "err");
  if (user === staff.id) done(form, FALLBACK, "You can't change your own roles.", "err");
  const why = await canGrant(staff, preset as Preset);
  if (why) done(form, FALLBACK, why.replace("grant", "remove"), "err");
  if ((PRESETS[preset as Preset].caps as readonly string[]).includes("settings.staff") && (await otherAdmins(user)) < 1) done(form, FALLBACK, "That would leave nobody able to manage staff.", "err");
  await sql`delete from admin_staff_roles where user_id = ${user} and preset = ${preset}`;
  const remaining = (await sql`select 1 from admin_staff_roles where user_id = ${user} and (expires_at is null or expires_at > now())
    union all select 1 from "user" where id = ${user} and role in ('administrator','editor')`) as unknown[];
  let released = 0;
  let sessions = 0;
  if (!remaining.length) {
    released = ((await sql`update admin_work set assignee_id = null, version = version + 1, updated_at = now() where assignee_id = ${user} returning object_id`) as unknown[]).length;
    sessions = ((await sql`delete from session where "userId" = ${user} returning id`) as unknown[]).length;
  }
  await audit(staff, { action: "staff.revoke", type: "member", id: user, reason: text(form, "reason", 300), after: { preset, work_released: released, sessions_revoked: sessions } });
  revalidatePath("/manage/settings/");
  done(form, FALLBACK, remaining.length ? "Role removed." : `Role removed. They no longer have portal access; ${released} open item${released === 1 ? "" : "s"} unassigned and ${sessions} session${sessions === 1 ? "" : "s"} ended.`);
}

export async function saveCommitment(form: FormData) {
  const staff = await assertCap("settings.staff");
  const type = String(form.get("type") ?? "");
  const hours = Math.trunc(Number(form.get("hours") ?? 0));
  const active = form.get("active") === "on";
  if (!/^[a-z]{2,20}$/.test(type) || hours < 1 || hours > 24 * 30) done(form, "/manage/settings/?tab=commitments", "Hours must be between 1 and 720.", "err");
  const [old] = (await sql`select hours, active from admin_sla where type = ${type}`) as { hours: number; active: boolean }[];
  if (!old) done(form, "/manage/settings/?tab=commitments", "Unknown queue type.", "err");
  await sql`update admin_sla set hours = ${hours}, active = ${active} where type = ${type}`;
  await audit(staff, { action: "settings.commitment", type: "setting", id: `sla:${type}`, before: old, after: { hours, active } });
  revalidatePath("/manage/settings/");
  done(form, "/manage/settings/?tab=commitments", "Commitment saved.");
}
