import "server-only";
import { cache } from "react";
import { sql } from "@/lib/db";
import type { Cap } from "@/lib/admin/permissions";

/**
 * Typed registry for platform settings stored in admin_settings. Each setting names its scope, the permission that
 * edits it, how it's validated and whether anything reads it yet ("applied") or it's only stored. Settings owned by
 * a module (gig fees, job prices, iCount policy, token rules) aren't duplicated here: Settings links to the module.
 */
export type Scope = "platform" | "module" | "personal" | "external";
export type Effect = { status: "applied" | "stored" | "external"; text: string };
export type FieldErr = Record<string, string>;

// "UTC" comes first: Intl's list leaves it out, and a select whose stored value is missing silently picks the first option.
export const ZONES: string[] = (() => { try { return ["UTC", ...(Intl as unknown as { supportedValuesOf(k: string): string[] }).supportedValuesOf("timeZone").filter((z) => z !== "UTC")]; } catch { return ["UTC"]; } })();
export const isZone = (z: string) => z === "UTC" || ZONES.includes(z);
export const CURRENCIES = ["USD", "GBP", "EUR", "CAD", "NGN", "GHS", "KES", "ZAR"] as const;
export const DATE_FORMATS: [string, string][] = [["MMM d, yyyy", "Dec 2, 2026"], ["d MMM yyyy", "2 Dec 2026"], ["yyyy-MM-dd", "2026-12-02"], ["MM/dd/yyyy", "12/02/2026"], ["dd/MM/yyyy", "02/12/2026"]];
export const LANGUAGES: [string, string][] = [["en", "English"]];

export type Identity = { name: string; url: string; tagline: string; description: string };
export type Regional = { language: string; currency: string; date_format: string; time_format: "12h" | "24h" };
export type Maintenance = { on: boolean; message: string; areas: "all_public" };

/** Sections saved together, atomically, with the keys they own. */
export const SECTIONS = {
  identity: { cap: "settings.system" as Cap, keys: ["platform_identity"], label: "Platform identity" },
  regional: { cap: "settings.system" as Cap, keys: ["reporting_timezone", "regional_defaults"], label: "Regional defaults" },
  publishing: { cap: "settings.system" as Cap, keys: ["attribution_default"], label: "Publishing preferences" },
  security: { cap: "settings.system" as Cap, keys: ["admin_idle_minutes", "invite_expiry_days"], label: "Security policy" },
  notifications: { cap: "settings.staff" as Cap, keys: ["notification_rules"], label: "Notification rules" },
} as const;
export type SectionKey = keyof typeof SECTIONS;

export const EFFECTS: Record<string, Effect> = {
  platform_identity: { status: "applied", text: "Default title and description of pages served by the new app. Pages still served by WordPress use WordPress's own settings." },
  reporting_timezone: { status: "applied", text: "Day boundaries for Dashboard periods (Today, This month). Stored timestamps are never rewritten; other admin times are labelled UTC." },
  regional_defaults: { status: "stored", text: "Saved for admin displays. Not read by any screen yet, and a reporting currency never converts amounts: each transaction keeps its own currency." },
  attribution_default: { status: "stored", text: "Default for new submissions only. Submission forms still run on WordPress, so nothing reads it yet. A contributor's own choice always wins, and changing it never reveals anyone already anonymous." },
  admin_idle_minutes: { status: "applied", text: "Ends a portal session after this many minutes without portal activity (checked on the server on every page). 0 turns it off." },
  invite_expiry_days: { status: "applied", text: "How long a new invitation link works." },
  notification_rules: { status: "applied", text: "Which in-app notices appear in the header bell. Email and SMS aren't connected." },
  maintenance: { status: "applied", text: "Public pages show a maintenance notice with a 503 status. /manage, sign-in and APIs keep working." },
};

type Row = { key: string; value: unknown; version: number; updated_at: string; updated_by: string | null; actor: string | null };

export const getSettings = cache(async (keys: string[]) => {
  const rows = (await sql`select s.key, s.value, s.version, s.updated_at, s.updated_by, u.name actor from admin_settings s left join "user" u on u.id = s.updated_by where s.key = any(${keys})`) as Row[];
  return Object.fromEntries(rows.map((r) => [r.key, r])) as Record<string, Row | undefined>;
});

export async function setting<T>(key: string, fallback: T): Promise<T> {
  try {
    const [r] = (await sql`select value from admin_settings where key = ${key}`) as { value: T }[];
    return r ? r.value : fallback;
  } catch { return fallback; }
}

export const IDENTITY_FALLBACK: Identity = { name: "Tokunbo Central", url: "https://tokunbocentral.com", tagline: "African Roots. Global Living.", description: "A global media, community, and resource platform for Africans in the diaspora." };

/** JSON with object keys sorted, so a jsonb value read back from Postgres compares equal to the same value parsed from a form. */
export const stable = (v: unknown): string => v && typeof v === "object" && !Array.isArray(v)
  ? `{${Object.keys(v as object).sort().map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`).join(",")}}`
  : Array.isArray(v) ? `[${v.map(stable).join(",")}]` : JSON.stringify(v);

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/** Parses and validates one section from a form. Returns the new values per key, or field errors keyed by input name. */
export function parseSection(section: SectionKey, f: FormData): { values: Record<string, unknown>; errors: FieldErr } {
  const e: FieldErr = {};
  if (section === "identity") {
    const v: Identity = { name: str(f, "name"), url: str(f, "url"), tagline: str(f, "tagline"), description: str(f, "description") };
    if (v.name.length < 2 || v.name.length > 80) e.name = "Enter a name between 2 and 80 characters.";
    try { const u = new URL(v.url); if (u.protocol !== "https:" || u.pathname.length > 1 || u.search) e.url = "Use the site's https address with no path, like https://tokunbocentral.com."; } catch { e.url = "Enter a full https address."; }
    if (v.tagline.length > 120) e.tagline = "Keep the tagline under 120 characters.";
    if (v.description.length < 20 || v.description.length > 300) e.description = "Write 20 to 300 characters; search engines show about 155.";
    if (/<|>/.test(v.name + v.tagline + v.description)) e.description = e.description ?? "Plain text only: remove < and >.";
    return { values: { platform_identity: { ...v, url: v.url.replace(/\/$/, "") } }, errors: e };
  }
  if (section === "regional") {
    const tz = str(f, "timezone");
    const v: Regional = { language: str(f, "language"), currency: str(f, "currency"), date_format: str(f, "date_format"), time_format: str(f, "time_format") === "24h" ? "24h" : "12h" };
    if (!isZone(tz)) e.timezone = "Choose a timezone from the list.";
    if (!LANGUAGES.some(([k]) => k === v.language)) e.language = "Only English is available.";
    if (!(CURRENCIES as readonly string[]).includes(v.currency)) e.currency = "Choose a supported currency.";
    if (!DATE_FORMATS.some(([k]) => k === v.date_format)) e.date_format = "Choose a date format.";
    return { values: { reporting_timezone: tz, regional_defaults: v }, errors: e };
  }
  if (section === "publishing") {
    const a = f.getAll("attribution").includes("shown") ? "shown" : "anonymous";
    return { values: { attribution_default: a }, errors: e };
  }
  if (section === "security") {
    const idle = Number(str(f, "idle")); const exp = Number(str(f, "invite_days"));
    if (!Number.isInteger(idle) || (idle !== 0 && (idle < 15 || idle > 1440))) e.idle = "Use 0 (off) or 15 to 1,440 minutes.";
    if (!Number.isInteger(exp) || exp < 1 || exp > 30) e.invite_days = "Use 1 to 30 days.";
    return { values: { admin_idle_minutes: idle, invite_expiry_days: exp }, errors: e };
  }
  // notifications: one checkbox per event; unchecked means muted for everyone.
  const rules: Record<string, { inapp: boolean }> = {};
  for (const [k] of NOTICE_EVENTS) rules[k] = { inapp: f.get(`n_${k}`) === "on" };
  return { values: { notification_rules: rules }, errors: e };
}

/**
 * Saves several keys in one statement: either every key is written (each version + 1) or, if any key changed since
 * the form loaded, none is. Returns the conflicting keys.
 */
export async function saveAtomic(values: Record<string, unknown>, expected: Record<string, number>, actor: string) {
  const vals = JSON.stringify(values); const exp = JSON.stringify(expected);
  const [r] = (await sql`with input as (select key, value from jsonb_each(${vals}::jsonb)),
      bad as (select i.key from input i left join admin_settings s on s.key = i.key where coalesce(s.version, 0) <> coalesce((${exp}::jsonb ->> i.key)::int, 0)),
      up as (insert into admin_settings (key, value, version, updated_by, updated_at) select key, value, 1, ${actor}, now() from input where not exists (select 1 from bad)
        on conflict (key) do update set value = excluded.value, version = admin_settings.version + 1, updated_by = excluded.updated_by, updated_at = now() returning key, version)
    select coalesce((select array_agg(key) from bad), '{}') bad, coalesce((select jsonb_object_agg(key, version) from up), '{}') versions`) as { bad: string[]; versions: Record<string, number> }[];
  return r!;
}

/** In-app notices the header bell can show (see lib/admin/notify.ts). Email and SMS aren't connected. */
export const NOTICE_EVENTS: [string, string, string, boolean][] = [
  ["overdue", "Overdue reviews", "Reviewers (queue.review)", false],
  ["assigned", "Items assigned to you", "The assignee", false],
  ["support_new", "New support messages", "Support (support.handle)", false],
  ["support_mine", "Support tickets assigned to you", "The assignee", false],
  ["delivery_failed", "Member messages not delivered", "Support (support.handle)", false],
  ["appeals", "Open moderation appeals", "Moderators (community.moderate)", false],
  ["feeds", "Stale content feeds", "Editors (content.edit)", false],
  ["articles", "Articles waiting for review", "Editors (content.edit)", false],
];

/** Removes secrets and personal data from audit payloads before display. */
const SECRET = /(secret|token|password|hash|verifier|credential|api[_-]?key|card|iban|account_number|email|phone|ip)/i;
export function redact(v: unknown, depth = 0): unknown {
  if (depth > 4 || v == null) return v;
  if (Array.isArray(v)) return v.slice(0, 20).map((x) => redact(x, depth + 1));
  if (typeof v === "object") return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, SECRET.test(k) ? "[redacted]" : redact(x, depth + 1)]));
  if (typeof v === "string" && /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(v)) return v.replace(/([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*@/g, "$1•••@");
  return v;
}

/** Records one run of a background job; failures here never break the job itself. */
export async function recordJobRun(job: string, ok: boolean, detail: string) {
  try { await sql`insert into admin_job_runs (job, ok, detail) values (${job}, ${ok}, ${detail.slice(0, 300)})`; } catch { /* table missing before db/230 */ }
}
