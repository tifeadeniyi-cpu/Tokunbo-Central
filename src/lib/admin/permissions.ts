import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";

/** Fine-grained capabilities. Every server action checks one of these, independent of what the navigation shows. */
export const CAPS = [
  "portal.view",
  "queue.review", "queue.assign",
  "members.view", "members.suspend", "members.pii", "members.view_as",
  "community.moderate",
  "support.handle",
  "content.edit", "content.publish",
  "directory.manage", "directory.publish", "directory.claims", "directory.transfer", "directory.verify", "directory.reviews",
  "directory.corrections", "directory.import", "directory.merge", "directory.entitlements", "directory.archive", "directory.export",
  "jobs.view", "jobs.edit", "jobs.publish", "jobs.safety", "jobs.close", "employers.view", "employers.restrict",
  "candidates.view", "candidates.resumes", "applications.view", "applications.support", "plans.manage", "credits.adjust", "jobs.export",
  "events.view", "events.edit", "events.publish", "events.import", "tickets.manage", "attendees.view", "checkin.manage", "organizers.manage", "events.export",
  "gigs.view", "gigs.edit", "gigs.publish", "providers.review", "bookings.manage", "bookings.disputes", "bookings.finance", "payouts.manage", "gigs.export",
  "artists.view", "artists.edit", "artists.publish", "artists.claims", "releases.manage", "placements.manage", "inquiries.view", "artists.export",
  "finance.view", "finance.transactions", "finance.refund", "finance.refund_execute", "finance.reconcile", "finance.export", "payouts.view",
  "tokens.view", "tokens.adjust", "recognition.view", "recognition.review", "recognition.publish", "nominations.manage", "consent.record",
  "redemptions.fulfill", "referrals.review", "token_rules.manage", "tiers.manage", "tokens.export",
  "comms.manage",
  "icount.view", "icount.quality", "icount.evidence", "icount.rules", "icount.draft", "icount.approve", "icount.publish",
  "icount.withdrawals", "icount.retention", "icount.survey_edit", "icount.survey_activate", "icount.permissions", "icount.export",
  "audit.view",
  "settings.staff", "settings.system",
] as const;
export type Cap = (typeof CAPS)[number];

export const PRESETS = {
  // iCount privacy caps are never implied by Owner: they come only from the iCount presets.
  owner: { label: "Owner / Super Admin", caps: CAPS.filter((c) => !c.startsWith("icount.")) as Cap[] },
  operations: { label: "Operations Manager", caps: ["portal.view", "queue.review", "queue.assign", "members.view", "members.view_as", "community.moderate", "support.handle", "directory.manage", "directory.publish", "directory.claims", "directory.verify", "directory.reviews", "directory.corrections", "directory.archive", "directory.export", "finance.view", "tokens.view", "audit.view", "jobs.view", "jobs.edit", "jobs.close", "employers.view", "candidates.view", "applications.view", "applications.support", "events.view", "events.edit", "attendees.view", "checkin.manage", "gigs.view", "gigs.edit", "providers.review", "bookings.manage", "artists.view", "artists.edit", "inquiries.view", "recognition.view", "redemptions.fulfill"] },
  editor: { label: "Editor / Content Manager", caps: ["portal.view", "queue.review", "content.edit", "content.publish", "artists.view", "artists.edit", "releases.manage", "placements.manage", "events.view", "recognition.view", "recognition.review", "recognition.publish", "nominations.manage", "consent.record", "redemptions.fulfill"] },
  moderator: { label: "Community Moderator", caps: ["portal.view", "queue.review", "community.moderate", "members.view", "members.suspend", "jobs.view", "jobs.safety", "providers.review", "artists.claims", "artists.view", "gigs.view", "events.view", "recognition.view", "recognition.review", "referrals.review", "tokens.view"] },
  marketplace: { label: "Marketplace Manager", caps: ["portal.view", "queue.review", "queue.assign", "directory.manage", "directory.publish", "directory.claims", "directory.verify", "directory.reviews", "directory.corrections", "directory.archive", "directory.export", "directory.import", "directory.merge", "jobs.view", "jobs.edit", "jobs.publish", "jobs.safety", "jobs.close", "employers.view", "employers.restrict", "candidates.view", "applications.view", "events.view", "events.edit", "events.publish", "events.import", "tickets.manage", "organizers.manage", "checkin.manage", "attendees.view", "gigs.view", "gigs.edit", "gigs.publish", "providers.review", "bookings.manage", "bookings.disputes", "artists.view", "artists.edit", "artists.publish", "artists.claims", "inquiries.view"] },
  growth: { label: "Campaign / Growth Manager", caps: ["portal.view", "comms.manage", "recognition.view", "nominations.manage", "redemptions.fulfill", "tokens.view"] },
  finance: { label: "Finance", caps: ["portal.view", "finance.view", "finance.transactions", "finance.refund", "finance.refund_execute", "finance.reconcile", "finance.export", "payouts.view", "tokens.view", "directory.entitlements", "jobs.view", "employers.view", "plans.manage", "credits.adjust", "events.view", "bookings.finance", "gigs.view", "bookings.disputes"] },
  support: { label: "Support Agent", caps: ["portal.view", "support.handle", "members.view", "members.view_as", "jobs.view", "employers.view", "candidates.view", "applications.view", "applications.support", "events.view", "attendees.view", "gigs.view", "bookings.manage", "artists.view", "inquiries.view", "recognition.view", "tokens.view"] },
  privacy: { label: "iCount Privacy Steward", caps: ["portal.view", "icount.view", "icount.quality", "icount.evidence", "icount.rules", "icount.draft", "icount.approve", "icount.publish", "icount.withdrawals", "icount.retention", "icount.survey_edit", "icount.survey_activate", "icount.permissions", "icount.export"] },
  icount_analyst: { label: "iCount Analyst", caps: ["portal.view", "icount.view", "icount.quality", "icount.draft", "icount.export"] },
  technical: { label: "Technical Administrator", caps: ["portal.view", "settings.system", "audit.view"] },
} satisfies Record<string, { label: string; caps: Cap[] }>;
export type Preset = keyof typeof PRESETS;
export const PRESET_KEYS = Object.keys(PRESETS) as Preset[];

/**
 * WordPress roles carried over by the migration keep working: administrators act as Owner, editors as
 * Editor + Moderator (they could already moderate reviews and forum posts). Extra presets are granted in
 * Settings → Team & roles and stored in admin_staff_roles.
 */
const WP_ROLE_PRESETS: Record<string, Preset[]> = { administrator: ["owner"], editor: ["editor", "moderator"] };

export type Staff = { id: string; name: string; email: string; wpRole: string; presets: Preset[]; caps: Set<Cap> };

export const getStaff = cache(async (): Promise<Staff | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const u = session.user as { id: string; name: string; email: string; role?: string };
  const sid = (session.session as { id: string }).id;
  // Deactivation and the optional inactivity timeout (Settings → Team & Security), checked on every request.
  try {
    const [g] = (await sql`select (select state from admin_staff_status where user_id = ${u.id}) state,
      (select (value #>> '{}')::int from admin_settings where key = 'admin_idle_minutes') idle,
      (select extract(epoch from now() - last_seen)::int from admin_activity where session_id = ${sid}) idle_for`) as { state: string | null; idle: number | null; idle_for: number | null }[];
    if (g?.state === "deactivated") return { id: u.id, name: u.name, email: u.email, wpRole: u.role ?? "", presets: [], caps: new Set<Cap>() };
    if (g?.idle && g.idle > 0 && g.idle_for != null && g.idle_for > g.idle * 60) {
      await sql`delete from session where id = ${sid}`;
      await sql`delete from admin_activity where session_id = ${sid}`;
      return null;
    }
    if (g?.idle_for == null || g.idle_for > 60) await sql`insert into admin_activity (session_id, user_id) values (${sid}, ${u.id}) on conflict (session_id) do update set last_seen = now()`;
  } catch { /* tables missing before db/230: no deactivation or timeout to apply */ }
  const granted = (await sql`select preset from admin_staff_roles where user_id = ${u.id}
    and (expires_at is null or expires_at > now())`) as { preset: Preset }[];
  const presets = [...new Set([...(WP_ROLE_PRESETS[u.role ?? ""] ?? []), ...granted.map((g) => g.preset).filter((p) => p in PRESETS)])];
  const caps = new Set<Cap>(presets.flatMap((p) => PRESETS[p].caps));
  return { id: u.id, name: u.name, email: u.email, wpRole: u.role ?? "", presets, caps };
});

/** For pages: sends visitors to sign in, and members without the capability to the portal home (or the site). */
export async function requireCap(cap: Cap, path: string): Promise<Staff> {
  const s = await getStaff();
  if (!s) redirect(`/sign-in/?redirect_to=${encodeURIComponent(path)}`);
  if (!s.caps.has("portal.view")) redirect("/");
  if (!s.caps.has(cap)) redirect(`/manage/?denied=${encodeURIComponent(cap)}`);
  return s;
}

/** For server actions: throws instead of redirecting, so a direct POST without the capability does nothing. */
export async function assertCap(cap: Cap): Promise<Staff> {
  const s = await getStaff();
  if (!s || !s.caps.has(cap)) throw new Error(`Not allowed: ${cap}`);
  return s;
}

export const can = (s: Staff, cap: Cap) => s.caps.has(cap);

/** People who can be assigned work: WordPress admins/editors plus anyone with a current portal preset. */
export async function staffUsers() {
  return (await sql`select u.id, u.name, u.email, u.role,
      coalesce(array_agg(r.preset) filter (where r.preset is not null), '{}') presets
    from "user" u left join admin_staff_roles r on r.user_id = u.id and (r.expires_at is null or r.expires_at > now())
    where u.role in ('administrator', 'editor') or r.preset is not null
    group by u.id order by u.name`) as { id: string; name: string; email: string; role: string; presets: Preset[] }[];
}
