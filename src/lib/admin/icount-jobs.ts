import "server-only";
import { sql } from "@/lib/db";
import type { Staff } from "@/lib/admin/permissions";
import { AFRICA, AGE, CONN, isCountry, sha, markDraftsStale, buildArtifact, artifactHash } from "@/lib/admin/icount";

type Rule = { key: string; version: number; category: string; behavior: string; enabled: boolean; params: Record<string, unknown> };
type Resp = { id: number; live: string; city: string; roots: string; age: string; conn: string; survey_version: string; created_at: string };
type Flag = { response: number; rule: Rule; evidence: Record<string, unknown>; pair?: number };

export async function currentRules(): Promise<Rule[]> {
  return (await sql`select distinct on (key) key, version, category, behavior, enabled, params from icount.rules order by key, version desc`) as Rule[];
}

/**
 * Applies one rule set to responses and returns the flags. Evidence names fields and problem types only, never the
 * answer values. Also used to preview a rule change before it's saved.
 */
export async function evaluate(rules: Rule[], versionsKnown: string[]): Promise<{ checked: number; flags: Flag[] }> {
  const rows = (await sql`select id, live, city, roots, age, conn, survey_version, created_at from icount.responses where withdrawn_at is null order by created_at`) as Resp[];
  const deprecated = new Set(((await sql`select kind || ':' || code k from icount.taxonomy where deprecated`) as { k: string }[]).map((r) => r.k));
  const flags: Flag[] = [];
  for (const rule of rules.filter((r) => r.enabled)) {
    if (rule.key === "similar_submissions") {
      const win = Math.max(1, Math.min(1440, Number(rule.params.window_minutes ?? 30))) * 60000;
      const seen = new Map<string, Resp[]>();
      for (const r of rows) {
        const sig = [r.live, r.city.trim().toLowerCase(), r.roots, r.age, r.conn].join("|");
        const list = seen.get(sig) ?? [];
        const near = list.find((p) => new Date(r.created_at).getTime() - new Date(p.created_at).getTime() <= win);
        if (near) {
          const ev = { matched_fields: ["country", "city", "roots", "age range", "connection"], time_gap: `within ${Math.round(win / 60000)} minutes` };
          flags.push({ response: r.id, rule, evidence: ev, pair: near.id }, { response: near.id, rule, evidence: ev, pair: r.id });
        }
        list.push(r); seen.set(sig, list);
      }
      continue;
    }
    for (const r of rows) {
      const problems: Record<string, string> = {};
      if (rule.key === "required_fields") {
        if (!r.live) problems.country = "missing"; if (!r.city.trim()) problems.city = "missing";
        if (!r.age) problems.age_range = "missing"; if (!r.conn) problems.connection = "missing";
      } else if (rule.key === "country_code") {
        if (r.live && (!isCountry(r.live) || deprecated.has(`country:${r.live}`))) problems.country = "not in taxonomy";
        const roots = r.roots ? r.roots.split(",") : [];
        if (roots.some((x) => !AFRICA.includes(x) || deprecated.has(`roots:${x}`))) problems.roots = "not in taxonomy";
      } else if (rule.key === "field_format") {
        if (r.age && !AGE.includes(r.age)) problems.age_range = "not an option of this version";
        if (r.conn && !(r.conn in CONN)) problems.connection = "not an option of this version";
        if (r.city.length > 80 || /https?:|www\.|<|>/i.test(r.city)) problems.city = "format";
      } else if (rule.key === "structure") {
        const roots = r.roots ? r.roots.split(",") : [];
        if (roots.length > 5) problems.roots = "more than five selected";
        if (new Set(roots).size !== roots.length) problems.roots = "repeated selection";
      } else if (rule.key === "survey_version") {
        if (!versionsKnown.includes(r.survey_version)) problems.survey_version = "unknown version";
      }
      if (Object.keys(problems).length) flags.push({ response: r.id, rule, evidence: { fields: problems } });
    }
  }
  return { checked: rows.length, flags };
}

/**
 * A quality check run. Only one run per scope can be active (unique index). Rechecking is idempotent: an open case for
 * the same response and rule is reused, and a case a reviewer already resolved under the same rule version isn't
 * reopened. Hold rules move eligible responses to held; nothing is deleted and no account is touched.
 */
export async function runQualityChecks(staff: Staff | null) {
  let run: { id: number } | undefined;
  try {
    [run] = (await sql`insert into icount.quality_runs (scope, started_by) values ('all', ${staff?.id ?? null}) returning id`) as { id: number }[];
  } catch { return { error: "A quality check is already running." }; }
  try {
    const rules = await currentRules();
    const versions = ((await sql`select key from icount.survey_versions where state <> 'draft'`) as { key: string }[]).map((v) => v.key);
    const { checked, flags } = await evaluate(rules, versions);
    let created = 0, existing = 0;
    const caseOf = new Map<string, number>();
    for (const f of flags) {
      const [done] = (await sql`select 1 from icount.quality_cases where response_id = ${f.response} and rule_key = ${f.rule.key} and rule_version = ${f.rule.version} and state = 'resolved' limit 1`) as unknown[];
      if (done) continue;
      const ins = (await sql`insert into icount.quality_cases (response_id, rule_key, rule_version, category, run_id, evidence)
        values (${f.response}, ${f.rule.key}, ${f.rule.version}, ${f.rule.category}, ${run!.id}, ${JSON.stringify(f.evidence)}::jsonb)
        on conflict (response_id, rule_key) where state <> 'resolved' and response_id is not null do nothing returning id`) as { id: number }[];
      if (ins.length) created++; else existing++;
      const [c] = ins.length ? ins : ((await sql`select id from icount.quality_cases where response_id = ${f.response} and rule_key = ${f.rule.key} and state <> 'resolved'`) as { id: number }[]);
      if (c) caseOf.set(`${f.rule.key}:${f.response}`, c.id);
      if (f.rule.behavior === "hold") await sql`update icount.responses set disposition = 'held', disposition_at = now() where id = ${f.response} and disposition = 'eligible'`;
    }
    for (const f of flags) if (f.pair) {
      const a = caseOf.get(`${f.rule.key}:${f.response}`); const b = caseOf.get(`${f.rule.key}:${f.pair}`);
      if (a && b) await sql`update icount.quality_cases set related_case = ${b} where id = ${a} and related_case is null`;
    }
    const unique = new Set(flags.map((f) => f.response)).size;
    if (created) await markDraftsStale();
    await sql`update icount.quality_runs set status = 'completed', completed_at = now(), rules = ${JSON.stringify(Object.fromEntries(rules.map((r) => [r.key, r.version])))}::jsonb,
      checked = ${checked}, flagged_unique = ${unique}, cases_created = ${created}, cases_existing = ${existing} where id = ${run!.id}`;
    return { id: run!.id, checked, unique, created, existing };
  } catch (e) {
    // Failure summary without data: the error class and a short message.
    const msg = e instanceof Error ? `${e.name}: ${e.message}`.slice(0, 200) : "Unknown error";
    await sql`update icount.quality_runs set status = 'failed', completed_at = now(), failure = ${msg} where id = ${run!.id}`;
    return { id: run!.id, error: "The quality check failed. See Check runs for the failure summary." };
  }
}

// ---------- Withdrawals ----------

/** Normalises a credential exactly like the WordPress endpoint (Snippet 17): uppercase, letters, digits and hyphens. */
/** Same rule as the WordPress endpoint (upper-case, keep letters, digits and dashes), but a code typed without its dash or with spaces still matches. */
export const normaliseCode = (c: string) => { const x = c.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 32); return x.length === 10 ? `${x.slice(0, 5)}-${x.slice(5)}` : x; };
export const markerFor = (verifier: string) => sha(`icount-marker|${verifier}`);
const LIMIT = 10;

/**
 * Checks a withdrawal credential on the server. Stores nothing about the credential: the verifier (sha256, as
 * WordPress stores it) is computed in memory and compared in the database. Rate-limited per staff member. Returns
 * the restricted response id only to the caller, which keeps it in the request row and never displays it.
 */
export async function verifyCredential(actorId: string, code: string): Promise<{ outcome: "verified" | "already_removed" | "unable" | "limited"; responseId?: number }> {
  const [n] = (await sql`select count(*)::int n from icount.verify_attempts where actor_id = ${actorId} and at > now() - interval '1 hour'`) as { n: number }[];
  if (n!.n >= LIMIT) return { outcome: "limited" };
  await sql`insert into icount.verify_attempts (actor_id) values (${actorId})`;
  const c = normaliseCode(code);
  if (!/^[A-F0-9]{5}-[A-F0-9]{5}$/.test(c)) return { outcome: "unable" };
  const v = sha(c);
  const [r] = (await sql`select id from icount.responses where withdraw_hash = ${v} limit 1`) as { id: number }[];
  if (r) return { outcome: "verified", responseId: r.id };
  const [m] = (await sql`select 1 from icount.deletion_markers where marker = ${markerFor(v)}`) as unknown[];
  return { outcome: m ? "already_removed" : "unable" };
}

type Stages = Record<string, { state: "done" | "failed" | "pending" | "not_applicable"; at?: string; detail?: string }>;

/**
 * Processes one verified withdrawal through its stages. Resumable and idempotent: completed stages are skipped, and
 * each stage is safe to repeat. Active-store removal doesn't wait for publication review. Completion is recorded only
 * after the removal and draft rebuild actually ran. Nothing logged contains answers or credentials.
 */
export async function processWithdrawal(id: number): Promise<{ ok: boolean; message: string }> {
  const claimed = (await sql`update icount.withdrawal_requests set processing = 'processing', version = version + 1
    where id = ${id} and verification = 'verified' and processing in ('ready','queued','retry') returning stages, response_id, affected`) as { stages: Stages; response_id: number | null; affected: number[] }[];
  if (!claimed.length) return { ok: false, message: "This request isn't ready to process, or another run is already processing it." };
  const st: Stages = claimed[0]!.stages ?? {};
  const rid = claimed[0]!.response_id;
  const mark = async (stage: string, state: Stages[string]["state"], detail = "") => {
    st[stage] = { state, at: new Date().toISOString(), detail };
    await sql`update icount.withdrawal_requests set stages = ${JSON.stringify(st)}::jsonb where id = ${id}`;
  };
  let current = "exclude";
  try {
    const [resp] = rid ? ((await sql`select created_at, withdraw_hash from icount.responses where id = ${rid}`) as { created_at: string; withdraw_hash: string }[]) : [];
    if (st.exclude?.state !== "done") {
      if (rid) await sql`update icount.responses set withdrawn_at = coalesce(withdrawn_at, now()) where id = ${rid}`;
      await mark("exclude", "done", rid ? "Excluded from every aggregate and new release." : "Source already removed.");
    }
    current = "assess";
    if (st.assess?.state !== "done") {
      // Restricted provenance: which unpublished and published releases included this response. Only ids are kept.
      const aff = resp ? ((await sql`select id from icount.snapshots where state in ('published','approved','scheduled') and data_cutoff >= ${resp.created_at}::timestamptz`) as { id: number }[]).map((x) => x.id) : claimed[0]!.affected;
      await sql`update icount.withdrawal_requests set affected = ${aff}, publication = ${aff.length ? "review_needed" : "none"} where id = ${id}`;
      await mark("assess", "done", aff.length ? `${aff.length} release(s) need review.` : "No published or approved release includes it.");
      if (resp) await markDraftsStale(resp.created_at);
    }
    current = "remove";
    if (st.remove?.state !== "done") {
      if (resp) {
        await sql`insert into icount.deletion_markers (marker) values (${markerFor(resp.withdraw_hash)}) on conflict do nothing`;
        await sql`update icount.quality_cases set state = 'resolved', decision = 'source_removed', decision_reason = 'Participant withdrew; source response removed.', decided_at = now(), version = version + 1
          where response_id = ${rid} and state <> 'resolved'`;
        await sql`delete from icount.responses where id = ${rid}`;
      }
      await mark("remove", "done", "Source response deleted from the active store; deletion marker kept for backup restores.");
    }
    current = "derived";
    if (st.derived?.state !== "done") {
      const drafts = (await sql`select id, data_cutoff, survey_versions, methodology_version from icount.snapshots where state in ('draft','changes_required') and stale_since is not null`) as { id: number; data_cutoff: string; survey_versions: string[]; methodology_version: number | null }[];
      for (const d of drafts) {
        const a = await buildArtifact({ kind: "snapshot", cutoff: new Date(d.data_cutoff), versions: d.survey_versions }, d.methodology_version);
        await sql`update icount.snapshots set artifact = ${JSON.stringify(a)}::jsonb, artifact_hash = ${artifactHash(a)}, checks = '[]', checks_at = null, version = version + 1 where id = ${d.id} and published_at is null`;
      }
      await mark("derived", "done", `${drafts.length} draft release(s) rebuilt; their checks must run again.`);
    }
    const [r] = (await sql`select publication from icount.withdrawal_requests where id = ${id}`) as { publication: string }[];
    if (st.publication?.state !== "done") await mark("publication", r!.publication === "none" ? "not_applicable" : "pending", r!.publication === "none" ? "Nothing published to update." : "A privacy administrator reviews and replaces or withdraws the affected releases.");
    const [cfg] = (await sql`select (value #>> '{}')::int d from admin_settings where key = 'icount_backup_days'`) as { d: number }[];
    await mark("retention", "pending", cfg?.d ? `Backups age out within ${cfg.d} days; a restore re-applies the deletion marker.` : "Backup retention period isn't configured. A restore re-applies the deletion marker.");
    await sql`update icount.withdrawal_requests set processing = 'completed', completed_at = now(), version = version + 1 where id = ${id}`;
    return { ok: true, message: "Removed from the active store and draft releases." };
  } catch (e) {
    await mark(current, "failed", e instanceof Error ? e.name : "Error");
    await sql`update icount.withdrawal_requests set processing = 'retry', version = version + 1 where id = ${id}`;
    return { ok: false, message: `Processing stopped at "${current}". Retry runs only the incomplete stages.` };
  }
}

/** Re-applies deletion markers after a backup restore: removes any response whose verifier matches a marker. */
export async function reapplyMarkers() {
  const rows = (await sql`select id, withdraw_hash from icount.responses where withdraw_hash <> ''`) as { id: number; withdraw_hash: string }[];
  const markers = new Set(((await sql`select marker from icount.deletion_markers`) as { marker: string }[]).map((m) => m.marker));
  const hit = rows.filter((r) => markers.has(markerFor(r.withdraw_hash))).map((r) => r.id);
  if (hit.length) { await sql`delete from icount.responses where id = any(${hit})`; await markDraftsStale(); }
  return hit.length;
}
