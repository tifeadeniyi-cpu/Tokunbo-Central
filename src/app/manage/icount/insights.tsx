import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { when, day } from "@/lib/admin/format";
import { link } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { BASE, BLOCKED, SNAP_STATE, ref, countryName, minGroup, rawCounts, suppress, guardDifference, buildArtifact, type Artifact, type Suppressed } from "@/lib/admin/icount";
import { saveView, deleteView, createDraft } from "./actions";
import { Bars, Pill } from "./ui";

type SP = Record<string, string | undefined>;
/** The controlled catalog: one dimension at a time, plus an optional country filter on the internal dataset. */
const DIMS: [string, string, string][] = [
  ["month", "Participation over time", "New eligible responses per month (UTC)"], ["country", "Country of residence", "Respondents by country they live in"],
  ["city", "City of residence", "Respondents by city, within published countries"], ["roots", "Roots", "Respondents naming each roots country (multiple selection)"],
  ["age", "Age range", "Respondents by age range"], ["conn", "Connection to the diaspora", "Respondents by how they connect"], ["quality", "Quality trend", "Cases created per check run (cases, not people)"],
];

export async function Insights({ staff, sp, here }: { staff: Staff; sp: SP; here: string }) {
  const k = await minGroup();
  const views = (await sql`select id, title, spec, owner_id, shared from icount.saved_views where owner_id = ${staff.id} or shared order by created_at desc limit 20`) as { id: number; title: string; spec: { source: string; dim: string; country: string }; owner_id: string; shared: boolean }[];
  const sv = views.find((v) => String(v.id) === sp.view);
  const p = sv ? { ...sp, src: sv.spec.source, dim: sv.spec.dim, country: sv.spec.country } : sp;
  const snaps = (await sql`select id, title, state, data_cutoff, artifact from icount.snapshots where state not in ('superseded','withdrawn') order by created_at desc limit 10`) as { id: number; title: string; state: string; data_cutoff: string; artifact: Artifact }[];
  const srcSnap = /^\d+$/.test(p.src ?? "") ? snaps.find((s) => String(s.id) === p.src) : undefined;
  const src = srcSnap ? `snap` : "internal";
  const dim = DIMS.some(([d]) => d === p.dim) ? p.dim! : "month";
  const versions = ((await sql`select key from icount.survey_versions where state <> 'draft' order by key`) as { key: string }[]).map((v) => v.key);
  // Country filter: internal only, and only countries published under the policy.
  const base = src === "internal" ? await buildArtifact({ kind: "internal", cutoff: new Date(), versions }, null) : srcSnap!.artifact;
  const countryOk = base.countries.rows.map((r) => r.key);
  const country = src === "internal" && p.country && countryOk.includes(p.country) ? p.country : "";
  let result: Suppressed | null = null; let blockedWhy = "";
  if (dim === "quality") {
    const runs = (await sql`select id::text k, coalesce(cases_created, 0)::int n from icount.quality_runs where status = 'completed' order by id desc limit 12`) as { k: string; n: number }[];
    result = { rows: runs.reverse().map((r) => ({ key: r.k, label: `Run ${r.k}`, n: r.n, pct: null })), total: runs.reduce((a, r) => a + r.n, 0), hidden: 0, blocked: false, multi: false };
  } else if (src === "snap") {
    const a = srcSnap!.artifact;
    result = dim === "month" ? a.months : dim === "country" ? a.countries : dim === "roots" ? a.roots : dim === "age" ? a.age : dim === "conn" ? a.conn
      : { rows: a.cities.flatMap((x) => x.cells.rows.map((r) => ({ ...r, label: `${r.label}, ${x.label}` }))).sort((x, y) => y.n - x.n), total: a.total, hidden: a.cities.reduce((s, x) => s + x.cells.hidden, 0), blocked: a.total == null, multi: false };
  } else if (!country) {
    result = dim === "month" ? base.months : dim === "country" ? base.countries : dim === "roots" ? base.roots : dim === "age" ? base.age : dim === "conn" ? base.conn
      : { rows: base.cities.flatMap((x) => x.cells.rows.map((r) => ({ ...r, label: `${r.label}, ${x.label}` }))).sort((x, y) => y.n - x.n), total: base.total, hidden: base.cities.reduce((s, x) => s + x.cells.hidden, 0), blocked: base.total == null, multi: false };
  } else {
    const all = await rawCounts({ kind: "internal", cutoff: new Date(), versions });
    const f = await rawCounts({ kind: "internal", cutoff: new Date(), versions, country });
    const rest = all.total - f.total;
    if (rest > 0 && rest < k) { blockedWhy = BLOCKED; }
    else if (dim === "country") result = suppress(f.countries, f.total, k);
    else if (dim === "city") result = suppress(f.cities[country] ?? [], f.total, k);
    else {
      const pick = (r: typeof all) => (dim === "month" ? r.months : dim === "roots" ? r.roots : dim === "age" ? r.age : r.conn);
      result = guardDifference(pick(f), pick(all), f.total, k, dim === "roots");
    }
  }
  const [, title, measure] = DIMS.find(([d]) => d === dim)!;
  const exportable = srcSnap && ["approved", "scheduled", "published"].includes(srcSnap.state);

  return (
    <>
      <div className="adm-head" style={{ marginTop: 0 }}><div /><div className="actions">
        <details className="menu"><summary className="btn-a ghost"><Icon name="star" size={18} /> Save view</summary>
          <div className="menu-pop right"><form action={saveView} style={{ display: "grid", gap: 8, minWidth: 260 }}>
            <input type="hidden" name="return" value={here} /><input type="hidden" name="source" value={srcSnap ? String(srcSnap.id) : "internal"} /><input type="hidden" name="dim" value={dim} /><input type="hidden" name="country" value={country} />
            <input name="title" placeholder="View title" aria-label="View title" required /><label className="small"><input type="checkbox" name="shared" /> Share with other iCount staff</label>
            <button className="btn-a sm">Save</button><span className="small muted">Saves the dimension and filters, not the numbers. Checks rerun when it opens.</span></form></div></details>
        {can(staff, "icount.draft") && <form action={createDraft}><input type="hidden" name="return" value={here} /><button className="btn-a ghost"><Icon name="file" size={18} /> Create publication draft</button></form>}
        {exportable && can(staff, "icount.export") && <a className="btn-a" href={`${BASE}export/?snap=${srcSnap!.id}`}><Icon name="upload" size={18} /> Export approved aggregates</a>}
      </div></div>
      <form method="get" className="filters" data-auto>
        <input type="hidden" name="tab" value="insights" />
        <label className="small">Data source <select name="src" defaultValue={srcSnap ? String(srcSnap.id) : "internal"}>
          <option value="internal">Internal eligible dataset</option>
          {snaps.map((s) => <option key={s.id} value={s.id}>{s.state === "published" ? "Published" : "Draft"} {ref.snap(s.id)} · cutoff {day(s.data_cutoff)}</option>)}</select></label>
        <label className="small">View <select name="dim" defaultValue={dim}>{DIMS.map(([d, l]) => <option key={d} value={d}>{l}</option>)}</select></label>
        <label className="small">Country filter <select name="country" defaultValue={country} disabled={src !== "internal" || ["country", "quality"].includes(dim)}>
          <option value="">All countries</option>{base.countries.rows.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}</select></label>
        <button className="btn-a ghost">Apply</button>
        <span className="pill muted">{src === "internal" ? "Internal" : srcSnap!.state === "published" ? "Published" : "Draft"}</span>
      </form>
      <div className="ic-2">
        <section className="panel">
          <div className="panel-h"><div><h2>{title}{country ? ` · ${countryName(country)}` : ""}</h2><span className="small muted">{measure}</span></div></div>
          {blockedWhy ? <div className="empty"><b>{blockedWhy}</b>Try a broader view.</div> : result && <Bars s={result} label={title} denominator={country ? "respondents in this country" : "eligible respondents"} max={dim === "month" || dim === "quality" ? 24 : 12} />}
          <dl className="kv small" style={{ marginTop: 10 }}>
            <dt>Measure</dt><dd>{measure}</dd>
            <dt>Denominator</dt><dd>{dim === "quality" ? "Not applicable" : result?.total == null ? "Hidden" : `${result.total} ${country ? "respondents in the filtered country" : "eligible respondents"}`}</dd>
            <dt>Filters</dt><dd>{country ? `Country of residence: ${countryName(country)}` : "None"}</dd>
            <dt>Survey version</dt><dd>{(srcSnap?.artifact.survey_versions ?? versions).join(", ")}</dd>
            <dt>Missing answers</dt><dd>Shown as Not answered, under the same rules</dd>
            <dt>Last refresh</dt><dd>{srcSnap ? `Generated ${when(srcSnap.artifact.generated_at)}` : `Live, ${when(new Date())}`}</dd>
            <dt>Suppression</dt><dd>Groups under {k} hidden; complementary suppression; filtered views also hide groups recoverable by comparing with the unfiltered view</dd>
          </dl>
        </section>
        <section className="panel">
          <div className="panel-h"><h2>Saved views</h2></div>
          {views.length === 0 ? <p className="small muted">No saved views yet.</p> : <ul className="list">{views.map((v) => (
            <li key={v.id}><span className="grow"><a href={link(BASE, { tab: "insights" }, { view: String(v.id) })}><b>{v.title}</b></a><span>{DIMS.find(([d]) => d === v.spec.dim)?.[1]}{v.spec.country ? ` · ${v.spec.country}` : ""}{v.shared ? " · shared" : ""}</span></span>
              {v.owner_id === staff.id && <form action={deleteView}><input type="hidden" name="view" value={v.id} /><input type="hidden" name="return" value={here} /><button className="btn-a ghost sm" aria-label={`Delete ${v.title}`}><Icon name="close" size={14} /></button></form>}</li>
          ))}</ul>}
          <h3 style={{ marginTop: 16 }}>Releases</h3>
          <ul className="list">{snaps.slice(0, 5).map((s) => <li key={s.id}><span className="grow"><b>{ref.snap(s.id)}</b><span>{s.title}</span></span><Pill m={SNAP_STATE} k={s.state} /></li>)}</ul>
          <p className="small muted">Public reports never query live responses: they read a published snapshot only. No maps are shown, because a map suggests coverage the counts don&apos;t have.</p>
        </section>
      </div>
    </>
  );
}
