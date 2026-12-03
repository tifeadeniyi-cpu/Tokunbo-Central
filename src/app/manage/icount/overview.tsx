import { sql } from "@/lib/db";
import type { Staff } from "@/lib/admin/permissions";
import { day, when } from "@/lib/admin/format";
import { link } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { BASE, SNAP_STATE, buildArtifact, minGroup, ref, type Artifact, type Check } from "@/lib/admin/icount";
import { Pill, Banner, Bars } from "./ui";

type SP = Record<string, string | undefined>;

export async function Overview({ sp }: { staff: Staff; sp: SP }) {
  const k = await minGroup();
  const [pub] = (await sql`select id, title, published_at, survey_versions, artifact, disclosure_policy from icount.snapshots where state = 'published' limit 1`) as { id: number; title: string; published_at: string; survey_versions: string[]; artifact: Artifact; disclosure_policy: { min_group: number } }[];
  const src = sp.src === "published" && pub ? "published" : "internal";
  const versions = ((await sql`select key, state from icount.survey_versions where state <> 'draft' order by key`) as { key: string; state: string }[]);
  const ver = versions.some((v) => v.key === sp.ver) ? [sp.ver!] : versions.map((v) => v.key);
  const a = src === "published" ? pub!.artifact : await buildArtifact({ kind: "internal", cutoff: new Date(), versions: ver }, null);
  const [c] = (await sql`select
      count(*) filter (where withdrawn_at is null)::int submitted,
      count(*) filter (where withdrawn_at is null and disposition = 'eligible' and survey_version = any(${ver}))::int eligible,
      count(*) filter (where withdrawn_at is null and disposition = 'held')::int held,
      count(*) filter (where withdrawn_at is null and disposition like 'excluded%')::int excluded,
      count(*) filter (where withdrawn_at is not null)::int withdrawn_pending,
      count(distinct live) filter (where withdrawn_at is null and disposition = 'eligible' and live <> '' and survey_version = any(${ver}))::int countries,
      (select count(*)::int from icount.withdrawal_requests where processing <> 'completed') wd_open,
      (select count(*)::int from icount.withdrawal_requests where publication in ('review_needed','replacement_pending')) wd_pub,
      (select count(*)::int from icount.quality_cases where state <> 'resolved') cases_open,
      (select count(distinct response_id)::int from icount.quality_cases where state <> 'resolved' and category = 'possible_duplicate') dup_open,
      (select count(distinct response_id)::int from icount.quality_cases where state <> 'resolved' and category = 'invalid_location') loc_open
    from icount.responses`) as Record<string, number>[];
  const [draft] = (await sql`select id, title, state, checks, checks_at, stale_since, created_at from icount.snapshots where state in ('draft','changes_required','ready_for_review','approved','scheduled') order by created_at desc limit 1`) as { id: number; title: string; state: string; checks: Check[]; checks_at: string | null; stale_since: string | null; created_at: string }[];
  const issues = draft ? draft.checks.filter((x) => x.status !== "pass").length + (draft.stale_since || !draft.checks_at ? 1 : 0) : 0;
  const dim = ["countries", "cities", "roots"].includes(sp.dim ?? "") ? sp.dim! : "countries";
  const cities = { rows: a.cities.flatMap((x) => x.cells.rows.map((r) => ({ ...r, label: `${r.label}, ${x.label}` }))).sort((p, q) => q.n - p.n), total: a.total, hidden: a.cities.reduce((s, x) => s + x.cells.hidden, 0), blocked: a.total == null, multi: false };
  const shown = dim === "cities" ? cities : dim === "roots" ? a.roots : a.countries;
  const fewer = (v: number | undefined) => { const n = v ?? 0; return (n < k && n > 0 ? `Fewer than ${k}` : n.toLocaleString()); };

  return (
    <>
      <form method="get" className="filters" data-auto>
        <input type="hidden" name="tab" value="overview" /><input type="hidden" name="dim" value={dim} />
        <label className="small">Data source <select name="src" defaultValue={src}><option value="internal">Internal eligible dataset (live)</option>{pub && <option value="published">Published snapshot {ref.snap(pub.id)}</option>}</select></label>
        <label className="small">Survey version <select name="ver" defaultValue={sp.ver ?? ""}><option value="">All versions ({versions.map((v) => v.key).join(", ")})</option>{versions.map((v) => <option key={v.key} value={v.key}>{v.key} ({v.state})</option>)}</select></label>
        <button className="btn-a ghost">Apply</button>
        <span className="pill muted">{src === "published" ? "Published view" : "Internal view"}</span>
      </form>
      <Banner title="Aggregate insights only">Survey answers stay separate from member accounts and token claims.</Banner>
      <section className="grid g4" aria-label="iCount summary">
        <a className="panel kpi" href={link(BASE, {}, { tab: "insights" })}><span className="ico"><Icon name="users" /></span><span><span className="lbl">Eligible responses</span><span className="val">{fewer(c!.eligible)}</span><span className="sub">Submitted, not withdrawn, not held or excluded · {ver.join(", ")}</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { tab: "insights", dim: "country" })}><span className="ico"><Icon name="globe" /></span><span><span className="lbl">Countries represented</span><span className="val">{c!.countries}</span><span className="sub">Countries of residence with at least one eligible response (internal count; public views hide small groups)</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { tab: "privacy" })}><span className="ico"><Icon name="layers" /></span><span><span className="lbl">Withdrawals pending</span><span className="val">{c!.wd_open}</span><span className="sub">Requests not yet fully processed · restricted workflow</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { tab: "publication" })}><span className="ico"><Icon name="alert" /></span><span><span className="lbl">Publication checks</span><span className="val">{draft ? issues : "—"}</span><span className="sub">{draft ? `Issues to resolve on ${ref.snap(draft.id)}` : "No draft release in progress"}</span></span></a>
      </section>

      <div className="ic-2" style={{ marginTop: 20 }}>
        <section className="panel">
          <div className="panel-h"><div><h2>Where participants live</h2><span className="small muted">{src === "published" ? `Published ${ref.snap(pub!.id)}` : "Internal eligible dataset"} · {dim === "roots" ? "roots (multiple selection)" : dim === "cities" ? "city of residence" : "country of residence"}</span></div>
            <nav className="seg" aria-label="Breakdown">{[["countries", "Countries"], ["cities", "Cities"], ["roots", "Roots"]].map(([kk, l]) => <a key={kk} href={link(BASE, sp, { dim: kk })} aria-current={dim === kk ? "page" : undefined}>{l}</a>)}</nav></div>
          <Bars s={shown} label={dim === "roots" ? "Roots country" : dim === "cities" ? "City" : "Country"} denominator="eligible respondents" />
          <dl className="kv small" style={{ marginTop: 10 }}>
            <dt>Measure</dt><dd>{dim === "roots" ? "Respondents naming each roots country" : "Respondents"}</dd>
            <dt>Denominator</dt><dd>{a.total == null ? "Hidden (under the minimum group size)" : `${a.total.toLocaleString()} eligible respondents`}</dd>
            <dt>Survey versions</dt><dd>{a.survey_versions.join(", ")}</dd>
            <dt>Period</dt><dd>All responses up to {day(a.cutoff)}</dd>
            <dt>Freshness</dt><dd>{src === "published" ? `Published ${when(pub!.published_at)}` : `Computed ${when(a.generated_at)}`}</dd>
            <dt>Suppression</dt><dd>Minimum group size {a.min_group}, primary and complementary suppression</dd>
          </dl>
          {dim === "roots" && <p className="small muted">Roots is a multiple-selection question (up to five countries), so category counts can add up to more than the number of respondents.</p>}
          <p className="small"><a href={link(BASE, {}, { tab: "insights", dim: dim === "countries" ? "country" : dim === "cities" ? "city" : "roots" })}>View insights →</a></p>
        </section>
        <div style={{ display: "grid", gap: 20 }}>
          <section className="panel">
            <div className="panel-h"><div><h2>Publication readiness</h2><span className="small muted">{draft ? `${ref.snap(draft.id)} · ${day(draft.created_at)}` : "No draft release"}</span></div>{draft && <Pill m={SNAP_STATE} k={draft.state} />}</div>
            {!draft ? <div className="empty"><b>No release in preparation.</b><a href={link(BASE, {}, { tab: "publication" })}>Create a draft</a></div> : !draft.checks_at || draft.stale_since ? (
              <p className="small t-warn"><Icon name="alert" size={14} /> {draft.stale_since ? `Inputs changed ${when(draft.stale_since)}: quality decisions, withdrawals or taxonomy. Its checks must run again.` : "Checks haven't run yet."}</p>
            ) : (
              <ul className="attn">{draft.checks.filter((x) => ["min_group", "complementary", "withdrawals", "methodology", "quality", "versions"].includes(x.key)).map((x) => (
                <li key={x.key}><Icon name={x.status === "pass" ? "check" : "alert"} size={16} /><span><b>{x.label}</b><span>{x.detail}</span></span><span className={`pill ${x.status === "pass" ? "ok" : x.status === "warn" ? "warn" : "bad"}`}>{x.status === "pass" ? "Passed" : x.status === "warn" ? "Review" : "Failed"}</span></li>
              ))}</ul>
            )}
            {draft && <a className="btn-a" style={{ width: "100%", marginTop: 10 }} href={link(BASE, {}, { tab: "publication", snap: String(draft.id) })}>{issues ? `Review ${issues} issue${issues === 1 ? "" : "s"}` : "Open release"}</a>}
            <p className="small muted">Public charts use approved snapshots only.</p>
          </section>
          <section className="panel">
            <div className="panel-h"><div><h2>Public snapshot</h2><span className="small muted">{pub ? `${ref.snap(pub.id)} · published ${day(pub.published_at)} · ${pub.survey_versions.join(", ")}` : "Nothing published from this app yet"}</span></div>{pub && <Pill m={SNAP_STATE} k="published" />}</div>
            {pub ? <dl className="kv small"><dt>Displayed responses</dt><dd>{pub.artifact.total?.toLocaleString() ?? "Hidden"}</dd><dt>Disclosure policy</dt><dd>Minimum group {pub.disclosure_policy.min_group}, complementary suppression (v1)</dd><dt>Small groups</dt><dd>Suppressed</dd><dt>Exports</dt><dd>Approved aggregates only</dd></dl>
              : <p className="small muted">The public iCount page still runs on WordPress with its own figures. Releases published here are served at /api/icount/snapshot for the page to use when it moves.</p>}
            <div className="banner info small"><Icon name="alert" size={16} /><span><b>Not a population estimate.</b> Participation is voluntary and self-reported. Counts describe respondents, not the entire African diaspora.</span></div>
            {pub && <p className="small"><a href={link(BASE, {}, { tab: "publication", snap: String(pub.id), preview: "1" })}>Preview public page</a> · <a href={link(BASE, {}, { tab: "publication", sub: "published" })}>View change log</a></p>}
          </section>
        </div>
      </div>

      <section className="panel">
        <div className="panel-h"><h2>Responses and operations</h2><span className="small muted">Mutually exclusive response states, plus case counts (cases are not responses)</span></div>
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Category</th><th className="num">Count</th><th>Meaning</th><th>Action</th></tr></thead>
          <tbody>
            <tr><td>Eligible</td><td className="num">{c!.eligible}</td><td className="small">Counted in internal aggregates and new releases</td><td><a href={link(BASE, {}, { tab: "insights" })}>Insights →</a></td></tr>
            <tr><td>Held for quality review</td><td className="num">{c!.held}</td><td className="small">Out of aggregates until a reviewer decides</td><td><a href={link(BASE, {}, { tab: "quality" })}>Open queue →</a></td></tr>
            <tr><td>Excluded after review</td><td className="num">{c!.excluded}</td><td className="small">Kept, but not counted</td><td><a href={link(BASE, {}, { tab: "quality", view: "resolved" })}>Resolved →</a></td></tr>
            <tr><td>Withdrawn, removal pending</td><td className="num">{c!.withdrawn_pending}</td><td className="small">Excluded; source removal not finished</td><td><a href={link(BASE, {}, { tab: "privacy" })}>Restricted review →</a></td></tr>
            <tr><td><b>Submitted and retained</b></td><td className="num"><b>{c!.submitted}</b></td><td className="small">Sum of the rows above, excluding withdrawn</td><td /></tr>
            <tr><td>Incomplete submissions</td><td className="num muted">Not retained</td><td className="small">The current form only stores completed submissions</td><td><a href={link(BASE, {}, { tab: "quality", view: "incomplete" })}>Details →</a></td></tr>
            <tr><td>In the published snapshot</td><td className="num">{pub ? pub.artifact.total ?? "Hidden" : "—"}</td><td className="small">{pub ? `As of ${day(pub.artifact.cutoff)} cutoff` : "No release published from this app"}</td><td /></tr>
          </tbody>
        </table></div>
        <p className="small muted">Open quality cases: {c!.cases_open} (unique responses with duplicate signals: {c!.dup_open}; with location flags: {c!.loc_open}). One response can have several cases, so case counts aren&apos;t added to response counts. Publication updates waiting: {c!.wd_pub}.</p>
      </section>
    </>
  );
}
