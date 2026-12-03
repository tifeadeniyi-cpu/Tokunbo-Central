import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { when, day } from "@/lib/admin/format";
import { link } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { BASE, SNAP_STATE, ref, unref, type Artifact, type Check } from "@/lib/admin/icount";
import { createDraft, snapshotAction, saveMethodology } from "./actions";
import { Pill, Bars } from "./ui";

type SP = Record<string, string | undefined>;
type Snap = { id: number; title: string; state: string; data_cutoff: string; survey_versions: string[]; disclosure_policy: { min_group: number; version: number }; methodology_version: number | null;
  artifact: Artifact | null; artifact_hash: string | null; checks: Check[]; checks_at: string | null; stale_since: string | null; preparer: string | null; prepared_by: string | null; reviewer: string | null; review_note: string;
  approved_at: string | null; scheduled_for: string | null; published_at: string | null; supersedes: number | null; removed_at: string | null; removed_reason: string; created_at: string; version: number };
const SUBS: [string, string, string[]][] = [["drafts", "Drafts", ["draft", "changes_required", "ready_for_review", "approved", "scheduled"]], ["published", "Published", ["published"]], ["archived", "Archived", ["superseded", "withdrawn"]], ["methodology", "Checks & methodology", []]];

export async function Publication({ staff, sp, here }: { staff: Staff; sp: SP; here: string }) {
  const sub = SUBS.some(([k]) => k === sp.sub) ? sp.sub! : "drafts";
  const open = unref(sp.snap, "IC-PUB");
  const states = SUBS.find(([k]) => k === sub)![2];
  const rows = sub === "methodology" ? [] : ((await sql`select s.*, p.name preparer, r.name reviewer from icount.snapshots s left join "user" p on p.id = s.prepared_by left join "user" r on r.id = s.reviewed_by
    where s.state = any(${states}) order by s.created_at desc limit 50`) as Snap[]);
  return (
    <>
      <nav className="seg" aria-label="Publication views" style={{ marginLeft: 0, marginBottom: 12 }}>{SUBS.map(([k, l]) => <a key={k} href={link(BASE, { tab: "publication" }, { sub: k })} aria-current={sub === k ? "page" : undefined}>{l}</a>)}</nav>
      {sub === "methodology" ? <Methodology staff={staff} here={here} /> : (
        <div className={open ? "split" : ""}>
          <section className="panel">
            <div className="panel-h"><h2>{SUBS.find(([k]) => k === sub)![1]} releases</h2></div>
            {sub === "drafts" && can(staff, "icount.draft") && (
              <form action={createDraft} className="filters"><input type="hidden" name="return" value={here} />
                <input name="title" placeholder="Release title" aria-label="Release title" /><label className="small">Data cutoff <input type="date" name="cutoff" defaultValue={new Date().toISOString().slice(0, 10)} max={new Date().toISOString().slice(0, 10)} /></label>
                <button className="btn-a sm"><Icon name="plus" size={14} /> New draft</button></form>
            )}
            {rows.length === 0 ? <div className="empty"><b>No {sub} releases.</b>{sub === "published" ? "Nothing has been published from this app. The public iCount page still runs on WordPress." : ""}</div> : (
              <div className="tbl-wrap"><table className="tbl">
                <thead><tr><th>Snapshot</th><th>Data cutoff</th><th>Versions</th><th>Policy</th><th>State</th><th className="wide-only">Prepared / reviewed</th><th className="wide-only">Published</th><th>Issues</th></tr></thead>
                <tbody>{rows.map((s) => {
                  const issues = s.checks.filter((c) => c.status !== "pass").length;
                  return (
                    <tr key={s.id} className={open === s.id ? "sel" : undefined}>
                      <td><a className="ttl" href={link(BASE, { tab: "publication", sub }, { snap: String(s.id) })} data-open>{ref.snap(s.id)}</a><span className="sub">{s.title}</span></td>
                      <td>{day(s.data_cutoff)}</td><td>{s.survey_versions.join(", ")}</td><td className="small">min {s.disclosure_policy.min_group} · v{s.disclosure_policy.version}</td>
                      <td><Pill m={SNAP_STATE} k={s.state} />{s.stale_since && !s.published_at && <span className="sub t-warn">Stale</span>}</td>
                      <td className="wide-only small">{s.preparer ?? "—"}<span className="sub">{s.reviewer ?? "Not reviewed"}</span></td>
                      <td className="wide-only small">{s.published_at ? day(s.published_at) : s.scheduled_for ? `Scheduled ${day(s.scheduled_for)}` : "—"}</td>
                      <td>{!s.checks_at ? <span className="muted small">Not checked</span> : issues ? <span className="pill warn">{issues}</span> : <span className="pill ok">None</span>}</td>
                    </tr>
                  );
                })}</tbody>
              </table></div>
            )}
          </section>
          {open && <SnapshotPanel staff={staff} id={open} sp={sp} here={here} />}
        </div>
      )}
    </>
  );
}

async function SnapshotPanel({ staff, id, sp, here }: { staff: Staff; id: number; sp: SP; here: string }) {
  const [s] = (await sql`select s.*, p.name preparer, r.name reviewer from icount.snapshots s left join "user" p on p.id = s.prepared_by left join "user" r on r.id = s.reviewed_by where s.id = ${id}`) as Snap[];
  const close = link(BASE, sp, { snap: undefined, preview: undefined });
  if (!s) return <aside className="panel drawer"><p>Release not found.</p><a href={close}>Close</a></aside>;
  const a = s.artifact;
  const H = () => <><input type="hidden" name="snap" value={s.id} /><input type="hidden" name="version" value={s.version} /><input type="hidden" name="return" value={here} /></>;
  const editable = ["draft", "changes_required", "ready_for_review"].includes(s.state);
  const warn = s.checks.some((c) => c.status === "warn");
  const fp = s.artifact_hash?.slice(0, 12) ?? "";
  return (
    <aside className="panel drawer" aria-label="Release">
      <div className="drawer-h"><div><div className="muted small">{ref.snap(s.id)} · created {day(s.created_at)} by {s.preparer ?? "—"}</div><h2>{s.title}</h2></div><div className="x"><a href={close} aria-label="Close" data-close><Icon name="close" size={18} /></a></div></div>
      <div className="states"><Pill m={SNAP_STATE} k={s.state} />{s.stale_since && !s.published_at && <span className="pill warn">Stale since {day(s.stale_since)}</span>}{s.published_at && <span className="pill muted"><Icon name="lock" size={12} /> Immutable</span>}</div>
      <dl className="kv small">
        <dt>Data cutoff</dt><dd>{when(s.data_cutoff)}</dd><dt>Survey versions</dt><dd>{s.survey_versions.join(", ")}</dd>
        <dt>Disclosure policy</dt><dd>Minimum group {s.disclosure_policy.min_group}, complementary suppression, v{s.disclosure_policy.version}</dd>
        <dt>Methodology</dt><dd>v{s.methodology_version ?? "—"}</dd><dt>Artifact fingerprint</dt><dd className="small">{fp || "—"}</dd>
        <dt>Public destination</dt><dd className="small">/api/icount/snapshot (JSON) and the approved CSV · the WordPress page isn&apos;t connected yet</dd>
        {s.review_note && <><dt>Review note</dt><dd>{s.review_note}<span className="sub">{s.reviewer}</span></dd></>}
        {s.removed_at && <><dt>Removed</dt><dd>{when(s.removed_at)} · {s.removed_reason}</dd></>}
        {s.supersedes && <><dt>Replaced</dt><dd>{ref.snap(s.supersedes)}</dd></>}
      </dl>
      <h3>Checks {s.checks_at ? <span className="small muted">· {when(s.checks_at)}</span> : null}</h3>
      {!s.checks_at ? <p className="small muted">Not checked yet.</p> : (
        <ul className="attn">{s.checks.map((c) => <li key={c.key}><Icon name={c.status === "pass" ? "check" : "alert"} size={16} /><span><b>{c.label}</b><span>{c.detail}</span></span>
          <span className={`pill ${c.status === "pass" ? "ok" : c.status === "warn" ? "warn" : "bad"}`}>{c.status === "pass" ? "Passed" : c.status === "warn" ? "Review" : "Failed"}</span></li>)}</ul>
      )}
      <div className="row-actions" style={{ margin: "12px 0" }}>
        {editable && can(staff, "icount.draft") && <form action={snapshotAction}><H /><button className="btn-a sm" name="op" value="check">{s.stale_since ? "Rebuild and recheck" : "Run checks"}</button> <button className="btn-a ghost sm" name="op" value="rebuild">Rebuild from data</button></form>}
        {s.state === "ready_for_review" && can(staff, "icount.approve") && (
          <form action={snapshotAction} style={{ display: "grid", gap: 6, width: "100%" }}><H />
            <input name="note" placeholder="Approval or change note" aria-label="Review note" />
            {warn && <label className="small"><input type="checkbox" name="ack" /> I reviewed the items marked Review</label>}
            <span className="row-actions"><button className="btn-a sm" name="op" value="approve" disabled={s.prepared_by === staff.id} title={s.prepared_by === staff.id ? "The preparer can't approve" : undefined}>Approve</button>
              <button className="btn-a wine sm" name="op" value="changes">Request changes</button></span>
            {s.prepared_by === staff.id && <span className="small muted">You prepared this release, so a different person approves it.</span>}
          </form>
        )}
        {["approved", "scheduled"].includes(s.state) && can(staff, "icount.publish") && (
          <form action={snapshotAction} style={{ display: "grid", gap: 6, width: "100%" }}><H />
            <p className="small">Publishing makes <b>{ref.snap(s.id)}</b> (fingerprint <code>{fp}</code>) the only release served publicly and supersedes the current one. Type the fingerprint to confirm.</p>
            <input name="confirm_hash" placeholder="Fingerprint" aria-label="Artifact fingerprint" autoComplete="off" />
            <span className="row-actions"><button className="btn-a sm" name="op" value="publish">Publish now</button></span>
            {s.state === "approved" && <span className="row-actions"><input type="datetime-local" name="at" aria-label="Publish at (UTC)" /><button className="btn-a ghost sm" name="op" value="schedule">Schedule (UTC)</button></span>}
            {can(staff, "icount.approve") && <button className="btn-a ghost sm" name="op" value="changes" formNoValidate>Send back for changes</button>}
          </form>
        )}
        {s.state === "published" && can(staff, "icount.publish") && (
          <form action={snapshotAction} style={{ display: "grid", gap: 6, width: "100%" }}><H />
            <input name="note" placeholder="Why public availability is removed" aria-label="Removal reason" />
            <button className="btn-a wine sm" name="op" value="remove" data-confirm="Remove this release from public availability? Public pages will show no release until a replacement is published.">Remove public availability</button>
            <span className="small muted">For urgent corrections (for example after a withdrawal). Corrections are a new draft; this release is never edited.</span>
          </form>
        )}
      </div>
      {a && <>
        <h3>Preview: exactly what the public page and CSV show</h3>
        <div className="ic-preview">
          <p><b>{a.total == null ? "Not enough responses to publish" : `${a.total.toLocaleString()} people have counted themselves`}</b> <span className="small muted">as of {day(a.cutoff)}</span></p>
          <h4>Where participants live</h4><Bars s={a.countries} label="Country" denominator="respondents" max={8} />
          <h4>Roots</h4><Bars s={a.roots} label="Roots country" denominator="respondents" max={8} />
          <h4>Age range</h4><Bars s={a.age} label="Age range" denominator="respondents" />
          <p className="small muted">{a.notes.join(" ")}</p>
        </div>
      </>}
      <h3 style={{ marginTop: 14 }}>Change log</h3>
      <RecordTimeline type="icount_snapshot" id={ref.snap(s.id)} />
    </aside>
  );
}

async function Methodology({ staff, here }: { staff: Staff; here: string }) {
  const [m] = (await sql`select version, body, created_at, u.name by_name from icount.methodology left join "user" u on u.id = created_by order by version desc limit 1`) as { version: number; body: Record<string, string>; created_at: string; by_name: string | null }[];
  const labels: [string, string][] = [["voluntary", "Voluntary participation"], ["self_reported", "Self-reported answers"], ["eligibility", "Eligibility"], ["period", "Survey period"], ["quality", "Quality handling"],
    ["missing", "Missing data"], ["multiple_selection", "Multiple-selection questions"], ["suppression", "Suppression"], ["limitations", "Limitations"], ["withdrawal", "Withdrawal effects"]];
  const edit = can(staff, "icount.draft");
  return (
    <div className="ic-2">
      <section className="panel">
        <div className="panel-h"><div><h2>Methodology v{m?.version}</h2><span className="small muted">Saved {when(m?.created_at)}{m?.by_name ? ` by ${m.by_name}` : " (initial text)"} · each save is a new version</span></div></div>
        <form action={saveMethodology}><input type="hidden" name="return" value={here} />
          {labels.map(([k, l]) => <div className="field" key={k}><label htmlFor={`m-${k}`}>{l}</label><textarea id={`m-${k}`} name={k} rows={2} defaultValue={m?.body[k] ?? ""} readOnly={!edit} /></div>)}
          {edit && <button className="btn-a sm">Save as new version</button>}
        </form>
      </section>
      <section className="panel">
        <h2>Publication checks</h2>
        <ul className="list small">{[
          ["Eligibility and quality exclusions", "Open quality reviews hold responses out; reported as review items."],
          ["Withdrawal processing cutoff", "Fails while any received withdrawal isn't fully processed."],
          ["Minimum group size", "Policy value from settings (never below 10). Not a guarantee of anonymity on its own."],
          ["Complementary suppression", "Recomputed from the artifact: no hidden group recoverable from a published total."],
          ["Totals and percentages", "Whole-number percentages of the published total only."],
          ["Cross-filter inference", "Releases publish single dimensions and cities within published countries only."],
          ["Geographic drill-down", "Cities only under published countries, same rules within each."],
          ["Differences from previous release", "Flags groups that changed by fewer than the minimum since the last release."],
          ["Missing-data handling", "Not answered is a category under the same rules."],
          ["Methodology", "A version must be attached; an older version is flagged."],
          ["Survey-version compatibility", "Included versions must ask reported questions the same way."],
          ["Export consistency", "Preview, CSV and public JSON come from the one stored artifact."],
        ].map(([t, d]) => <li key={t}><span className="grow"><b>{t}</b><span>{d}</span></span></li>)}</ul>
        <p className="small muted">No differential privacy or weighting is applied. Approval needs a different person from the preparer; publishing needs the publish permission and a typed artifact fingerprint.</p>
      </section>
    </div>
  );
}
