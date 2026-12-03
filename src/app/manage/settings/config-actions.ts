"use server";
import { createHash, randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath, revalidateTag } from "next/cache";
import { sql } from "@/lib/db";
import { auth } from "@/lib/auth";
import { assertCap, getStaff, PRESETS, type Preset } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";
import { done, text, ID } from "@/lib/admin/work";
import { SECTIONS, parseSection, saveAtomic, stable, isZone, NOTICE_EVENTS, type SectionKey, type FieldErr, type Maintenance } from "@/lib/admin/config";
import { canGrant, otherAdmins, team } from "@/lib/admin/grants";

export type FormState = { ok?: boolean; message?: string; errors?: FieldErr; conflict?: string[]; at?: number; link?: string };
const R = "/manage/settings/";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** Saves one settings section atomically, refusing it if any of its keys changed since the form loaded. */
export async function saveSection(_prev: FormState, form: FormData): Promise<FormState> {
  const sections = String(form.get("_section") ?? "").split(",").filter(Boolean) as SectionKey[];
  if (!sections.length || sections.some((s) => !(s in SECTIONS))) return { message: "Unknown section.", at: Date.now() };
  const staff = await getStaff();
  const denied = sections.filter((s) => !staff || !staff.caps.has(SECTIONS[s].cap));
  if (!staff || denied.length) return { message: `You don't have permission to change ${denied.map((s) => SECTIONS[s].label.toLowerCase()).join(" or ")}. Nothing was saved.`, at: Date.now() };
  const values: Record<string, unknown> = {}; const errors: FieldErr = {};
  for (const s of sections) { const r = parseSection(s, form); Object.assign(values, r.values); Object.assign(errors, r.errors); }
  if (Object.keys(errors).length) return { errors, message: `Fix ${Object.keys(errors).length === 1 ? "the highlighted field" : `${Object.keys(errors).length} highlighted fields`} before saving. Nothing was saved.`, at: Date.now() };
  let expected: Record<string, number> = {};
  try { expected = JSON.parse(String(form.get("_v") ?? "{}")); } catch { /* treated as a conflict below */ }
  const before = (await sql`select key, value from admin_settings where key = any(${Object.keys(values)})`) as { key: string; value: unknown }[];
  const changed = Object.keys(values).filter((k) => stable(before.find((b) => b.key === k)?.value) !== stable(values[k]));
  if (!changed.length) return { ok: true, message: "No changes to save.", at: Date.now() };
  const toSave = Object.fromEntries(changed.map((k) => [k, values[k]]));
  try {
    const r = await saveAtomic(toSave, Object.fromEntries(changed.map((k) => [k, expected[k] ?? 0])), staff.id);
    if (r.bad.length) return { conflict: r.bad, message: "Someone else saved these settings after you opened the page. Nothing was saved. Reload to see their changes, then apply yours again.", at: Date.now() };
  } catch (e) {
    console.error("[settings] save failed", e instanceof Error ? e.message : e);
    return { message: "Couldn't save. Nothing was changed; your edits are still in the form.", at: Date.now() };
  }
  await audit(staff, { action: "settings.save", type: "setting", id: sections.join(","), reason: `Changed: ${changed.join(", ")}`,
    before: Object.fromEntries(before.filter((b) => changed.includes(b.key)).map((b) => [b.key, b.value])), after: toSave });
  if (changed.includes("platform_identity")) revalidateTag("platform-settings");
  revalidatePath(R, "layout");
  return { ok: true, message: `Saved: ${changed.length} setting${changed.length === 1 ? "" : "s"} updated.`, at: Date.now() };
}

/** Maintenance mode needs the exact confirmation phrase, and is recorded on and off. */
export async function setMaintenance(form: FormData) {
  const staff = await assertCap("settings.system");
  const on = form.get("to") === "on";
  const phrase = on ? "TURN ON MAINTENANCE" : "TURN OFF MAINTENANCE";
  const message = text(form, "message", 400);
  const back = `${R}?tab=general&maint=1`;
  if (text(form, "confirm", 40).toUpperCase() !== phrase) done(form, back, `Type ${phrase} to confirm. Nothing changed.`, "err");
  if (message.length < 10 || /[<>]/.test(message)) done(form, back, "Write a plain-text message of at least 10 characters.", "err");
  const [cur] = (await sql`select value, version from admin_settings where key = 'maintenance'`) as { value: Maintenance; version: number }[];
  if (String(cur?.version ?? 0) !== String(form.get("version"))) done(form, back, "Maintenance settings changed since you opened this. Reload and try again.", "err");
  const next: Maintenance = { on, message, areas: "all_public" };
  const r = await saveAtomic({ maintenance: next }, { maintenance: cur?.version ?? 0 }, staff.id);
  if (r.bad.length) done(form, back, "Maintenance settings changed since you opened this. Reload and try again.", "err");
  await audit(staff, { action: on ? "settings.maintenance.on" : "settings.maintenance.off", type: "setting", id: "maintenance", reason: text(form, "reason", 300), before: cur?.value, after: next });
  revalidatePath(R, "layout");
  done(form, `${R}?tab=general`, on ? "Maintenance mode is on. Public pages show the notice within 30 seconds; the portal and sign-in still work." : "Maintenance mode is off. Public pages return within 30 seconds.");
}

/** Personal preferences: timezone override and muted in-app notices. Only ever the signed-in person's own. */
export async function savePrefs(_prev: FormState, form: FormData): Promise<FormState> {
  const staff = await getStaff();
  if (!staff || !staff.caps.has("portal.view")) return { message: "Sign in again.", at: Date.now() };
  const tz = String(form.get("my_tz") ?? "");
  if (tz && !isZone(tz)) return { errors: { my_tz: "Choose a timezone from the list." }, message: "Fix the highlighted field. Nothing was saved.", at: Date.now() };
  const muted = NOTICE_EVENTS.map(([k]) => k).filter((k) => form.get(`m_${k}`) !== "on");
  await sql`insert into admin_preferences (user_id, key, value) values (${staff.id}, 'timezone', ${JSON.stringify(tz)}::jsonb), (${staff.id}, 'muted_notices', ${JSON.stringify(muted)}::jsonb)
    on conflict (user_id, key) do update set value = excluded.value, version = admin_preferences.version + 1, updated_at = now()`;
  revalidatePath(R, "layout");
  return { ok: true, message: "Your preferences are saved.", at: Date.now() };
}

// ---------- Team & access ----------

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "tokunbocentral.com";
  return `${h.get("x-forwarded-proto") ?? "https"}://${host}`;
}

/** Creates an invitation and returns its link once. The link is never stored or logged: only its hash is. */
export async function inviteStaff(_prev: FormState, form: FormData): Promise<FormState> {
  const staff = await getStaff();
  if (!staff || !staff.caps.has("settings.staff")) return { message: "You don't have permission to invite administrators.", at: Date.now() };
  const email = text(form, "email", 200).toLowerCase();
  const name = text(form, "name", 120);
  const preset = String(form.get("preset") ?? "") as Preset;
  const errors: FieldErr = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = "Enter a valid email address.";
  if (!(preset in PRESETS)) errors.preset = "Choose a role.";
  if (Object.keys(errors).length) return { errors, message: "Fix the highlighted fields. No invitation was created.", at: Date.now() };
  const why = await canGrant(staff, preset);
  if (why) return { errors: { preset: why }, message: why, at: Date.now() };
  const [existing] = (await sql`select u.id, (select count(*)::int from admin_staff_roles r where r.user_id = u.id and r.preset = ${preset} and (r.expires_at is null or r.expires_at > now())) has
    from "user" u where lower(u.email) = ${email} limit 1`) as { id: string; has: number }[];
  if (existing?.has) return { errors: { preset: "This person already has that role." }, message: "Nothing to invite: they already have that role.", at: Date.now() };
  const days = Math.max(1, Math.min(30, Number(((await sql`select (value #>> '{}')::int d from admin_settings where key = 'invite_expiry_days'`) as { d: number }[])[0]?.d ?? 7)));
  await sql`update admin_invites set status = 'expired', version = version + 1 where status = 'pending' and expires_at <= now()`;
  const token = randomBytes(24).toString("base64url");
  let id: number;
  try {
    const ins = (await sql`insert into admin_invites (email, name, preset, token_hash, expires_at, created_by) values (${email}, ${name}, ${preset}, ${sha(token)}, now() + make_interval(days => ${days}), ${staff.id}) returning id`) as { id: number }[];
    id = ins[0]!.id;
  } catch {
    return { errors: { email: "There's already a pending invitation for this email." }, message: "Resend or revoke the existing invitation instead.", at: Date.now() };
  }
  await audit(staff, { action: "staff.invite", type: "admin_invite", id, after: { preset, expires_days: days, existing_account: Boolean(existing) } });
  revalidatePath(R);
  return { ok: true, message: `Invitation created for ${PRESETS[preset].label}. Email isn't connected, so copy this link and send it yourself. It works once, for ${days} day${days === 1 ? "" : "s"}, and only for someone signed in as ${email}.`, link: `${await origin()}/staff-invite/?t=${token}`, at: Date.now() };
}

/** Issues a fresh link for a pending invitation; the old link stops working. */
export async function resendInvite(_prev: FormState, form: FormData): Promise<FormState> {
  const staff = await getStaff();
  if (!staff || !staff.caps.has("settings.staff")) return { message: "You don't have permission.", at: Date.now() };
  const id = Number(form.get("invite"));
  const token = randomBytes(24).toString("base64url");
  const days = Math.max(1, Math.min(30, Number(((await sql`select (value #>> '{}')::int d from admin_settings where key = 'invite_expiry_days'`) as { d: number }[])[0]?.d ?? 7)));
  const r = (await sql`update admin_invites set token_hash = ${sha(token)}, expires_at = now() + make_interval(days => ${days}), resent_at = now(), version = version + 1
    where id = ${id} and status in ('pending','expired') and version = ${Number(form.get("version"))} returning email, preset`) as { email: string; preset: Preset }[];
  if (!r.length) return { message: "This invitation changed or was accepted or revoked. Reload the list.", at: Date.now() };
  await sql`update admin_invites set status = 'pending' where id = ${id}`;
  await audit(staff, { action: "staff.invite.resend", type: "admin_invite", id });
  revalidatePath(R);
  return { ok: true, message: `New link for ${r[0]!.email}. The previous link no longer works.`, link: `${await origin()}/staff-invite/?t=${token}`, at: Date.now() };
}

export async function revokeInvite(form: FormData) {
  const staff = await assertCap("settings.staff");
  const id = Number(form.get("invite"));
  const r = (await sql`update admin_invites set status = 'revoked', revoked_at = now(), version = version + 1 where id = ${id} and status = 'pending' returning id`) as unknown[];
  if (!r.length) done(form, `${R}?tab=team&view=invites`, "That invitation is no longer pending.", "err");
  await audit(staff, { action: "staff.invite.revoke", type: "admin_invite", id });
  revalidatePath(R);
  done(form, `${R}?tab=team&view=invites`, "Invitation revoked. Its link no longer works.");
}

/**
 * Removes portal access without touching the member account, authorship or audit history. Open assignments return to
 * the unassigned queue. Refused for yourself, for someone with permissions you don't have, and for the last person
 * who can manage staff.
 */
export async function setStaffState(form: FormData) {
  const staff = await assertCap("settings.staff");
  const user = String(form.get("user") ?? "");
  const to = form.get("to") === "active" ? "active" : "deactivated";
  const reason = text(form, "reason", 300);
  const back = `${R}?tab=team&member=${encodeURIComponent(user)}`;
  if (!ID.test(user)) done(form, back, "Unknown person.", "err");
  if (user === staff.id) done(form, back, "You can't change your own access. Ask another administrator.", "err");
  const m = (await team()).find((x) => x.id === user);
  if (!m) done(form, back, "That person has no portal access to change.", "err");
  const beyond = [...m.caps].filter((c) => !c.startsWith("icount.") && !staff.caps.has(c));
  if (beyond.length) done(form, back, `They have permissions you don't (${beyond.slice(0, 3).join(", ")}), so an administrator with those permissions must do this.`, "err");
  if (to === "deactivated") {
    if (reason.length < 5) done(form, back, "Record why access is being removed.", "err");
    if (m.caps.has("settings.staff") && (await otherAdmins(user)) < 1) done(form, back, "They're the last person who can manage staff. Give someone else that access first.", "err");
  }
  const r = (await sql`insert into admin_staff_status (user_id, state, reason, changed_by) values (${user}, ${to}, ${reason}, ${staff.id})
    on conflict (user_id) do update set state = excluded.state, reason = excluded.reason, changed_by = excluded.changed_by, changed_at = now(), version = admin_staff_status.version + 1
    where admin_staff_status.version = ${Number(form.get("version") ?? 0)} or ${Number(form.get("version") ?? 0)} = 0 returning version`) as unknown[];
  if (!r.length) done(form, back, "Their access changed since you opened this. Reload and try again.", "err");
  let released = 0;
  if (to === "deactivated") {
    released = ((await sql`update admin_work set assignee_id = null, version = version + 1, updated_at = now() where assignee_id = ${user} returning object_id`) as unknown[]).length;
    await sql`delete from admin_activity where user_id = ${user}`;
  }
  await audit(staff, { action: to === "active" ? "staff.reactivate" : "staff.deactivate", type: "member", id: user, reason, after: { work_released: released } });
  revalidatePath(R);
  done(form, back, to === "active" ? `${m.name}'s portal access is restored with the roles they still hold.` : `${m.name} no longer has portal access (effective on their next page load). ${released} open item${released === 1 ? "" : "s"} returned to the unassigned queue. Their member account and history are unchanged.`);
}

// ---------- Pricing ----------

/** Changes a job product's current price or availability. Past payments keep the amount they were charged. */
export async function saveJobProduct(_prev: FormState, form: FormData): Promise<FormState> {
  const staff = await getStaff();
  if (!staff || !staff.caps.has("plans.manage")) return { message: "Changing prices needs the Manage Plans permission.", at: Date.now() };
  const key = String(form.get("key") ?? "");
  const name = text(form, "name", 80);
  const raw = String(form.get("amount") ?? "").replace(/[$,\s]/g, "");
  const amount = /^\d{1,6}(\.\d{1,2})?$/.test(raw) ? Number(raw) : NaN;
  const active = form.get("active") === "on";
  const reason = text(form, "reason", 300);
  const errors: FieldErr = {};
  if (name.length < 3) errors.name = "Enter a public name.";
  if (!Number.isFinite(amount) || amount > 100000) errors.amount = "Enter a non-negative amount with at most two decimals.";
  if (reason.length < 5) errors.reason = "Record why it changes.";
  if (Object.keys(errors).length) return { errors, message: "Fix the highlighted fields. Nothing was saved.", at: Date.now() };
  const minor = Math.round(amount * 100);
  const [cur] = (await sql`select name, price_minor, active, updated_at from job_products where key = ${key}`) as { name: string; price_minor: number; active: boolean; updated_at: string }[];
  if (!cur) return { message: "Unknown product.", at: Date.now() };
  if (new Date(cur.updated_at).toISOString() !== String(form.get("version"))) return { conflict: ["price"], message: "Someone changed this product after you opened it. Nothing was saved. Reload to see the current values.", at: Date.now() };
  await sql`update job_products set name = ${name}, price_minor = ${minor}, active = ${active}, updated_at = now() where key = ${key}`;
  if (minor !== cur.price_minor) await sql`insert into job_product_prices (product_key, price_minor, effective_from, source) values (${key}, ${minor}, now(), 'admin')`;
  await audit(staff, { action: "plans.product.save", type: "job_product", id: key, reason, before: { name: cur.name, price_minor: cur.price_minor, active: cur.active }, after: { name, price_minor: minor, active } });
  revalidatePath(R);
  return { ok: true, message: `${name} saved. New purchases on this app would use it; past payments keep what they were charged.`, at: Date.now() };
}

// ---------- Integrations ----------

type Check = { state: "connected" | "degraded" | "disconnected" | "not_configured" | "unknown"; detail: string; ms?: number };
async function timed<T>(f: () => Promise<T>) { const t = Date.now(); const v = await f(); return { v, ms: Date.now() - t }; }

/** Runs a real check for services the app talks to, and records the result. Never includes credentials. */
export async function testIntegration(form: FormData) {
  const staff = await assertCap("settings.system");
  const svc = String(form.get("service") ?? "");
  let c: Check;
  try {
    if (svc === "database") { const { ms } = await timed(() => sql`select 1`); c = { state: ms > 1500 ? "degraded" : "connected", detail: `Query answered in ${ms} ms`, ms }; }
    else if (svc === "auth") {
      if (!process.env.BETTER_AUTH_SECRET) c = { state: "not_configured", detail: "BETTER_AUTH_SECRET isn't set" };
      else { const { v, ms } = await timed(() => sql`select count(*)::int n from session where "expiresAt" > now()`); c = { state: "connected", detail: `Session store readable · ${(v as { n: number }[])[0]!.n} active sessions`, ms }; }
    } else if (svc === "wordpress") {
      const o = process.env.WP_ORIGIN;
      if (!o) c = { state: "not_configured", detail: "WP_ORIGIN isn't set" };
      else {
        const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 8000);
        const { v, ms } = await timed(() => fetch(`${o.replace(/\/$/, "")}/wp-json/`, { method: "GET", signal: ctl.signal, cache: "no-store" }).finally(() => clearTimeout(tm)));
        c = v.ok ? { state: ms > 3000 ? "degraded" : "connected", detail: `WordPress REST answered ${v.status} in ${ms} ms`, ms } : { state: v.status >= 500 ? "disconnected" : "degraded", detail: `WordPress REST answered ${v.status}`, ms };
      }
    } else if (svc === "cron") {
      const [r] = (await sql`select max(ran_at) last, bool_and(ok) filter (where ran_at > now() - interval '1 hour') ok_hour from admin_job_runs`) as { last: string | null; ok_hour: boolean | null }[];
      const age = r?.last ? (Date.now() - new Date(r.last).getTime()) / 60000 : null;
      c = age == null ? { state: "unknown", detail: "No job runs recorded yet (recording starts with this release)" } : age > 30 ? { state: "disconnected", detail: `Last run ${Math.round(age)} minutes ago; jobs run every 5 minutes` } : r!.ok_hour === false ? { state: "degraded", detail: "A run failed in the last hour" } : { state: "connected", detail: `Last run ${Math.round(age)} minute(s) ago` };
    } else c = { state: "not_configured", detail: "No connection in this app to check" };
  } catch (e) {
    c = { state: "disconnected", detail: `Check failed: ${(e instanceof Error ? e.name : "error")}` };
  }
  await sql`insert into admin_integration_checks (service, state, detail, latency_ms, checked_by) values (${svc}, ${c.state}, ${c.detail}, ${c.ms ?? null}, ${staff.id})`;
  await audit(staff, { action: "integration.test", type: "integration", id: svc, after: { state: c.state } });
  revalidatePath(R);
  done(form, `${R}?tab=integrations&svc=${svc}`, `${svc}: ${c.state.replace("_", " ")}. ${c.detail}.`, c.state === "connected" ? "ok" : "err");
}

// ---------- Security ----------

/** Ends one session. Your own sessions, or (with settings.system) a staff member's. The token is never shown. */
export async function revokeSession(form: FormData) {
  const staff = await assertCap("portal.view");
  const id = String(form.get("session") ?? "");
  const back = `${R}?tab=security&sec=sessions`;
  const cur = await auth.api.getSession({ headers: await headers() });
  if (cur && (cur.session as { id: string }).id === id) done(form, back, "That's this session. Use Sign out instead.", "err");
  const [s] = (await sql`select "userId" uid from session where id = ${id}`) as { uid: string }[];
  if (!s) done(form, back, "That session has already ended.", "err");
  if (s.uid !== staff.id) {
    if (!staff.caps.has("settings.system")) done(form, back, "You can only end your own sessions.", "err");
    if (!(await team()).some((m) => m.id === s.uid)) done(form, back, "Member sessions are managed in Members.", "err");
  }
  await sql`delete from session where id = ${id}`;
  await sql`delete from admin_activity where session_id = ${id}`;
  await audit(staff, { action: "security.session.revoke", type: "member", id: s.uid });
  revalidatePath(R);
  done(form, back, "Session ended. That device must sign in again.");
}

export async function signOutOthers(form: FormData) {
  const staff = await assertCap("portal.view");
  const cur = await auth.api.getSession({ headers: await headers() });
  const sid = cur ? (cur.session as { id: string }).id : "";
  const n = ((await sql`delete from session where "userId" = ${staff.id} and id <> ${sid} returning id`) as unknown[]).length;
  await audit(staff, { action: "security.session.revoke_others", type: "member", id: staff.id, after: { sessions: n } });
  revalidatePath(R);
  done(form, `${R}?tab=security&sec=sessions`, `${n} other session${n === 1 ? "" : "s"} ended.`);
}
