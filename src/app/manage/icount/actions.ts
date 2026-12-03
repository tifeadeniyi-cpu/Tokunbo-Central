"use server";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { assertCap } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";
import { done, text } from "@/lib/admin/work";
import { BASE, markDraftsStale, buildArtifact, artifactHash, runSnapshotChecks, checksOutcome, ref, isCountry, AFRICA, type Artifact, type Check } from "@/lib/admin/icount";
import { runQualityChecks, evaluate, currentRules, verifyCredential, processWithdrawal, reapplyMarkers } from "@/lib/admin/icount-jobs";

const N = /^\d{1,9}$/;
const num = (form: FormData, k: string) => (N.test(String(form.get(k) ?? "")) ? Number(form.get(k)) : null);
const back = (_form: FormData) => { revalidatePath(BASE); };

// ---------- Quality ----------

export async function runChecks(form: FormData) {
  const staff = await assertCap("icount.quality");
  const r = await runQualityChecks(staff);
  await audit(staff, { action: "icount.quality.run", type: "icount_run", id: "id" in r && r.id ? r.id : "none", after: "error" in r ? { error: r.error } : r });
  back(form);
  if ("error" in r && r.error) done(form, BASE, r.error, "err");
  const x = r as { id: number; checked: number; unique: number; created: number; existing: number };
  done(form, BASE, `Check run ${x.id} finished: ${x.checked} responses checked, ${x.unique} unique responses flagged, ${x.created} new case(s), ${x.existing} already open.`);
}

/**
 * One decision on a quality case. Every decision needs an operational reason. The case state and the response's
 * inclusion are separate: resolving sets the disposition, which invalidates unpublished drafts but never changes a
 * published snapshot. No response is deleted and no identity is merged.
 */
export async function decideCase(form: FormData) {
  const staff = await assertCap("icount.quality");
  const id = num(form, "case"); const version = num(form, "version");
  const op = String(form.get("op") ?? "");
  const reason = text(form, "reason", 1000);
  if (!id || version == null || !["assign", "unassign", "keep", "exclude", "escalate", "reopen", "review"].includes(op)) done(form, BASE, "Unknown action.", "err");
  if (["keep", "exclude", "escalate", "reopen"].includes(op) && reason.length < 5) done(form, BASE, "Add a decision reason (at least a short sentence).", "err");
  const [c] = (await sql`select c.state, c.category, c.response_id, c.version, c.decision from icount.quality_cases c where c.id = ${id}`) as { state: string; category: string; response_id: number | null; version: number; decision: string }[];
  if (!c) done(form, BASE, "Case not found.", "err");
  if (c.version !== version) done(form, BASE, "Someone else updated this case. Review the latest version and try again.", "err");
  if (["keep", "exclude", "escalate"].includes(op) && c.state === "resolved") done(form, BASE, "This case is resolved. Reopen it first.", "err");
  if (op === "reopen" && c.state !== "resolved") done(form, BASE, "Only resolved cases can be reopened.", "err");
  if (op === "reopen" && c.decision === "source_removed") done(form, BASE, "The source response was withdrawn and removed; this case can't be reopened.", "err");
  const decision = op === "keep" ? "keep_eligible" : op === "exclude" ? (c.category === "possible_duplicate" ? "excluded_duplicate" : "excluded_invalid") : op === "reopen" ? "" : c.decision;
  const state = op === "assign" || op === "review" ? (c.state === "unreviewed" ? "in_review" : c.state) : op === "unassign" ? c.state : op === "escalate" ? "escalated" : op === "reopen" ? "unreviewed" : "resolved";
  const n = (await sql`update icount.quality_cases set state = ${state}, decision = ${decision},
      assignee_id = case when ${op} = 'assign' then ${staff.id} when ${op} = 'unassign' then null else assignee_id end,
      decision_reason = case when ${["keep", "exclude", "escalate", "reopen"].includes(op)} then ${reason} else decision_reason end,
      decided_by = case when ${op} in ('keep','exclude') then ${staff.id} else decided_by end, decided_at = case when ${op} in ('keep','exclude') then now() else decided_at end,
      version = version + 1 where id = ${id} and version = ${version} returning id`) as unknown[];
  if (!n.length) done(form, BASE, "Someone else updated this case. Review the latest version and try again.", "err");
  if (c.response_id && ["keep", "exclude", "reopen"].includes(op)) {
    // Disposition: excluded wins; otherwise held while any open hold case remains; otherwise eligible.
    await sql`update icount.responses r set disposition = case
        when exists (select 1 from icount.quality_cases q where q.response_id = r.id and q.state = 'resolved' and q.decision = 'excluded_duplicate') then 'excluded_duplicate'
        when exists (select 1 from icount.quality_cases q where q.response_id = r.id and q.state = 'resolved' and q.decision = 'excluded_invalid') then 'excluded_invalid'
        when exists (select 1 from icount.quality_cases q join icount.rules ru on ru.key = q.rule_key and ru.version = q.rule_version where q.response_id = r.id and q.state <> 'resolved' and ru.behavior = 'hold') then 'held'
        else 'eligible' end, disposition_at = now() where r.id = ${c.response_id}`;
    await markDraftsStale();
  }
  await audit(staff, { action: `icount.case.${op}`, type: "icount_case", id: ref.case(id), reason: reason || undefined, after: { state, decision } });
  back(form);
  done(form, BASE, { assign: "Assigned to you.", unassign: "Unassigned.", review: "Marked in review.", keep: "Kept eligible. Draft releases need their checks rerun.", exclude: "Excluded from aggregates. The source response is kept; draft releases need their checks rerun.", escalate: "Escalated.", reopen: "Reopened for review." }[op]!);
}

/** Saves a rule change as a new version, or previews its impact without saving (op=preview). */
export async function saveRule(form: FormData) {
  const staff = await assertCap("icount.rules");
  const key = String(form.get("key") ?? "");
  const op = String(form.get("op") ?? "save");
  const reason = text(form, "reason", 500);
  const rules = await currentRules();
  const cur = rules.find((r) => r.key === key);
  if (!cur) done(form, BASE, "Unknown rule.", "err");
  const enabled = form.get("enabled") === "on";
  const behavior = form.get("behavior") === "flag" ? "flag" : "hold";
  const severity = ["high", "medium", "low"].includes(String(form.get("severity"))) ? String(form.get("severity")) : "medium";
  const params = { ...cur.params, ...(key === "similar_submissions" ? { window_minutes: Math.max(1, Math.min(1440, Number(form.get("window") ?? 30) || 30)) } : {}) };
  const next = { ...cur, enabled, behavior, params, version: cur.version + 1 };
  const versions = ((await sql`select key from icount.survey_versions where state <> 'draft'`) as { key: string }[]).map((v) => v.key);
  const [before, after] = await Promise.all([evaluate([cur], versions), evaluate([next], versions)]);
  const u = (f: { flags: { response: number }[] }) => new Set(f.flags.map((x) => x.response)).size;
  const impact = `Currently flags ${u(before)} unique response(s); with this change it would flag ${u(after)}.`;
  if (op === "preview") done(form, BASE, `Preview, nothing saved: ${impact}`);
  if (reason.length < 5) done(form, BASE, `Record why the rule changes. ${impact}`, "err");
  await sql`insert into icount.rules (key, version, name, description, category, severity, behavior, enabled, params, created_by, change_reason)
    select key, ${next.version}, name, description, category, ${severity}, ${behavior}, ${enabled}, ${JSON.stringify(params)}::jsonb, ${staff.id}, ${reason}
    from icount.rules where key = ${key} and version = ${cur.version}`;
  await audit(staff, { action: "icount.rule.change", type: "icount_rule", id: `${key}@v${next.version}`, reason, before: { version: cur.version, enabled: cur.enabled, behavior: cur.behavior, params: cur.params }, after: { enabled, behavior, severity, params } });
  back(form);
  done(form, BASE, `Rule saved as version ${next.version}. ${impact} It applies from the next check run; past decisions keep their rule version.`);
}

// ---------- Publication ----------

export async function createDraft(form: FormData) {
  const staff = await assertCap("icount.draft");
  const title = text(form, "title", 120) || `iCount release ${new Date().toISOString().slice(0, 10)}`;
  const cutoffIn = String(form.get("cutoff") ?? "");
  // A date means "end of that day (UTC)", capped at now so today's date works and a future date is refused.
  const endOfDay = /^\d{4}-\d{2}-\d{2}$/.test(cutoffIn) ? new Date(`${cutoffIn}T23:59:59Z`) : new Date();
  if (cutoffIn > new Date().toISOString().slice(0, 10)) done(form, BASE, "The data cutoff can't be in the future.", "err");
  const cutoff = new Date(Math.min(endOfDay.getTime(), Date.now()));
  const active = (await sql`select key from icount.survey_versions where state in ('active','retired') order by key`) as { key: string }[];
  const versions = active.map((v) => v.key);
  const [m] = (await sql`select max(version)::int v from icount.methodology`) as { v: number | null }[];
  const rules = await currentRules();
  const a = await buildArtifact({ kind: "snapshot", cutoff, versions }, m!.v);
  const [s] = (await sql`insert into icount.snapshots (title, data_cutoff, survey_versions, quality_policy_version, disclosure_policy, methodology_version, artifact, artifact_hash, prepared_by)
    values (${title}, ${cutoff.toISOString()}, ${versions}, ${JSON.stringify(Object.fromEntries(rules.map((r) => [r.key, r.version])))}::jsonb,
      ${JSON.stringify({ min_group: a.min_group, method: "primary+complementary", version: 1 })}::jsonb, ${m!.v}, ${JSON.stringify(a)}::jsonb, ${artifactHash(a)}, ${staff.id}) returning id`) as { id: number }[];
  await audit(staff, { action: "icount.snapshot.create", type: "icount_snapshot", id: ref.snap(s!.id), after: { cutoff: cutoff.toISOString(), versions, min_group: a.min_group } });
  back(form);
  done(form, `${BASE}?tab=publication&snap=${s!.id}`, `Draft ${ref.snap(s!.id)} created from eligible responses up to ${cutoff.toISOString().slice(0, 10)}. Run its checks next.`);
}

type Snap = { id: number; state: string; data_cutoff: string; survey_versions: string[]; artifact: Artifact; methodology_version: number | null; checks: Check[]; checks_at: string | null; stale_since: string | null; prepared_by: string | null; version: number; published_at: string | null };

/**
 * Publication workflow. Every transition is checked on the server: stale releases must rebuild and recheck, approval
 * needs passing checks and a different person from the preparer, publishing goes through one atomic database call,
 * and a published release is never edited (corrections are new releases).
 */
export async function snapshotAction(form: FormData) {
  const op = String(form.get("op") ?? "");
  const cap = op === "approve" || op === "changes" ? "icount.approve" : op === "publish" || op === "schedule" || op === "remove" ? "icount.publish" : "icount.draft";
  const staff = await assertCap(cap);
  const id = num(form, "snap"); const version = num(form, "version");
  const note = text(form, "note", 1000);
  const R = `${BASE}?tab=publication&snap=${id}`;
  const [s] = id ? ((await sql`select * from icount.snapshots where id = ${id}`) as Snap[]) : [];
  if (!s) done(form, R, "Release not found.", "err");
  if (s.version !== version) done(form, R, "Someone else changed this release. Review the latest version and try again.", "err");
  let msg = "";
  if (op === "rebuild" || op === "check") {
    if (s.published_at) done(form, R, "Published releases are immutable. Create a new draft instead.", "err");
    if (!["draft", "changes_required", "ready_for_review"].includes(s.state)) done(form, R, "Only drafts can be rebuilt or rechecked. Request changes first.", "err");
    let a = s.artifact;
    if (op === "rebuild" || s.stale_since) {
      a = await buildArtifact({ kind: "snapshot", cutoff: new Date(s.data_cutoff), versions: s.survey_versions }, s.methodology_version);
    }
    const checks = await runSnapshotChecks({ ...s, artifact: a });
    const state = checksOutcome(checks);
    await sql`update icount.snapshots set artifact = ${JSON.stringify(a)}::jsonb, artifact_hash = ${artifactHash(a)}, checks = ${JSON.stringify(checks)}::jsonb, checks_at = now(), stale_since = null,
      state = ${state}, version = version + 1 where id = ${id} and published_at is null`;
    msg = state === "ready_for_review" ? `Checks passed${checks.some((c) => c.status === "warn") ? " with items to review" : ""}. Ready for an approver.` : `${checks.filter((c) => c.status === "fail").length} check(s) failed. Changes required.`;
  } else if (op === "changes") {
    if (!["ready_for_review", "approved", "scheduled"].includes(s.state)) done(form, R, "Nothing to send back.", "err");
    if (note.length < 5) done(form, R, "Describe the changes needed.", "err");
    await sql`update icount.snapshots set state = 'changes_required', reviewed_by = ${staff.id}, review_note = ${note}, scheduled_for = null, version = version + 1 where id = ${id}`;
    msg = "Changes requested.";
  } else if (op === "approve") {
    if (s.state !== "ready_for_review") done(form, R, "Only a release that passed its checks can be approved.", "err");
    if (s.stale_since || !s.checks_at) done(form, R, "Its inputs changed since the checks ran. Recheck before approving.", "err");
    if (s.checks.some((c) => c.status === "fail")) done(form, R, "A check failed.", "err");
    if (s.prepared_by === staff.id) done(form, R, "The person who prepared a release can't approve it.", "err");
    if (s.checks.some((c) => c.status === "warn") && form.get("ack") !== "on") done(form, R, "Confirm you reviewed the items flagged for review.", "err");
    await sql`update icount.snapshots set state = 'approved', reviewed_by = ${staff.id}, review_note = ${note}, approved_at = now(), version = version + 1 where id = ${id}`;
    msg = "Approved. It can now be scheduled or published.";
  } else if (op === "schedule") {
    const at = String(form.get("at") ?? "");
    const when = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(at) ? new Date(`${at}:00Z`) : null;
    if (s.state !== "approved" || !when || when.getTime() < Date.now()) done(form, R, "Choose a future time (UTC) for an approved release.", "err");
    await sql`update icount.snapshots set state = 'scheduled', scheduled_for = ${when.toISOString()}, version = version + 1 where id = ${id}`;
    msg = `Scheduled for ${when.toISOString().slice(0, 16).replace("T", " ")} UTC. The scheduler publishes it then, if it's still approved and not stale.`;
  } else if (op === "publish") {
    const [h] = (await sql`select artifact_hash h from icount.snapshots where id = ${id}`) as { h: string }[];
    if (!h?.h || String(form.get("confirm_hash") ?? "") !== h.h.slice(0, 12)) done(form, R, "Confirm the exact artifact (its fingerprint) before publishing.", "err");
    const [r] = (await sql`select icount.publish_snapshot(${id}, ${staff.id}) r`) as { r: string }[];
    if (r!.r !== "published") done(form, R, { not_approved: "Only approved or scheduled releases can be published.", stale: "Its inputs changed since approval. Recheck and approve again.", no_artifact: "No artifact.", unknown: "Release not found." }[r!.r] ?? "Couldn't publish.", "err");
    revalidatePath("/api/icount/snapshot");
    msg = `${ref.snap(id!)} is now the published release. Earlier releases are marked superseded.`;
  } else if (op === "remove") {
    if (s.state !== "published") done(form, R, "Only the published release can be removed from public availability.", "err");
    if (note.length < 5) done(form, R, "Record why it's removed.", "err");
    await sql`update icount.snapshots set state = 'withdrawn', removed_at = now(), removed_reason = ${note}, version = version + 1 where id = ${id}`;
    revalidatePath("/api/icount/snapshot");
    msg = "Removed from public availability. Public pages now show no release until a replacement is published. Copies already downloaded can't be recalled.";
  } else done(form, R, "Unknown action.", "err");
  await audit(staff, { action: `icount.snapshot.${op}`, type: "icount_snapshot", id: ref.snap(id!), reason: note || undefined, after: { from: s.state } });
  back(form);
  done(form, R, msg);
}

export async function saveMethodology(form: FormData) {
  const staff = await assertCap("icount.draft");
  const keys = ["voluntary", "self_reported", "eligibility", "period", "quality", "missing", "multiple_selection", "suppression", "limitations", "withdrawal"];
  const body = Object.fromEntries(keys.map((k) => [k, text(form, k, 2000)]));
  if (keys.some((k) => body[k]!.length < 10)) done(form, `${BASE}?tab=publication&sub=methodology`, "Every methodology section needs text.", "err");
  if (/representative|census|population estimate/i.test(Object.values(body).join(" ")) && !/not (a |an )?(representative|census|population estimate)/i.test(Object.values(body).join(" "))) done(form, `${BASE}?tab=publication&sub=methodology`, "The methodology can't claim representativeness or a population estimate.", "err");
  const [v] = (await sql`insert into icount.methodology (version, body, created_by) select coalesce(max(version), 0) + 1, ${JSON.stringify(body)}::jsonb, ${staff.id} from icount.methodology returning version`) as { version: number }[];
  await audit(staff, { action: "icount.methodology", type: "icount_methodology", id: `v${v!.version}` });
  back(form);
  done(form, `${BASE}?tab=publication&sub=methodology`, `Methodology v${v!.version} saved. New drafts use it; drafts on an older version show a warning in their checks.`);
}

// ---------- Insights ----------

export async function saveView(form: FormData) {
  const staff = await assertCap("icount.view");
  const title = text(form, "title", 80);
  if (title.length < 3) done(form, `${BASE}?tab=insights`, "Give the view a title.", "err");
  const spec = { source: String(form.get("source") ?? "internal").slice(0, 20), dim: String(form.get("dim") ?? "country").slice(0, 20), country: String(form.get("country") ?? "").slice(0, 2) };
  const [v] = (await sql`insert into icount.saved_views (title, spec, owner_id, shared) values (${title}, ${JSON.stringify(spec)}::jsonb, ${staff.id}, ${form.get("shared") === "on"}) returning id`) as { id: number }[];
  await audit(staff, { action: "icount.view.save", type: "icount_view", id: v!.id, after: spec });
  back(form);
  done(form, `${BASE}?tab=insights&view=${v!.id}`, "View saved. It reruns permission and disclosure checks each time it opens.");
}
export async function deleteView(form: FormData) {
  const staff = await assertCap("icount.view");
  const id = num(form, "view");
  const n = (await sql`delete from icount.saved_views where id = ${id} and owner_id = ${staff.id} returning id`) as unknown[];
  if (!n.length) done(form, `${BASE}?tab=insights`, "Only the owner can delete a saved view.", "err");
  await audit(staff, { action: "icount.view.delete", type: "icount_view", id: id! });
  back(form);
  done(form, `${BASE}?tab=insights`, "View deleted.");
}

// ---------- Withdrawals ----------

/**
 * Records a withdrawal request received through an escalation (for example a participant who contacted support
 * with their withdrawal code). The code is checked on the server and never stored, logged or echoed back. No
 * justification is asked of the participant. No member account is looked up.
 */
export async function recordWithdrawal(form: FormData) {
  const staff = await assertCap("icount.withdrawals");
  const code = String(form.get("credential") ?? "");
  const R = `${BASE}?tab=privacy`;
  if (!code.trim()) done(form, R, "Enter the participant's withdrawal code.", "err");
  const v = await verifyCredential(staff.id, code);
  if (v.outcome === "limited") done(form, R, "Too many verification attempts in the last hour. Try again later.", "err");
  const verification = v.outcome === "verified" || v.outcome === "already_removed" ? "verified" : "unable";
  const processing = v.outcome === "verified" ? "ready" : v.outcome === "already_removed" ? "completed" : "awaiting_verification";
  const stages = { verify: { state: verification === "verified" ? "done" : "failed", at: new Date().toISOString(), detail: v.outcome === "already_removed" ? "Credential matches a response that was already removed." : verification === "verified" ? "Credential validated." : "No match. The participant can check the code; if it's lost, escalate." } };
  const [r] = (await sql`insert into icount.withdrawal_requests (channel, verification, processing, publication, response_id, stages, assignee_id, completed_at)
    values ('escalation', ${verification}, ${processing}, ${v.outcome === "already_removed" ? "none" : "not_assessed"}, ${v.responseId ?? null}, ${JSON.stringify(stages)}::jsonb, ${staff.id}, ${v.outcome === "already_removed" ? new Date().toISOString() : null}) returning id`) as { id: number }[];
  await audit(staff, { action: "icount.withdrawal.record", type: "icount_withdrawal", id: ref.wd(r!.id), after: { verification } });
  back(form);
  done(form, `${R}&wd=${r!.id}`, verification === "verified" ? `${ref.wd(r!.id)} verified${v.outcome === "already_removed" ? "; that response was already removed" : ". Process it to remove the response"}.` : `${ref.wd(r!.id)} recorded as unable to verify.`, verification === "verified" ? "ok" : "err");
}

export async function withdrawalAction(form: FormData) {
  const op = String(form.get("op") ?? "");
  const staff = await assertCap("icount.withdrawals");
  const id = num(form, "wd"); const version = num(form, "version");
  const note = text(form, "note", 1000);
  const R = `${BASE}?tab=privacy&wd=${id}`;
  const [w] = id ? ((await sql`select verification, processing, publication, version from icount.withdrawal_requests where id = ${id}`) as { verification: string; processing: string; publication: string; version: number }[]) : [];
  if (!w) done(form, R, "Request not found.", "err");
  if (w.version !== version && op !== "process") done(form, R, "Someone else updated this request. Review the latest version.", "err");
  let msg = "";
  if (op === "process") {
    await sql`update icount.withdrawal_requests set processing = 'queued' where id = ${id} and processing in ('ready','retry')`;
    const r = await processWithdrawal(id!);
    await audit(staff, { action: "icount.withdrawal.process", type: "icount_withdrawal", id: ref.wd(id!), after: { ok: r.ok } });
    back(form);
    done(form, R, r.message, r.ok ? "ok" : "err");
  } else if (op === "assign") { await sql`update icount.withdrawal_requests set assignee_id = ${staff.id}, version = version + 1 where id = ${id}`; msg = "Assigned to you."; }
  else if (op === "escalate") {
    if (note.length < 5) done(form, R, "Note what needs escalating (no participant details).", "err");
    await sql`update icount.withdrawal_requests set verification = case when verification = 'verified' then verification else 'escalated' end, notes = ${note}, version = version + 1 where id = ${id}`; msg = "Escalated.";
  } else if (op === "note") {
    if (note.length < 3 || /@|\d{6,}/.test(note)) done(form, R, "Operational notes only: no emails, phone numbers or other participant details.", "err");
    await sql`update icount.withdrawal_requests set notes = ${note}, version = version + 1 where id = ${id}`; msg = "Note saved.";
  } else if (op === "pub") {
    const to = String(form.get("to") ?? "");
    if (!["replacement_pending", "updated", "none"].includes(to)) done(form, R, "Unknown publication state.", "err");
    if (to === "updated" && note.length < 5) done(form, R, "Name the replacement release or removal that resolved it.", "err");
    await sql`update icount.withdrawal_requests set publication = ${to}, notes = case when ${note} <> '' then ${note} else notes end,
      stages = jsonb_set(stages, '{publication}', ${JSON.stringify({ state: to === "updated" || to === "none" ? "done" : "pending", at: new Date().toISOString(), detail: to })}::jsonb), version = version + 1 where id = ${id}`;
    msg = "Publication remediation updated.";
  } else done(form, R, "Unknown action.", "err");
  await audit(staff, { action: `icount.withdrawal.${op}`, type: "icount_withdrawal", id: ref.wd(id!), reason: op === "escalate" ? "escalated" : undefined });
  back(form);
  done(form, R, msg);
}

export async function retentionAction(form: FormData) {
  const staff = await assertCap("icount.retention");
  const op = String(form.get("op") ?? "");
  const R = `${BASE}?tab=privacy&sub=retention`;
  if (op === "config") {
    const key = String(form.get("key") ?? "");
    if (!["icount_backup_days", "icount_job_data_days", "icount_quality_meta_days"].includes(key)) done(form, R, "Unknown setting.", "err");
    const days = Math.trunc(Number(form.get("days") ?? 0));
    const reason = text(form, "reason", 300);
    if (!(days >= 1 && days <= 3650) || reason.length < 5) done(form, R, "Enter a period in days and the reason or source (for example the backup provider's setting).", "err");
    await sql`insert into admin_settings (key, value, updated_by, updated_at) values (${key}, ${JSON.stringify(days)}::jsonb, ${staff.id}, now())
      on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`;
    await audit(staff, { action: "icount.retention.config", type: "setting", id: key, reason, after: days });
    back(form); done(form, R, "Retention setting saved.");
  }
  if (op === "run_jobdata") {
    const [cfg] = (await sql`select (value #>> '{}')::int d from admin_settings where key = 'icount_job_data_days'`) as { d: number }[];
    if (!cfg?.d) done(form, R, "Set the temporary job data period first.", "err");
    const n = (await sql`delete from icount.verify_attempts where at < now() - make_interval(days => ${cfg.d}) returning id`) as unknown[];
    await sql`insert into icount.retention_runs (key, ran_by, removed, detail) values ('job_data', ${staff.id}, ${n.length}, ${"Verification attempt records older than " + cfg.d + " days"})`;
    await audit(staff, { action: "icount.retention.run", type: "icount_retention", id: "job_data", after: { removed: n.length } });
    back(form); done(form, R, `Removed ${n.length} expired temporary record(s).`);
  }
  if (op === "reapply") {
    const n = await reapplyMarkers();
    await sql`insert into icount.retention_runs (key, ran_by, removed, detail) values ('markers', ${staff.id}, ${n}, 'Deletion markers re-applied')`;
    await audit(staff, { action: "icount.retention.reapply", type: "icount_retention", id: "markers", after: { removed: n } });
    back(form); done(form, R, n ? `Re-applied withdrawals: ${n} restored response(s) removed again.` : "No restored responses matched a deletion marker.");
  }
  done(form, R, "Unknown action.", "err");
}

// ---------- Survey settings ----------

type Q = { key: string; label: string; type: string; required: boolean; reporting: boolean; order: number; help?: string; options?: string[]; max?: number; max_select?: number };

export async function surveyAction(form: FormData) {
  const op = String(form.get("op") ?? "");
  const staff = await assertCap(op === "activate" ? "icount.survey_activate" : "icount.survey_edit");
  const R = `${BASE}?tab=settings&sec=versions`;
  if (op === "new") {
    const [base] = (await sql`select key, definition, consent_version from icount.survey_versions where state = 'active'`) as { key: string; definition: { questions: Q[] }; consent_version: string }[];
    const n = ((await sql`select count(*)::int + 1 n from icount.survey_versions`) as { n: number }[])[0]!.n;
    const key = `v${n}`;
    await sql`insert into icount.survey_versions (key, state, description, definition, consent_version, based_on, created_by) values (${key}, 'draft', ${text(form, "description", 300) || `Draft based on ${base?.key ?? "nothing"}`}, ${JSON.stringify(base?.definition ?? { questions: [] })}::jsonb, ${base?.consent_version ?? ""}, ${base?.key ?? null}, ${staff.id})`;
    await audit(staff, { action: "icount.survey.draft", type: "icount_survey", id: key });
    back(form); done(form, `${BASE}?tab=settings&sec=questions&v=${key}`, `Draft ${key} created. Edit its questions, then validate and activate.`);
  }
  const key = String(form.get("v") ?? "").slice(0, 10);
  const [sv] = (await sql`select key, state, definition, version from icount.survey_versions where key = ${key}`) as { key: string; state: string; definition: { questions: Q[] }; version: number }[];
  if (!sv) done(form, R, "Unknown version.", "err");
  if (op === "question") {
    if (sv.state !== "draft") done(form, R, "Active and retired versions are immutable. Create a new draft.", "err");
    const qk = String(form.get("q") ?? "");
    const qs = sv.definition.questions.map((q) => q.key !== qk ? q : {
      ...q, label: text(form, "label", 200) || q.label, help: text(form, "help", 300), required: form.get("required") === "on", reporting: form.get("reporting") === "on",
      order: Math.max(1, Math.min(50, Number(form.get("order") ?? q.order) || q.order)),
      ...(q.options ? { options: text(form, "options", 1000).split("\n").map((o) => o.trim()).filter(Boolean) } : {}),
    });
    await sql`update icount.survey_versions set definition = ${JSON.stringify({ questions: qs })}::jsonb, version = version + 1 where key = ${key} and state = 'draft'`;
    await audit(staff, { action: "icount.survey.question", type: "icount_survey", id: `${key}:${qk}` });
    back(form); done(form, `${BASE}?tab=settings&sec=questions&v=${key}`, "Question saved in the draft.");
  }
  if (op === "activate") {
    if (sv.state !== "draft") done(form, R, "Only drafts can be activated.", "err");
    const problems = validateDefinition(sv.definition.questions);
    if (problems.length) done(form, R, `Fix before activating: ${problems.join("; ")}`, "err");
    if (form.get("ack") !== "on") done(form, R, "Confirm you understand the live form is still on WordPress.", "err");
    await sql`update icount.survey_versions set state = 'retired', effective_to = now(), version = version + 1 where state = 'active'`;
    await sql`update icount.survey_versions set state = 'active', effective_from = now(), activated_by = ${staff.id}, version = version + 1 where key = ${key}`;
    await audit(staff, { action: "icount.survey.activate", type: "icount_survey", id: key });
    back(form); done(form, R, `${key} is active for reporting. Existing answers keep their version; nothing was rewritten.`);
  }
  done(form, R, "Unknown action.", "err");
}

function validateDefinition(qs: Q[]) {
  const p: string[] = [];
  const keys = qs.map((q) => q.key);
  if (new Set(keys).size !== keys.length) p.push("question keys repeat");
  for (const q of qs) {
    if (!q.label.trim()) p.push(`${q.key} has no label`);
    if (q.options && q.options.length < 2) p.push(`${q.key} needs at least two options`);
    if (q.options && new Set(q.options).size !== q.options.length) p.push(`${q.key} has repeated options`);
  }
  if (!keys.includes("live")) p.push("the country of residence question is required for reporting");
  return p;
}

export async function taxonomyAction(form: FormData) {
  const staff = await assertCap("icount.survey_edit");
  const op = String(form.get("op") ?? "");
  const R = `${BASE}?tab=settings&sec=taxonomy`;
  if (op === "alias") {
    const country = String(form.get("country") ?? "").toUpperCase();
    const alias = text(form, "alias", 80).toLowerCase().replace(/\s+/g, " ");
    const city = text(form, "city", 80);
    if (!isCountry(country) || alias.length < 2 || city.length < 2) done(form, R, "Enter a valid country code, the spelling to map and the city it means.", "err");
    const n = ((await sql`select count(*)::int n from icount.responses where withdrawn_at is null and live = ${country} and lower(trim(city)) = ${alias}`) as { n: number }[])[0]!.n;
    const v = ((await sql`select coalesce(max(mapping_version), 0)::int + 1 v from icount.city_aliases`) as { v: number }[])[0]!.v;
    await sql`insert into icount.city_aliases (country, alias, city, mapping_version, created_by) values (${country}, ${alias}, ${city}, ${v}, ${staff.id})
      on conflict (country, alias) do update set city = excluded.city, mapping_version = excluded.mapping_version, created_by = excluded.created_by, created_at = now()`;
    await markDraftsStale();
    await audit(staff, { action: "icount.taxonomy.alias", type: "icount_taxonomy", id: `${country}:${alias}`, after: { city, mapping_version: v } });
    back(form); done(form, R, `Mapping v${v} saved. It affects ${n >= 10 ? n : "fewer than 10"} response(s); draft releases are marked stale.`);
  }
  if (op === "deprecate" || op === "restore") {
    const kind = String(form.get("kind") ?? ""); const code = String(form.get("code") ?? "").toUpperCase();
    if (!["country", "roots"].includes(kind) || !/^[A-Z]{2}$/.test(code) || (kind === "roots" && !AFRICA.includes(code) && op === "restore")) done(form, R, "Unknown value.", "err");
    await sql`insert into icount.taxonomy (kind, code, label, deprecated, updated_by) values (${kind}, ${code}, ${code}, ${op === "deprecate"}, ${staff.id})
      on conflict (kind, code) do update set deprecated = excluded.deprecated, mapping_version = icount.taxonomy.mapping_version + 1, updated_by = excluded.updated_by, updated_at = now()`;
    await markDraftsStale();
    await audit(staff, { action: `icount.taxonomy.${op}`, type: "icount_taxonomy", id: `${kind}:${code}` });
    back(form); done(form, R, `${code} ${op === "deprecate" ? "deprecated: new check runs flag it" : "restored"}. Draft releases are marked stale.`);
  }
  done(form, R, "Unknown action.", "err");
}

export async function consentAction(form: FormData) {
  const staff = await assertCap("icount.survey_edit");
  const kind = String(form.get("kind") ?? "");
  const body = text(form, "body", 4000);
  const R = `${BASE}?tab=settings&sec=consent`;
  if (!["participation", "data_use", "optional_contact", "withdrawal", "public_limits"].includes(kind) || body.length < 20) done(form, R, "Write the full text (at least a sentence).", "err");
  if (/\banonymous\b/i.test(body)) done(form, R, "Don't describe iCount as anonymous: responses keep a withdrawal verifier and an internal reference.", "err");
  const v = ((await sql`select 'c' || (count(distinct version) + 1) v from icount.consent_texts`) as { v: string }[])[0]!.v;
  await sql`insert into icount.consent_texts (version, kind, body, created_by) values (${v}, ${kind}, ${body}, ${staff.id})`;
  await audit(staff, { action: "icount.consent", type: "icount_consent", id: `${v}:${kind}` });
  back(form); done(form, R, `Saved as ${v}. It applies only to responses collected under a survey version that names it; existing responses keep the consent they gave.`);
}

