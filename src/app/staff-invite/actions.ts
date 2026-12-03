"use server";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { auth } from "@/lib/auth";
import { PRESETS, type Preset } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";

/** Accepts an invitation for the signed-in member whose email matches it. No new account is ever created. */
export async function acceptInvite(form: FormData) {
  const t = String(form.get("t") ?? "");
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect(`/sign-in/?redirect_to=${encodeURIComponent(`/staff-invite/?t=${t}`)}`);
  const u = session.user as { id: string; name: string; email: string };
  const hash = createHash("sha256").update(t).digest("hex");
  const r = (await sql`update admin_invites set status = 'accepted', accepted_by = ${u.id}, accepted_at = now(), version = version + 1
    where token_hash = ${hash} and status = 'pending' and expires_at > now() and lower(email) = lower(${u.email}) returning id, preset, created_by`) as { id: number; preset: Preset; created_by: string | null }[];
  if (!r.length) redirect(`/staff-invite/?t=${encodeURIComponent(t)}&err=1`);
  const inv = r[0]!;
  if (inv.preset in PRESETS) await sql`insert into admin_staff_roles (user_id, preset, granted_by) values (${u.id}, ${inv.preset}, ${inv.created_by}) on conflict (user_id, preset) do update set expires_at = null, granted_at = now()`;
  await audit({ id: u.id, name: u.name, email: u.email, wpRole: "", presets: [], caps: new Set() }, { action: "staff.invite.accept", type: "admin_invite", id: inv.id, after: { preset: inv.preset } });
  redirect("/manage/?ok=" + encodeURIComponent(`Welcome. You now have ${PRESETS[inv.preset]?.label ?? "portal"} access.`));
}
