import "server-only";
import { sql } from "@/lib/db";
import { PRESETS, type Preset, type Staff, type Cap } from "@/lib/admin/permissions";

const WP_PRESETS: Record<string, Preset[]> = { administrator: ["owner"], editor: ["editor", "moderator"] };
export const icountPresetKeys = () => (Object.keys(PRESETS) as Preset[]).filter((k) => PRESETS[k].caps.some((c) => c.startsWith("icount.")));

/**
 * Whether this person may hand out a role. They must already hold every non-iCount permission in it (nobody grants
 * what they can't do), and roles with iCount privacy permissions also need icount.permissions. Bootstrap: while
 * nobody holds an iCount role, an owner may grant the first one (audited like any grant).
 */
export async function canGrant(staff: Staff, preset: Preset): Promise<string | null> {
  const missing = PRESETS[preset].caps.filter((c) => !c.startsWith("icount.") && !staff.caps.has(c as Cap));
  if (missing.length) return `You can't grant ${PRESETS[preset].label}: it includes permissions you don't have (${missing.slice(0, 4).join(", ")}${missing.length > 4 ? "…" : ""}).`;
  if (!PRESETS[preset].caps.some((c) => c.startsWith("icount."))) return null;
  if (staff.caps.has("icount.permissions")) return null;
  const holders = (await sql`select 1 from admin_staff_roles where preset = any(${icountPresetKeys()}) and (expires_at is null or expires_at > now()) limit 1`) as unknown[];
  return holders.length === 0 ? null : "iCount roles can only be granted by someone with the iCount permissions capability.";
}

/** Everyone with portal access, with their effective roles and status. */
export async function team() {
  const rows = (await sql`select u.id, u.name, u.email, u.role, coalesce(st.state, 'active') state, st.reason status_reason, st.changed_at, st.version status_version,
      coalesce(array_agg(r.preset) filter (where r.preset is not null), '{}') presets,
      coalesce(json_object_agg(r.preset, r.expires_at) filter (where r.preset is not null), '{}') expires,
      (select max(s."createdAt") from session s where s."userId" = u.id) last_sign_in,
      (select count(*)::int from admin_work w where w.assignee_id = u.id) open_work
    from "user" u left join admin_staff_roles r on r.user_id = u.id and (r.expires_at is null or r.expires_at > now())
    left join admin_staff_status st on st.user_id = u.id
    where u.role in ('administrator','editor') or r.preset is not null or st.user_id is not null
    group by u.id, st.state, st.reason, st.changed_at, st.version order by u.name`) as { id: string; name: string; email: string; role: string; state: string; status_reason: string | null; changed_at: string | null; status_version: number | null; presets: Preset[]; expires: Record<string, string | null>; last_sign_in: string | null; open_work: number }[];
  return rows.map((r) => {
    const presets = [...new Set([...(WP_PRESETS[r.role] ?? []), ...r.presets.filter((p) => p in PRESETS)])] as Preset[];
    const caps = new Set<Cap>(presets.flatMap((p) => PRESETS[p].caps));
    return { ...r, presets, wpPresets: WP_PRESETS[r.role] ?? [], caps };
  });
}
export type Member = Awaited<ReturnType<typeof team>>[number];

/** Active people other than `except` who can manage staff. Used to stop the last administrator being removed. */
export async function otherAdmins(except: string) {
  return (await team()).filter((m) => m.id !== except && m.state === "active" && m.caps.has("settings.staff")).length;
}
