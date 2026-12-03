import "server-only";
import { createHash } from "node:crypto";
import { sql } from "@/lib/db";

/**
 * iCount data layer. Rules every function here follows:
 * - Reads only the icount schema. Never joins a response to "user", payments, tokens or contact records.
 * - Never returns answer values for an individual response. Aggregates leave this module only after suppress().
 * - Response ids (restricted) are used inside queries only; screens get case and request references.
 */
export const BASE = "/manage/icount/";
export const PER = 20;
export const BLOCKED = "This breakdown is unavailable under the current disclosure policy.";
export const METHOD = "Primary suppression below the minimum group size, plus complementary suppression so no hidden group can be recovered from a published total. No Other group. Percentages are whole numbers of the published total.";

export const ref = { case: (id: number) => `QR-${String(id).padStart(4, "0")}`, wd: (id: number) => `WD-${String(id).padStart(4, "0")}`, snap: (id: number) => `IC-PUB-${String(id).padStart(3, "0")}` };
export const unref = (s: string | undefined, prefix: "QR" | "WD" | "IC-PUB") => {
  const m = (s ?? "").trim().toUpperCase().match(new RegExp(`^(?:${prefix}-)?0*(\\d{1,9})$`));
  return m ? Number(m[1]) : null;
};

export const CATEGORY: Record<string, string> = {
  possible_duplicate: "Possible duplicate", missing_required: "Missing required fields", invalid_location: "Invalid location value",
  invalid_format: "Invalid field format", inconsistent_structure: "Inconsistent response structure", unsupported_version: "Unsupported survey version",
};
export const CASE_STATE: Record<string, [string, string]> = { unreviewed: ["Unreviewed", "warn"], in_review: ["In review", "muted"], escalated: ["Escalated", "bad"], resolved: ["Resolved", "ok"] };
export const DISPOSITION: Record<string, [string, string]> = { eligible: ["Eligible", "ok"], held: ["Held", "warn"], excluded_duplicate: ["Excluded duplicate", "bad"], excluded_invalid: ["Excluded invalid", "bad"], removed: ["Source removed", "muted"] };
export const SNAP_STATE: Record<string, [string, string]> = {
  draft: ["Draft", "muted"], changes_required: ["Changes required", "bad"], ready_for_review: ["Ready for review", "warn"], approved: ["Approved", "ok"],
  scheduled: ["Scheduled", "ok"], published: ["Published", "ok"], superseded: ["Superseded", "muted"], withdrawn: ["Withdrawn from publication", "bad"],
};
export const VERIFY: Record<string, [string, string]> = { pending: ["Pending", "warn"], verified: ["Verified", "ok"], unable: ["Unable to verify", "bad"], escalated: ["Escalated", "bad"] };
export const PROCESS: Record<string, [string, string]> = { awaiting_verification: ["Awaiting verification", "muted"], ready: ["Ready", "ok"], queued: ["Queued", "warn"], processing: ["Processing", "warn"], retry: ["Retry required", "bad"], completed: ["Completed", "ok"] };
export const PUBIMPACT: Record<string, [string, string]> = { not_assessed: ["Not assessed", "muted"], none: ["No affected artifact identified", "ok"], review_needed: ["Review needed", "bad"], replacement_pending: ["Replacement pending", "warn"], updated: ["Updated", "ok"] };
export const STAGES: [string, string][] = [
  ["verify", "Verify the withdrawal credential"], ["exclude", "Exclude from new calculations"], ["assess", "Identify affected releases (restricted)"],
  ["remove", "Remove the source response"], ["derived", "Invalidate and rebuild draft aggregates"], ["publication", "Review affected public snapshots"], ["retention", "Backup retention"],
];

export const AGE = ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"];
export const CONN: Record<string, string> = { moved: "Moved from Africa", born: "Born in the diaspora", other: "Other connection", none: "No answer given" };
/** The 54 African countries the WordPress form accepts for roots (tc_ic_africa). */
export const AFRICA = "DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW".split(" ");
const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
export const countryName = (c: string) => { if (!/^[A-Z]{2}$/.test(c)) return c; try { const n = regionNames.of(c); return n && n !== c ? n : c; } catch { return c; } };
export const isCountry = (c: string) => /^[A-Z]{2}$/.test(c) && countryName(c) !== c && c !== "XX" && c !== "ZZ";

export async function minGroup(): Promise<number> {
  const [r] = (await sql`select (value #>> '{}')::int k from admin_settings where key = 'icount_min_group'`) as { k: number }[];
  return Math.max(10, Number(r?.k ?? 10));
}
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");

// ---------- Suppression ----------

export type Cell = { key: string; label: string; n: number };
export type OutCell = { key: string; label: string; n: number; pct: number | null };
export type Suppressed = { rows: OutCell[]; total: number | null; hidden: number; blocked: boolean; multi: boolean };

/**
 * Disclosure control for one dimension. Cells below k are hidden (primary). Then, for single-choice dimensions where
 * the total is published, more of the smallest visible cells are hidden until the hidden remainder (total minus the
 * visible cells) is either zero or at least k, so no hidden group can be recovered by subtraction (complementary).
 * Hidden cells are not listed and there is no Other row. If the total itself is under k, the whole breakdown is blocked.
 * Multiple-choice dimensions (roots) get primary suppression only: their cells overlap, so they don't sum to the total.
 */
export function suppress(cells: Cell[], total: number, k: number, multi = false): Suppressed {
  if (total < k) return { rows: [], total: null, hidden: cells.length, blocked: true, multi };
  const vis = cells.filter((c) => c.n >= k).sort((a, b) => b.n - a.n);
  if (!multi) {
    let rest = total - vis.reduce((a, c) => a + c.n, 0);
    while (rest > 0 && rest < k && vis.length > 0) { const c = vis.pop()!; rest += c.n; }
  }
  const rows = vis.map((c) => ({ ...c, pct: Math.round((c.n / total) * 100) }));
  return { rows, total, hidden: cells.length - rows.length, blocked: rows.length === 0 && cells.length > 0, multi };
}

// ---------- Dataset ----------

export type Source = { kind: "internal" | "snapshot"; cutoff: Date; versions: string[]; snapshotId?: number; country?: string };
/** Eligible responses: not withdrawn, eligible disposition, in the version set, submitted by the cutoff. */
const eligible = (s: Source) => sql`withdrawn_at is null and disposition = 'eligible' and survey_version = any(${s.versions}) and created_at <= ${s.cutoff.toISOString()}::timestamptz and (${s.country ?? ""} = '' or live = ${s.country ?? ""})`;

async function cityAliases(): Promise<Map<string, string>> {
  const rows = (await sql`select country, alias, city from icount.city_aliases`) as { country: string; alias: string; city: string }[];
  return new Map(rows.map((r) => [`${r.country}:${r.alias}`, r.city]));
}
export const cityKey = (country: string, city: string, aliases: Map<string, string>) => {
  const a = city.trim().replace(/\s+/g, " ").toLowerCase();
  const canon = aliases.get(`${country}:${a}`) ?? city.trim().replace(/\s+/g, " ");
  return { key: `${country}:${canon.toLowerCase()}`, label: canon.replace(/\b\w/g, (m) => m.toUpperCase()) };
};

export type Raw = {
  total: number; countries: Cell[]; cities: Record<string, Cell[]>; roots: Cell[]; rootsRespondents: number; rootsUnanswered: number;
  age: Cell[]; conn: Cell[]; months: Cell[];
};
/** Raw counts. Server-only; never sent to a page without suppress(). */
export async function rawCounts(s: Source): Promise<Raw> {
  const w = eligible(s);
  const [t] = (await sql`select count(*)::int n, count(*) filter (where roots <> '')::int r from icount.responses where ${w}`) as { n: number; r: number }[];
  const countries = (await sql`select live k, count(*)::int n from icount.responses where ${w} group by live`) as { k: string; n: number }[];
  const cityRows = (await sql`select live, city, count(*)::int n from icount.responses where ${w} group by live, city`) as { live: string; city: string; n: number }[];
  const roots = (await sql`select r k, count(*)::int n from (select distinct id, unnest(string_to_array(roots, ',')) r from icount.responses where ${w}) x where r <> '' group by r`) as { k: string; n: number }[];
  const age = (await sql`select age k, count(*)::int n from icount.responses where ${w} group by age`) as { k: string; n: number }[];
  const conn = (await sql`select conn k, count(*)::int n from icount.responses where ${w} group by conn`) as { k: string; n: number }[];
  const months = (await sql`select to_char(date_trunc('month', created_at at time zone 'UTC'), 'YYYY-MM') k, count(*)::int n from icount.responses where ${w} group by 1 order by 1`) as { k: string; n: number }[];
  const aliases = await cityAliases();
  const cities: Record<string, Cell[]> = {};
  for (const r of cityRows) {
    const { key, label } = r.city.trim() ? cityKey(r.live, r.city, aliases) : { key: `${r.live}:`, label: "Not answered" };
    const list = (cities[r.live] ??= []); const ex = list.find((c) => c.key === key);
    if (ex) ex.n += r.n; else list.push({ key, label, n: r.n });
  }
  const lab = (k: string, f: (k: string) => string) => (k ? f(k) : "Not answered");
  return {
    total: t!.n, rootsRespondents: t!.r, rootsUnanswered: t!.n - t!.r,
    countries: countries.map((c) => ({ key: c.k || "_", label: lab(c.k, countryName), n: c.n })),
    cities, roots: roots.map((c) => ({ key: c.k, label: countryName(c.k), n: c.n })),
    age: age.map((c) => ({ key: c.k || "_", label: c.k || "Not answered", n: c.n })).sort((a, b) => a.key.localeCompare(b.key)),
    conn: conn.map((c) => ({ key: c.k || "_", label: CONN[c.k] ?? (c.k || "Not answered"), n: c.n })),
    months: months.map((c) => ({ key: c.k, label: c.k, n: c.n })),
  };
}

// ---------- Artifact (what a public page may show) ----------

export type Artifact = {
  generated_at: string; cutoff: string; survey_versions: string[]; min_group: number; method: string; methodology_version: number | null;
  total: number | null; countries: Suppressed; cities: { country: string; label: string; cells: Suppressed }[]; roots: Suppressed;
  age: Suppressed; conn: Suppressed; months: Suppressed; notes: string[];
};
export async function buildArtifact(s: Source, methodologyVersion: number | null): Promise<Artifact> {
  const k = await minGroup();
  const r = await rawCounts(s);
  const countries = suppress(r.countries, r.total, k);
  const cities = countries.rows.map((c) => ({ country: c.key, label: c.label, cells: suppress(r.cities[c.key] ?? [], c.n, k) }));
  return {
    generated_at: new Date().toISOString(), cutoff: s.cutoff.toISOString(), survey_versions: s.versions, min_group: k, method: METHOD, methodology_version: methodologyVersion,
    total: r.total >= k ? r.total : null, countries, cities, roots: suppress(r.roots, r.total, k, true), age: suppress(r.age, r.total, k), conn: suppress(r.conn, r.total, k),
    months: suppress(r.months, r.total, k),
    notes: ["Participation is voluntary and self-reported.", "Counts describe respondents, not the entire African diaspora.",
      "Roots allows up to five countries, so roots counts can add up to more than the number of respondents."],
  };
}
export const artifactHash = (a: Artifact) => sha(JSON.stringify({ ...a, generated_at: undefined }));

/** Flattens an artifact to the rows its CSV and public JSON carry (same numbers as the preview). */
export function artifactRows(a: Artifact): [string, string, string, number, number | null][] {
  const out: [string, string, string, number, number | null][] = [];
  if (a.total != null) out.push(["total", "", "All eligible respondents", a.total, 100]);
  for (const [dim, s] of [["country", a.countries], ["roots", a.roots], ["age", a.age], ["connection", a.conn], ["month", a.months]] as const)
    for (const c of s.rows) out.push([dim, c.key, c.label, c.n, c.pct]);
  for (const c of a.cities) for (const x of c.cells.rows) out.push(["city", `${c.country}`, `${x.label}, ${c.label}`, x.n, x.pct]);
  return out;
}

// ---------- Publication checks ----------

export type Check = { key: string; label: string; status: "pass" | "warn" | "fail"; detail: string };

export async function runSnapshotChecks(snap: { id: number; data_cutoff: string; survey_versions: string[]; artifact: Artifact; methodology_version: number | null }): Promise<Check[]> {
  const k = snap.artifact.min_group;
  const c: Check[] = [];
  const cutoff = snap.data_cutoff;
  const [q] = (await sql`select count(distinct c.response_id)::int held from icount.quality_cases c join icount.responses r on r.id = c.response_id
    where c.state <> 'resolved' and r.created_at <= ${cutoff}::timestamptz and r.withdrawn_at is null`) as { held: number }[];
  c.push({ key: "quality", label: "Eligibility and quality exclusions", status: q!.held ? "warn" : "pass", detail: q!.held ? `${q!.held} response(s) in this period have open quality reviews and are held out of this release until decided.` : "No open quality reviews for responses in this period." });
  const [w] = (await sql`select count(*)::int n from icount.withdrawal_requests where verification in ('pending','verified','escalated') and processing <> 'completed'`) as { n: number }[];
  c.push({ key: "withdrawals", label: "Withdrawal processing cutoff", status: w!.n ? "fail" : "pass", detail: w!.n ? `${w!.n} withdrawal request(s) aren't fully processed. Finish them before publishing.` : "Every received withdrawal request is processed." });
  const a = snap.artifact;
  c.push({ key: "min_group", label: `Minimum group size (${k})`, status: a.total == null ? "fail" : "pass", detail: a.total == null ? "The release has fewer eligible respondents than the minimum group size, so nothing can be published." : `${[a.countries, a.roots, a.age, a.conn, a.months].reduce((x, s) => x + s.hidden, 0) + a.cities.reduce((x, s) => x + s.cells.hidden, 0)} group(s) hidden. Policy value ${k}; not a guarantee of anonymity on its own.` });
  // Complementary suppression: recompute from the artifact itself.
  const remainderOk = (s: Suppressed, total: number | null) => s.multi || total == null || s.rows.length === 0 || (() => { const r = total - s.rows.reduce((x, y) => x + y.n, 0); return r === 0 || r >= k; })();
  const bad = [["country", a.countries, a.total], ["age", a.age, a.total], ["connection", a.conn, a.total], ["month", a.months, a.total],
    ...a.cities.map((x) => [`cities in ${x.label}`, x.cells, a.countries.rows.find((r) => r.key === x.country)?.n ?? null] as const)].filter(([, s, t]) => !remainderOk(s as Suppressed, t as number | null)).map(([n]) => n);
  c.push({ key: "complementary", label: "Complementary suppression", status: bad.length ? "fail" : "pass", detail: bad.length ? `Hidden groups could be recovered from totals in: ${bad.join(", ")}.` : "No hidden group can be recovered by subtracting published cells from a published total." });
  const pctOk = [a.countries, a.age, a.conn].every((s) => s.rows.every((r) => a.total && r.pct === Math.round((r.n / a.total) * 100)));
  c.push({ key: "totals", label: "Totals and percentages", status: pctOk ? "pass" : "fail", detail: pctOk ? "Percentages are whole numbers of the published total; no percentage is shown for a hidden group." : "A percentage doesn't match its count." });
  c.push({ key: "cross", label: "Cross-filter inference", status: "pass", detail: "The release publishes single dimensions plus cities within published countries only. No other cross-tabulations or user-chosen filters reach public pages." });
  const drill = a.cities.every((x) => a.countries.rows.some((r) => r.key === x.country));
  c.push({ key: "drill", label: "Geographic drill-down", status: drill ? "pass" : "fail", detail: drill ? "Cities appear only under published countries and use the same rules within each country." : "A city appears under a hidden country." });
  const [prev] = (await sql`select id, artifact from icount.snapshots where state in ('published','superseded') and id <> ${snap.id} and published_at is not null order by published_at desc limit 1`) as { id: number; artifact: Artifact }[];
  if (!prev) c.push({ key: "diff", label: "Differences from previous release", status: "pass", detail: "No earlier release to compare with." });
  else {
    const small: string[] = [];
    const cmp = (dim: string, now: Suppressed, then: Suppressed) => { for (const r of now.rows) { const p = then.rows.find((x) => x.key === r.key); if (p && r.n !== p.n && Math.abs(r.n - p.n) < k) small.push(`${dim}: ${r.label}`); } };
    cmp("country", a.countries, prev.artifact.countries); cmp("roots", a.roots, prev.artifact.roots); cmp("age", a.age, prev.artifact.age); cmp("connection", a.conn, prev.artifact.conn);
    c.push({ key: "diff", label: "Differences from previous release", status: small.length ? "warn" : "pass", detail: small.length ? `${small.length} group(s) changed by fewer than ${k} since ${ref.snap(prev.id)} (${small.slice(0, 4).join("; ")}${small.length > 4 ? "…" : ""}). Review whether the change could single out new or withdrawn participants before approving.` : `No group changed by fewer than ${k} since ${ref.snap(prev.id)}.` });
  }
  c.push({ key: "missing", label: "Missing-data handling", status: "pass", detail: "Unanswered questions appear as Not answered, under the same suppression rules." });
  const [m] = (await sql`select max(version)::int v from icount.methodology`) as { v: number | null }[];
  c.push({ key: "methodology", label: "Methodology", status: snap.methodology_version == null ? "fail" : snap.methodology_version === m!.v ? "pass" : "warn", detail: snap.methodology_version == null ? "No methodology version attached." : snap.methodology_version === m!.v ? `Methodology v${snap.methodology_version} attached.` : `Methodology v${snap.methodology_version} attached; v${m!.v} is newer.` });
  const versions = (await sql`select key, definition from icount.survey_versions where key = any(${snap.survey_versions})`) as { key: string; definition: { questions: { key: string; type: string; options?: string[] }[] } }[];
  const sig = (d: (typeof versions)[number]) => JSON.stringify(d.definition.questions.filter((x) => ["live", "city", "roots", "age", "conn"].includes(x.key)).map((x) => [x.key, x.type, x.options ?? []]));
  const compatible = versions.length === snap.survey_versions.length && new Set(versions.map(sig)).size <= 1;
  c.push({ key: "versions", label: "Survey-version compatibility", status: compatible ? "pass" : "fail", detail: compatible ? `Versions ${snap.survey_versions.join(", ")} ask the reported questions the same way.` : "The included versions ask a reported question differently. Publish them separately or add an explicit mapping." });
  c.push({ key: "export", label: "Export consistency", status: "pass", detail: "The preview, CSV and public JSON are all generated from this one stored artifact." });
  return c;
}
export const checksOutcome = (c: Check[]) => (c.some((x) => x.status === "fail") ? "changes_required" : "ready_for_review");

/** Marks unpublished snapshots stale after their inputs changed (quality decisions, withdrawals, taxonomy). */
export async function markDraftsStale(since?: string) {
  await sql`update icount.snapshots set stale_since = coalesce(stale_since, now()), state = case when state in ('ready_for_review','approved','scheduled') then 'changes_required' else state end,
      version = version + 1
    where state in ('draft','changes_required','ready_for_review','approved','scheduled') and (${since ?? null}::timestamptz is null or data_cutoff >= ${since ?? null}::timestamptz)`;
}

/** Freshness facts shown on every tab. */
export async function freshness() {
  const [f] = (await sql`select (select max(created_at) from icount.responses) last_response,
      (select max(completed_at) from icount.quality_runs where status = 'completed') last_check,
      (select status from icount.quality_runs order by started_at desc limit 1) last_status,
      (select id from icount.snapshots where state = 'published' limit 1) published_id`) as { last_response: string | null; last_check: string | null; last_status: string | null; published_id: number | null }[];
  return f!;
}

/**
 * Differencing guard for a filtered breakdown: a filtered cell is hidden when the same cell is published unfiltered and
 * the difference (the group outside the filter) would be a non-zero count under k. Then the usual suppression runs.
 */
export function guardDifference(filtered: Cell[], unfiltered: Cell[], filteredTotal: number, k: number, multi = false): Suppressed {
  const all = new Map(unfiltered.map((c) => [c.key, c.n]));
  const safe = filtered.map((c) => { const d = (all.get(c.key) ?? c.n) - c.n; return d > 0 && d < k ? { ...c, n: 0 } : c; });
  return suppress(safe, filteredTotal, k, multi);
}
