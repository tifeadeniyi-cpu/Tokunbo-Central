import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { ago, day, when } from "@/lib/admin/format";
import { link } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { IMPORT_FIELDS } from "@/lib/admin/csv";
import { DIR_LABEL, TAB_OF, OWN_SQL, PUB_SQL, PUB_LABEL, OWN_LABEL, type Dir, type Publication } from "@/lib/admin/directory";
import { uploadImport, validateImport, processImport, rollbackImport } from "./import-actions";
import { mergeListings, checkLinks } from "./actions";

type SP = Record<string, string | undefined>;
const BASE = "/manage/directory/";
const ROW: Record<string, [string, string]> = { pending: ["Not checked", "muted"], ready: ["Ready", "ok"], invalid: ["Invalid", "warn"], duplicate: ["Possible duplicate", "warn"], skipped: ["Already imported", "muted"], created: ["Created", "ok"], failed: ["Failed", "warn"] };
const BATCH: Record<string, string> = { uploaded: "Uploaded · map columns", validated: "Checked · ready to confirm", processing: "Creating listings", done: "Finished", rolled_back: "Rolled back" };
const STEPS = ["Upload", "Map columns", "Check (dry run)", "Confirm", "Create", "Results"];

// ---------- Import wizard ----------

export async function Imports({ sp, staff }: { sp: SP; staff: Staff }) {
  if (!can(staff, "directory.import")) return <div className="empty"><b>Imports need the import permission.</b>Ask an owner to grant it under Settings → Team &amp; roles.</div>;
  const id = /^\d{1,12}$/.test(sp.batch ?? "") ? sp.batch! : null;
  if (!id) return <ImportStart />;
  const [b] = (await sql`select b.*, u.name by_name, r.name rb_name from listing_import_batches b left join "user" u on u.id = b.created_by left join "user" r on r.id = b.rolled_back_by where b.id = ${id}`) as (Record<string, unknown> & { directory: Dir; status: string; mapping: { header?: string[]; fields?: Record<string, string> } })[];
  if (!b) return <div className="empty"><b>Import not found.</b><a href={link(BASE, {}, { tab: "imports" })}>Back to imports</a></div>;
  const here = link(BASE, sp, {});
  const filter = ROW[sp.rows ?? ""] ? sp.rows! : "";
  const [counts, rows] = await Promise.all([
    sql`select status, count(*)::int n from listing_import_rows where batch_id = ${id} group by status` as unknown as Promise<{ status: string; n: number }[]>,
    sql`select row_no, data, status, messages, duplicate_of, listing_wp_id from listing_import_rows where batch_id = ${id} and (${filter} = '' or status = ${filter}) order by row_no limit 100` as unknown as Promise<{ row_no: number; data: Record<string, string>; status: string; messages: string[]; duplicate_of: number | null; listing_wp_id: number | null }[]>,
  ]);
  const n = (s: string) => counts.find((c) => c.status === s)?.n ?? 0;
  const header = b.mapping.header ?? [];
  const fields = b.mapping.fields ?? {};
  const step = b.status === "uploaded" ? 1 : b.status === "validated" ? 3 : b.status === "processing" ? 4 : 5;
  const H = () => <><input type="hidden" name="batch" value={id} /><input type="hidden" name="return" value={here} /></>;
  const shownCols = IMPORT_FIELDS.filter((f) => fields[f.key]).slice(0, 6);

  return (
    <>
      <p className="small"><a href={link(BASE, {}, { tab: "imports" })}>← All imports</a></p>
      <h3 style={{ marginTop: 0 }}>{String(b.filename)} <span className="muted small">· {DIR_LABEL[b.directory]} · {Number(b.total)} rows · by {String(b.by_name ?? "staff")} {ago(String(b.created_at))}</span></h3>
      <ol className="steps" aria-label="Import progress">{STEPS.map((s, i) => <li key={s} aria-current={i === step ? "step" : undefined} className={i < step ? "done" : undefined}>{s}</li>)}</ol>
      <p><span className="pill">{BATCH[b.status]}</span>{b.source_label ? <span className="small muted"> · Source: {String(b.source_label)}</span> : null}</p>

      {["uploaded", "validated"].includes(b.status) && (
        <form action={validateImport} className="panel" style={{ padding: 12 }}><H />
          <h4 style={{ marginTop: 0 }}>Map columns</h4>
          <p className="small muted">Match the columns in your file to listing fields. Columns that aren&apos;t mapped are ignored. Only organisation contact details belong in a listing, never a private person&apos;s.</p>
          <div className="grid g2" style={{ gap: 8 }}>
            {IMPORT_FIELDS.map((f) => (
              <div className="field" key={f.key} style={{ margin: 0 }}><label htmlFor={`map_${f.key}`}>{f.label}{f.required ? <span className="req"> *</span> : null}</label>
                <select id={`map_${f.key}`} name={`map_${f.key}`} defaultValue={fields[f.key] ?? ""}><option value="">— not in file —</option>{header.map((h) => <option key={h} value={h}>{h}</option>)}</select></div>
            ))}
          </div>
          <button className="btn-a" style={{ marginTop: 10 }}>{b.status === "validated" ? "Check again" : "Check rows (dry run)"}</button>
          <span className="small muted"> Nothing is created at this step.</span>
        </form>
      )}

      {b.status !== "uploaded" && (
        <section className="grid g4" style={{ marginTop: 12 }} aria-label="Row summary">
          {(b.status === "validated" ? ["ready", "invalid", "duplicate", "skipped"] : ["created", "ready", "failed", "skipped"]).map((s) => (
            <a key={s} className="panel kpi" href={link(BASE, sp, { rows: filter === s ? undefined : s })}><span><span className="lbl">{s === "ready" && b.status !== "validated" ? "Still to create" : ROW[s]![0]}</span><span className="val">{s === "skipped" ? n("skipped") + (b.status !== "validated" ? n("invalid") + n("duplicate") : 0) : n(s)}</span></span></a>
          ))}
        </section>
      )}

      {b.status === "validated" && (
        <form action={processImport} className="panel" style={{ padding: 12, marginTop: 12 }} data-warn><H />
          <h4 style={{ marginTop: 0 }}>Confirm</h4>
          <p className="small">{n("ready")} listings will be created as <b>In review</b> (not public), unclaimed and unverified. Invalid rows, possible duplicates and rows already imported are skipped. Up to 100 are created per run.</p>
          <label className="small" style={{ display: "flex", gap: 6, marginBottom: 8 }}><input type="checkbox" name="confirm" required /> I&apos;ve checked the preview below.</label>
          <button className="btn-a" disabled={!n("ready")}>Create {n("ready")} listings</button>
        </form>
      )}
      {b.status === "processing" && (
        <form action={processImport} className="panel" style={{ padding: 12, marginTop: 12 }}><H />
          <p className="small">{n("created")} created so far, {n("ready")} still to go. Each run creates up to 100; a row is claimed before its listing is made, so pressing twice never creates a listing twice.</p>
          <button className="btn-a">Continue</button>
        </form>
      )}
      {["done", "processing"].includes(b.status) && n("created") > 0 && (
        <details className="panel" style={{ padding: 12, marginTop: 12 }}><summary><b>Roll back this import</b></summary>
          <form action={rollbackImport} style={{ marginTop: 8 }} data-warn><H />
            <p className="small">Archives (doesn&apos;t delete) listings from this file that nobody has touched since: no owner, claim, review, edit or publication. Anything with later activity is kept for you to review one by one.</p>
            <label className="small" style={{ display: "flex", gap: 6, marginBottom: 8 }}><input type="checkbox" name="confirm" required /> Archive the untouched listings from this import.</label>
            <button className="btn-a wine sm">Roll back</button>
          </form></details>
      )}
      {b.status === "rolled_back" && <p className="banner info small">Rolled back {b.rolled_back_at ? when(String(b.rolled_back_at)) : ""}{b.rb_name ? ` by ${String(b.rb_name)}` : ""}. Untouched listings were archived.</p>}

      <h4 style={{ marginTop: 14 }}>Rows {filter ? `· ${ROW[filter]![0]}` : ""} <span className="muted small">(first 100)</span></h4>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Row</th>{(shownCols.length ? shownCols : IMPORT_FIELDS.slice(0, 1)).map((f) => <th key={f.key}>{f.label}</th>)}<th>Result</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.row_no}>
            <td className="small">{r.row_no}</td>
            {(shownCols.length ? shownCols : []).map((f) => <td key={f.key} className="small">{(r.data[fields[f.key]!] ?? "").slice(0, 60)}</td>)}
            {!shownCols.length && <td className="small">{Object.values(r.data).slice(0, 3).join(" · ").slice(0, 80)}</td>}
            <td><span className={`pill ${ROW[r.status]![1]}`}>{ROW[r.status]![0]}</span>
              {r.messages.length > 0 && <span className="sub">{r.messages.join("; ")}</span>}
              {r.duplicate_of && <span className="sub"><a href={link(BASE, {}, { tab: TAB_OF[b.directory], open: String(r.duplicate_of) })}>See #{r.duplicate_of}</a></span>}
              {r.listing_wp_id && <span className="sub"><a href={link(BASE, {}, { tab: TAB_OF[b.directory], open: String(r.listing_wp_id) })}>Listing #{r.listing_wp_id}</a></span>}</td>
          </tr>
        ))}</tbody>
      </table></div>
    </>
  );
}

async function ImportStart() {
  const batches = (await sql`select b.id, b.filename, b.directory, b.status, b.total, b.created_count, b.created_at, u.name from listing_import_batches b left join "user" u on u.id = b.created_by order by b.created_at desc limit 20`) as { id: number; filename: string; directory: Dir; status: string; total: number; created_count: number; created_at: string; name: string | null }[];
  return (
    <>
      <form action={uploadImport} className="panel" style={{ padding: 12 }} encType="multipart/form-data">
        <input type="hidden" name="return" value={link(BASE, {}, { tab: "imports" })} />
        <h3 style={{ marginTop: 0 }}>Import listings from a spreadsheet</h3>
        <p className="small muted">Save your spreadsheet as CSV (up to 2,000 rows and 900 KB). You&apos;ll map the columns and see a dry run before anything is created. Re-uploading the same rows later skips the ones already imported.</p>
        <div className="grid g2" style={{ gap: 10 }}>
          <div className="field"><label htmlFor="idir">Directory</label><select id="idir" name="directory" required defaultValue=""><option value="" disabled>Choose…</option><option value="business">Businesses</option><option value="church">Churches</option><option value="mosque">Mosques</option></select></div>
          <div className="field"><label htmlFor="isrc">Where the data came from</label><input id="isrc" name="source_label" maxLength={200} placeholder="e.g. Houston chamber list, Nov 2026" /></div>
        </div>
        <div className="field"><label htmlFor="ifile">CSV file</label><input id="ifile" type="file" name="file" accept=".csv,text/csv" required /></div>
        <button className="btn-a wine"><Icon name="upload" size={16} /> Upload and map columns</button>
        <p className="small muted" style={{ marginTop: 8 }}>Recognised columns: {IMPORT_FIELDS.map((f) => f.label).join(", ")}.</p>
      </form>
      <h3 style={{ marginTop: 14 }}>Recent imports</h3>
      {batches.length === 0 ? <p className="muted small">No imports yet.</p> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>File</th><th>Directory</th><th>Rows</th><th>Created</th><th>Status</th><th>When</th></tr></thead>
          <tbody>{batches.map((x) => (
            <tr key={x.id}><td><a className="ttl" href={link(BASE, {}, { tab: "imports", batch: String(x.id) })}>{x.filename}</a><span className="sub">by {x.name ?? "staff"}</span></td>
              <td className="small">{DIR_LABEL[x.directory]}</td><td className="small">{x.total}</td><td className="small">{x.created_count}</td>
              <td><span className="pill">{BATCH[x.status]}</span></td><td className="small">{day(x.created_at)}</td></tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}

// ---------- Duplicates and merge ----------

type Cand = { wp_id: number; name: string; city: string; country: string; phone: string; category: string; path: string; dir: Dir; pub: Publication; own: string; owner_name: string | null; owner_wp_user: number | null; reviews: number; claims: number; modified_at: string | null; featured_media_wp: number | null; blurb: string };

async function cands(ids: number[]) {
  if (!ids.length) return [] as Cand[];
  return (await sql`select l.wp_id, l.name, l.city, l.country, l.phone, l.category, l.path, l.directory::text dir, l.modified_at, l.featured_media_wp, l.blurb, l.owner_wp_user, ${PUB_SQL} pub, ${OWN_SQL} own, u.name owner_name,
      (select count(*)::int from listing_reviews r where r.listing_wp_id = l.wp_id) reviews, (select count(*)::int from listing_claims c where c.listing_wp_id = l.wp_id) claims
    from listings l left join listing_admin a on a.wp_id = l.wp_id left join "user" u on u."wpUserId" = l.owner_wp_user where l.wp_id = any(${ids}::bigint[])`) as Cand[];
}

export async function Duplicates({ sp, staff }: { sp: SP; staff: Staff }) {
  const a = /^\d{1,12}$/.test(sp.a ?? "") ? Number(sp.a) : null;
  const b = /^\d{1,12}$/.test(sp.b ?? "") ? Number(sp.b) : null;
  if (a && b && a !== b) return <Compare a={a} b={b} sp={sp} staff={staff} />;
  const groups = (await sql`select directory::text dir, min(name) name, min(city) city, array_agg(wp_id order by wp_id) ids, count(*)::int n
    from listings where status <> 'trash' group by directory, lower(regexp_replace(name, '[^A-Za-z0-9]', '', 'g')), lower(city) having count(*) > 1
    order by count(*) desc, min(name) limit 40`) as { dir: Dir; name: string; city: string; ids: number[]; n: number }[];
  const phones = (await sql`select directory::text dir, regexp_replace(phone, '[^0-9]', '', 'g') ph, array_agg(wp_id order by wp_id) ids, min(name) name
    from listings where status <> 'trash' and length(regexp_replace(phone, '[^0-9]', '', 'g')) >= 8 group by directory, regexp_replace(phone, '[^0-9]', '', 'g')
    having count(*) > 1 and count(distinct lower(regexp_replace(name, '[^A-Za-z0-9]', '', 'g'))) > 1 limit 20`) as { dir: Dir; ph: string; ids: number[]; name: string }[];
  const pick = a ? (await cands([a]))[0] : null;
  const similar = pick ? (await sql`select wp_id, name, city from listings where directory = ${pick.dir}::directory_kind and wp_id <> ${a} and status <> 'trash'
      and (lower(regexp_replace(name, '[^A-Za-z0-9]', '', 'g')) = lower(regexp_replace(${pick.name}, '[^A-Za-z0-9]', '', 'g')) or (phone <> '' and regexp_replace(phone, '[^0-9]', '', 'g') = regexp_replace(${pick.phone}, '[^0-9]', '', 'g'))
        or (name ilike ${`%${pick.name.split(/\s+/).slice(0, 2).join(" ")}%`} and lower(city) = lower(${pick.city}))) limit 10`) as { wp_id: number; name: string; city: string }[] : [];
  return (
    <>
      <div className="row-actions" style={{ marginTop: 0, flexWrap: "wrap" }}>
        <form action={checkLinks}><input type="hidden" name="return" value={link(BASE, sp, {})} /><button className="btn-a ghost sm"><Icon name="link" size={14} /> Check 15 websites now</button></form>
        <span className="small muted">Checks the least recently checked published listings (6-second limit each). Results show as “Broken website links” in Directory attention.</span>
      </div>
      {pick && (
        <section className="panel" style={{ padding: 12, marginBottom: 12 }}>
          <h3 style={{ marginTop: 0 }}>Merge <span dangerouslySetInnerHTML={{ __html: pick.name }} /> with…</h3>
          {similar.length ? <ul className="list">{similar.map((s) => <li key={s.wp_id}><span className="grow"><a href={link(BASE, {}, { tab: "duplicates", a: String(a), b: String(s.wp_id) })} dangerouslySetInnerHTML={{ __html: s.name }} /><span>#{s.wp_id} · {s.city}</span></span><a className="btn-a ghost sm" href={link(BASE, {}, { tab: "duplicates", a: String(a), b: String(s.wp_id) })}>Compare</a></li>)}</ul> : <p className="small muted">No similar listings found automatically.</p>}
          <form method="get" className="filters"><input type="hidden" name="tab" value="duplicates" /><input type="hidden" name="a" value={String(a)} /><input name="b" inputMode="numeric" placeholder="Other listing number" aria-label="Other listing number" required /><button className="btn-a ghost sm">Compare</button></form>
        </section>
      )}
      <h3 style={{ marginTop: 0 }}>Same name and city</h3>
      {groups.length === 0 ? <p className="muted small">No likely duplicates found.</p> : (
        <ul className="list">{groups.map((g) => (
          <li key={g.ids.join("-")}><span className="grow"><b dangerouslySetInnerHTML={{ __html: g.name }} /><span>{DIR_LABEL[g.dir]} · {g.city || "no city"} · {g.n} listings: {g.ids.map((i) => `#${i}`).join(", ")}</span></span>
            <a className="btn-a ghost sm" href={link(BASE, {}, { tab: "duplicates", a: String(g.ids[0]), b: String(g.ids[1]) })}>Compare</a></li>
        ))}</ul>
      )}
      {phones.length > 0 && <>
        <h3>Same phone, different names</h3>
        <p className="small muted">Often branches of one organisation, which should stay separate. Merge only if they&apos;re the same place.</p>
        <ul className="list">{phones.map((g) => (
          <li key={g.ph}><span className="grow"><b dangerouslySetInnerHTML={{ __html: g.name }} /><span>{DIR_LABEL[g.dir]} · {g.ids.map((i) => `#${i}`).join(", ")}</span></span>
            <a className="btn-a ghost sm" href={link(BASE, {}, { tab: "duplicates", a: String(g.ids[0]), b: String(g.ids[1]) })}>Compare</a></li>
        ))}</ul>
      </>}
    </>
  );
}

async function Compare({ a, b, sp, staff }: { a: number; b: number; sp: SP; staff: Staff }) {
  const ls = await cands([a, b]);
  const K = ls.find((l) => l.wp_id === a); const D = ls.find((l) => l.wp_id === b);
  const back = link(BASE, {}, { tab: "duplicates" });
  if (!K || !D) return <div className="empty"><b>One of these listings doesn&apos;t exist.</b><a href={back}>Back</a></div>;
  const rows: [string, (c: Cand) => React.ReactNode][] = [
    ["Name", (c) => <span dangerouslySetInnerHTML={{ __html: c.name }} />], ["Category", (c) => c.category || "—"], ["Location", (c) => [c.city, c.country].filter(Boolean).join(", ") || "—"],
    ["Phone", (c) => c.phone || "—"], ["Description", (c) => c.blurb ? c.blurb.slice(0, 160) : "—"], ["Owner", (c) => c.owner_name ?? (c.owner_wp_user ? `WordPress user #${c.owner_wp_user}` : "Unclaimed")],
    ["Ownership", (c) => <span className={`pill ${OWN_LABEL[c.own]![1]}`}>{OWN_LABEL[c.own]![0]}</span>], ["Publication", (c) => <span className={`pill ${PUB_LABEL[c.pub][1]}`}>{PUB_LABEL[c.pub][0]}</span>],
    ["Reviews / claims", (c) => `${c.reviews} / ${c.claims}`], ["Logo", (c) => c.featured_media_wp ? "Has an image" : "None"], ["Last updated", (c) => c.modified_at ? day(c.modified_at) : "—"],
    ["Address", (c) => <a href={c.path} target="_blank" rel="noopener">{c.path}</a>],
  ];
  const bothOwned = K.owner_wp_user && D.owner_wp_user && K.owner_wp_user !== D.owner_wp_user;
  return (
    <>
      <p className="small"><a href={back}>← All possible duplicates</a></p>
      {K.dir !== D.dir && <p className="banner warn small">These listings are in different directories and can&apos;t be merged.</p>}
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th></th><th>Keep · #{K.wp_id} <a className="small" href={link(BASE, {}, { tab: TAB_OF[K.dir], open: String(K.wp_id) })}>open</a></th><th>Duplicate · #{D.wp_id} <a className="small" href={link(BASE, {}, { tab: TAB_OF[D.dir], open: String(D.wp_id) })}>open</a></th></tr></thead>
        <tbody>{rows.map(([label, f]) => <tr key={label}><th scope="row" className="small">{label}</th><td className="small">{f(K)}</td><td className="small">{f(D)}</td></tr>)}</tbody>
      </table></div>
      <p className="small"><a href={link(BASE, {}, { tab: "duplicates", a: String(b), b: String(a) })}>Swap which one is kept</a></p>
      {can(staff, "directory.merge") && K.dir === D.dir ? (
        <form action={mergeListings} className="panel" style={{ padding: 12 }} data-warn>
          <input type="hidden" name="canonical" value={K.wp_id} /><input type="hidden" name="duplicate" value={D.wp_id} /><input type="hidden" name="return" value={link(BASE, sp, {})} />
          <h4 style={{ marginTop: 0 }}>Merge #{D.wp_id} into #{K.wp_id}</h4>
          <p className="small">Reviews, claims, votes, licence and contact checks, plan history and corrections move to #{K.wp_id}. A member who reviewed both keeps only their review on #{K.wp_id}. #{D.wp_id} is archived (not deleted) and its address redirects to {K.path}.</p>
          <fieldset className="field"><legend className="small">Take these values from the duplicate</legend>
            {[["name", "Name"], ["category", "Category"], ["phone", "Phone"], ["blurb", "Description"]].map(([k, l]) => <label key={k} className="small" style={{ display: "inline-flex", gap: 4, marginRight: 12 }}><input type="checkbox" name="take" value={k} /> {l}</label>)}
            <label className="small" style={{ display: "inline-flex", gap: 4 }}><input type="checkbox" name="take_media" disabled={!D.featured_media_wp} /> Logo</label>
          </fieldset>
          {bothOwned ? (
            <fieldset className="field"><legend className="small">Both listings have different owners. Whose ownership stays?</legend>
              <label className="small" style={{ display: "flex", gap: 6 }}><input type="radio" name="owner" value="keep" defaultChecked /> {K.owner_name ?? `#${K.owner_wp_user}`} (kept listing)</label>
              <label className="small" style={{ display: "flex", gap: 6 }}><input type="radio" name="owner" value="duplicate" /> {D.owner_name ?? `#${D.owner_wp_user}`} (duplicate; ownership verification resets)</label>
            </fieldset>
          ) : <input type="hidden" name="owner" value="keep" />}
          <div className="field"><label htmlFor="mreason">Why these are the same place</label><input id="mreason" name="reason" required minLength={5} maxLength={600} placeholder="Same address and phone; one was imported twice" /></div>
          <label className="small" style={{ display: "flex", gap: 6, marginBottom: 8 }}><input type="checkbox" name="confirm" required /> These are the same place, not two branches.</label>
          <button className="btn-a wine sm"><Icon name="layers" size={14} /> Merge listings</button>
        </form>
      ) : !can(staff, "directory.merge") ? <p className="small muted">Merging needs the merge permission.</p> : null}
    </>
  );
}
