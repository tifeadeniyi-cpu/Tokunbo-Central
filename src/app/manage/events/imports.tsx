import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { ago } from "@/lib/admin/format";
import { link } from "@/lib/admin/url";
import { ZONES } from "@/lib/admin/tz";
import { BASE, EVENT_IMPORT_FIELDS } from "@/lib/admin/events";
import { uploadEventImport, validateEventImport, processEventImport, rollbackEventImport } from "./import-actions";

type SP = Record<string, string | undefined>;
const ROW: Record<string, [string, string]> = { pending: ["Not checked", "muted"], ready: ["New event", "ok"], update: ["Update", ""], invalid: ["Invalid", "warn"], duplicate: ["Duplicate in file", "warn"], skipped: ["Skipped", "muted"], created: ["Created", "ok"], updated: ["Updated", "ok"], failed: ["Failed", "bad"] };
const BATCH: Record<string, string> = { uploaded: "Uploaded · map columns", validated: "Checked · ready to confirm", processing: "Importing", done: "Finished", rolled_back: "Rolled back" };
const STEPS = ["Upload", "Map columns", "Check (dry run)", "Confirm", "Import", "Results"];

export async function Imports({ sp, staff }: { sp: SP; staff: Staff }) {
  if (!can(staff, "events.import")) return <div className="empty"><b>Imports need the Import Events permission.</b>Ask an owner to grant it under Settings → Team &amp; roles.</div>;
  const id = /^\d{1,12}$/.test(sp.batch ?? "") ? sp.batch! : null;
  if (!id) {
    const batches = (await sql`select b.*, u.name by_name from event_import_batches b left join "user" u on u.id = b.created_by order by b.created_at desc limit 30`) as { id: number; filename: string; source_label: string; status: string; total: number; created_count: number; updated_count: number; skipped_count: number; failed_count: number; created_at: string; by_name: string | null }[];
    return (
      <>
        <form action={uploadEventImport} className="panel" style={{ padding: 12 }}>
          <h3 style={{ marginTop: 0 }}>Import events from a CSV file</h3>
          <p className="small muted">Columns: title and start are required; venue, city, country, ticket link, source page, description, category, image, image rights, online and status are optional. Rows that match an existing event (same source page, or same title on the same day) update it, but never overwrite fields staff have edited. New events arrive In review, never published directly.</p>
          <div className="grid g3" style={{ gap: 10 }}>
            <div className="field"><label htmlFor="if">CSV file</label><input id="if" type="file" name="file" accept=".csv,text/csv" required /></div>
            <div className="field"><label htmlFor="iz">Default time zone</label><select id="iz" name="zone" defaultValue="America/Chicago">{ZONES.map((z) => <option key={z} value={z}>{z}</option>)}</select><span className="hint">Used when a row has no time zone column.</span></div>
            <div className="field"><label htmlFor="is">Source label <span className="muted">(optional)</span></label><input id="is" name="source_label" maxLength={200} placeholder="e.g. Organizer feed, Dec 2026" /></div>
          </div>
          <button className="btn-a">Upload</button>
        </form>
        <h3>Recent imports</h3>
        {batches.length === 0 ? <p className="muted small">No event imports yet. (The 290 events from WordPress came over with the site migration, not through this tool.)</p> : (
          <div className="tbl-wrap"><table className="tbl"><thead><tr><th>File</th><th>Status</th><th className="num">Rows</th><th className="num">Created</th><th className="num">Updated</th><th className="num">Skipped</th><th className="num">Failed</th><th>By</th></tr></thead>
            <tbody>{batches.map((b) => <tr key={b.id}><td><a className="ttl" href={link(BASE, { tab: "imports", batch: String(b.id) })}>{b.filename}</a><span className="sub">#{b.id}{b.source_label ? ` · ${b.source_label}` : ""}</span></td><td>{BATCH[b.status]}</td>
              <td className="num">{b.total}</td><td className="num">{b.created_count}</td><td className="num">{b.updated_count}</td><td className="num">{b.skipped_count}</td><td className="num">{b.failed_count}</td><td>{b.by_name ?? "staff"}<span className="sub">{ago(b.created_at)}</span></td></tr>)}</tbody></table></div>
        )}
      </>
    );
  }
  const [b] = (await sql`select b.*, u.name by_name from event_import_batches b left join "user" u on u.id = b.created_by where b.id = ${id}`) as { id: number; filename: string; source_label: string; status: string; total: number; created_at: string; by_name: string | null; mapping: { header?: string[]; fields?: Record<string, string>; zone?: string } }[];
  if (!b) return <div className="empty"><b>Import not found.</b><a href={link(BASE, { tab: "imports" })}>Back to imports</a></div>;
  const filter = ROW[sp.rows ?? ""] ? sp.rows! : "";
  const [counts, rows] = await Promise.all([
    sql`select status, count(*)::int n from event_import_rows where batch_id = ${id} group by status` as unknown as Promise<{ status: string; n: number }[]>,
    sql`select row_no, data, status, messages, match_wp_id, event_wp_id from event_import_rows where batch_id = ${id} and (${filter} = '' or status = ${filter}) order by row_no limit 100` as unknown as Promise<{ row_no: number; data: Record<string, string>; status: string; messages: string[]; match_wp_id: number | null; event_wp_id: number | null }[]>,
  ]);
  const n = (s: string) => counts.find((c) => c.status === s)?.n ?? 0;
  const header = b.mapping.header ?? [];
  const fields = b.mapping.fields ?? {};
  const step = b.status === "uploaded" ? 1 : b.status === "validated" ? 3 : b.status === "processing" ? 4 : 5;
  const here = link(BASE, sp);
  const H = () => <><input type="hidden" name="batch" value={id} /><input type="hidden" name="return" value={here} /></>;
  const col = (r: { data: Record<string, string> }, k: string) => (fields[k] ? r.data[fields[k]!] ?? "" : "");
  return (
    <>
      <p className="small"><a href={link(BASE, { tab: "imports" })}>← All imports</a></p>
      <h3 style={{ marginTop: 0 }}>{b.filename} <span className="muted small">· {b.total} rows · by {b.by_name ?? "staff"} {ago(b.created_at)}{b.source_label ? ` · ${b.source_label}` : ""}</span></h3>
      <ol className="steps" aria-label="Import progress">{STEPS.map((s, i) => <li key={s} aria-current={i === step ? "step" : undefined} className={i < step ? "done" : undefined}>{s}</li>)}</ol>
      <p><span className="pill">{BATCH[b.status]}</span></p>
      {["uploaded", "validated"].includes(b.status) && (
        <form action={validateEventImport} className="panel" style={{ padding: 12 }}><H />
          <h4 style={{ marginTop: 0 }}>Map columns</h4>
          <div className="grid g2" style={{ gap: 8 }}>
            {EVENT_IMPORT_FIELDS.map((f) => (
              <div className="field" key={f.key} style={{ margin: 0 }}><label htmlFor={`map_${f.key}`}>{f.label}{f.required ? <span className="req"> *</span> : null}</label>
                <select id={`map_${f.key}`} name={`map_${f.key}`} defaultValue={fields[f.key] ?? ""}><option value="">— not in file —</option>{header.map((h) => <option key={h} value={h}>{h}</option>)}</select></div>
            ))}
            <div className="field" style={{ margin: 0 }}><label htmlFor="mz">Default time zone</label><select id="mz" name="zone" defaultValue={b.mapping.zone ?? "UTC"}>{ZONES.map((z) => <option key={z} value={z}>{z}</option>)}</select></div>
          </div>
          <button className="btn-a" style={{ marginTop: 10 }}>{b.status === "validated" ? "Check again" : "Check rows (dry run)"}</button><span className="small muted"> Nothing changes at this step.</span>
        </form>
      )}
      {b.status !== "uploaded" && (
        <>
          <nav className="seg" aria-label="Row status" style={{ margin: "12px 0" }}>
            <a href={link(BASE, sp, { rows: undefined })} aria-current={!filter ? "page" : undefined}>All ({b.total})</a>
            {Object.entries(ROW).filter(([k]) => n(k)).map(([k, [l]]) => <a key={k} href={link(BASE, sp, { rows: k })} aria-current={filter === k ? "page" : undefined}>{l} ({n(k)})</a>)}
          </nav>
          {(b.status === "validated" || b.status === "processing") && n("ready") + n("update") > 0 && (
            <form action={processEventImport} className="panel" style={{ padding: 12 }}><H />
              <p style={{ marginTop: 0 }}><b>{n("ready")} new events and {n("update")} updates</b> will be applied, {100} rows per run. Invalid, duplicate and skipped rows are left out.</p>
              {b.status === "validated" && <label className="check"><input type="checkbox" name="confirm" /> I&apos;ve reviewed the dry run. Create the new events (In review) and apply the updates.</label>}
              <button className="btn-a">{b.status === "processing" ? "Continue" : "Import"}</button>
            </form>
          )}
          <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Row</th><th>Event</th><th>Start</th><th>Result</th><th>Notes</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.row_no}><td>{r.row_no}</td><td>{col(r, "title") || <span className="muted">—</span>}<span className="sub">{[col(r, "venue"), col(r, "city"), col(r, "country")].filter(Boolean).join(", ")}</span></td>
              <td>{col(r, "start")}</td><td><span className={`pill ${ROW[r.status]?.[1] ?? ""}`}>{ROW[r.status]?.[0] ?? r.status}</span>{(r.event_wp_id ?? r.match_wp_id) && <span className="sub"><a href={link(BASE, {}, { open: String(r.event_wp_id ?? r.match_wp_id) })}>Event #{r.event_wp_id ?? r.match_wp_id}</a></span>}</td>
              <td className="small">{r.messages.join(" · ") || "—"}</td></tr>)}</tbody></table></div>
          {rows.length === 100 && <p className="small muted">Showing the first 100 rows. Filter by result to see others.</p>}
          {["done", "processing"].includes(b.status) && n("created") > 0 && (
            <details className="more"><summary>Roll back this import</summary>
              <form action={rollbackEventImport}><H />
                <p className="small muted">Archives events this import created that nobody has touched (still in review, no tickets, edits or notes). Updates to existing events aren&apos;t reversed; their previous values are in each event&apos;s history.</p>
                <label className="check"><input type="checkbox" name="confirm" /> Roll back</label><button className="btn-a wine sm">Roll back</button></form></details>
          )}
        </>
      )}
    </>
  );
}
