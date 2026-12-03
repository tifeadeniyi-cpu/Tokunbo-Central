import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap } from "@/lib/admin/permissions";
import { when, day, plain } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Flash } from "@/lib/admin/work";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { saveMedia } from "../actions";

export const metadata: Metadata = { title: "Media library" };

type SP = { q?: string; kind?: string; rights?: string; alt?: string; page?: string; open?: string; view?: string; ok?: string; err?: string };
const BASE = "/manage/content/media/";
const PER = 36;
const RIGHTS: Record<string, string> = { unknown: "Not recorded", owned: "Owned by Tokunbo Central", licensed: "Licensed", permission: "Used with permission", public_domain: "Public domain / free licence", restricted: "Restricted: do not reuse" };

type M = { wp_id: string; source_url: string; blob_url: string | null; mime_type: string | null; width: number | null; height: number | null; alt: string; caption: string; title: string; uploaded_at: string | null; credit: string; rights_status: string; rights_note: string; version: number; total: number };

export default async function MediaLibrary({ searchParams }: { searchParams: Promise<SP> }) {
  await requireCap("content.edit", BASE);
  const sp = await searchParams;
  const page = pageNum(sp.page);
  const q = (sp.q ?? "").trim().slice(0, 80);
  const kind = ["image", "video", "audio", "application"].includes(sp.kind ?? "") ? sp.kind! : "";
  const rights = sp.rights && RIGHTS[sp.rights] ? sp.rights : "";
  const noAlt = sp.alt === "missing";
  const rows = (await sql`select m.wp_id::text, m.source_url, m.blob_url, m.mime_type, m.width, m.height, coalesce(o.alt, m.alt) alt, coalesce(o.caption, m.caption_html) caption, m.title, m.uploaded_at,
      coalesce(o.credit, '') credit, coalesce(o.rights_status, 'unknown') rights_status, coalesce(o.rights_note, '') rights_note, coalesce(o.version, 0) version, count(*) over()::int total
    from media m left join media_overrides o on o.wp_id = m.wp_id
    where (${q} = '' or m.title ilike ${"%" + q + "%"} or m.path ilike ${"%" + q + "%"} or coalesce(o.alt, m.alt) ilike ${"%" + q + "%"})
      and (${kind} = '' or m.mime_type like ${kind + "/%"})
      and (${rights} = '' or coalesce(o.rights_status, 'unknown') = ${rights})
      and (not ${noAlt} or (coalesce(o.alt, m.alt) = '' and m.mime_type like 'image/%'))
    order by m.uploaded_at desc nulls last, m.wp_id desc limit ${PER} offset ${(page - 1) * PER}`) as M[];
  const total = rows[0]?.total ?? 0;
  const [stats] = (await sql`select count(*)::int n, count(*) filter (where coalesce(o.alt, m.alt) = '' and m.mime_type like 'image/%')::int no_alt,
      count(*) filter (where coalesce(o.rights_status, 'unknown') = 'unknown')::int no_rights, count(*) filter (where m.blob_url is not null)::int copied, count(*) filter (where o.rights_status = 'restricted')::int restricted
    from media m left join media_overrides o on o.wp_id = m.wp_id`) as { n: number; no_alt: number; no_rights: number; copied: number; restricted: number }[];
  const open = sp.open && /^\d+$/.test(sp.open) ? sp.open : null;
  const grid = sp.view !== "list";
  const uploadReady = Boolean(process.env.BLOB_READ_WRITE_TOKEN);

  return (
    <>
      <div className="adm-head">
        <div><h1>Media library</h1><p>Images and files used across articles, pages, listings and events, with alt text, credits and rights.</p></div>
        <div className="actions">
          <a className="btn-a ghost" href="/manage/content/">← Content &amp; Media</a>
          <button className="btn-a" disabled title={uploadReady ? undefined : "Needs file storage (Vercel Blob) to be connected"}><Icon name="upload" size={18} /> Upload</button>
        </div>
      </div>
      <Flash ok={sp.ok} err={sp.err} />
      {!uploadReady && <p className="banner info small">Uploading and replacing files needs file storage. Connect a Vercel Blob store to this project (it adds BLOB_READ_WRITE_TOKEN) and the Upload and Replace buttons switch on. Files are served from WordPress until then; details you edit here are kept.</p>}
      <section className="grid g4">
        <a className="panel kpi" href={BASE}><span className="ico"><Icon name="image" /></span><span><span className="lbl">Files</span><span className="val">{stats?.n ?? 0}</span><span className="sub">{stats?.copied ?? 0} copied to new storage</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { alt: "missing" })}><span className="ico"><Icon name="eye" /></span><span><span className="lbl">Images missing alt text</span><span className="val">{stats?.no_alt ?? 0}</span><span className="sub">Needed for screen readers</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { rights: "unknown" })}><span className="ico"><Icon name="lock" /></span><span><span className="lbl">Rights not recorded</span><span className="val">{stats?.no_rights ?? 0}</span><span className="sub">Record before reuse</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { rights: "restricted" })}><span className="ico"><Icon name="flag" /></span><span><span className="lbl">Restricted</span><span className="val">{stats?.restricted ?? 0}</span><span className="sub">Do not reuse</span></span></a>
      </section>
      <form className="filters" method="get">
        {!grid && <input type="hidden" name="view" value="list" />}
        <input type="search" name="q" defaultValue={q} placeholder="Search file name, title or alt text…" aria-label="Search media" />
        <select name="kind" defaultValue={kind} aria-label="File type"><option value="">All types</option><option value="image">Images</option><option value="video">Video</option><option value="audio">Audio</option><option value="application">Documents</option></select>
        <select name="rights" defaultValue={rights} aria-label="Rights"><option value="">Any rights status</option>{Object.entries(RIGHTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select name="alt" defaultValue={noAlt ? "missing" : ""} aria-label="Alt text"><option value="">Any alt text</option><option value="missing">Missing alt text</option></select>
        <button className="btn-a ghost">Apply</button>
        <span className="seg" role="group" aria-label="View">
          <a href={link(BASE, sp, { view: undefined })} aria-current={grid ? "page" : undefined}>Grid</a>
          <a href={link(BASE, sp, { view: "list" })} aria-current={!grid ? "page" : undefined}>List</a>
        </span>
      </form>
      <div className={open ? "split" : ""}>
        <section className="panel">
          {rows.length === 0 ? <div className="empty"><b>No files match.</b>Try clearing the filters.</div> : grid ? (
            <div className="mgrid">{rows.map((m) => (
              <a key={m.wp_id} href={link(BASE, sp, { open: m.wp_id })} className={sp.open === m.wp_id ? "sel" : undefined} aria-label={m.title || m.alt || `File ${m.wp_id}`}>
                {m.mime_type?.startsWith("image/") ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={m.blob_url ?? m.source_url} alt="" loading="lazy" /> : <span className="thumb"><Icon name={m.mime_type?.startsWith("video/") ? "video" : "file"} /></span>}
                <span className="small">{plain(m.title, 40) || m.source_url.split("/").pop()}</span>
                {!m.alt && m.mime_type?.startsWith("image/") && <span className="pill warn">No alt</span>}
              </a>
            ))}</div>
          ) : (
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>File</th><th>Type</th><th>Alt text</th><th>Rights</th><th>Uploaded</th></tr></thead>
              <tbody>{rows.map((m) => (
                <tr key={m.wp_id} className={sp.open === m.wp_id ? "sel" : undefined}>
                  <td><a className="ttl" href={link(BASE, sp, { open: m.wp_id })}>{plain(m.title, 60) || m.source_url.split("/").pop()}</a></td>
                  <td className="small">{m.mime_type ?? "—"}{m.width ? ` · ${m.width}×${m.height}` : ""}</td>
                  <td className="small">{m.alt ? plain(m.alt, 60) : <span className="pill warn">Missing</span>}</td>
                  <td className="small">{RIGHTS[m.rights_status]}</td>
                  <td className="small">{day(m.uploaded_at)}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
          <div className="pager"><span>Showing {total ? (page - 1) * PER + 1 : 0}–{Math.min(page * PER, total)} of {total}</span>
            {page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}
            {page * PER < total && <a className="btn-a sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}</div>
        </section>
        {open && <MediaDetail id={open} sp={sp} uploadReady={uploadReady} />}
      </div>
    </>
  );
}

async function MediaDetail({ id, sp, uploadReady }: { id: string; sp: SP; uploadReady: boolean }) {
  const [m] = (await sql`select m.wp_id::text, m.source_url, m.blob_url, m.mime_type, m.width, m.height, coalesce(o.alt, m.alt) alt, coalesce(o.caption, m.caption_html) caption, m.title, m.uploaded_at, m.path,
      coalesce(o.credit, '') credit, coalesce(o.rights_status, 'unknown') rights_status, coalesce(o.rights_note, '') rights_note, coalesce(o.version, 0) version, o.updated_at, u.name updated_by
    from media m left join media_overrides o on o.wp_id = m.wp_id left join "user" u on u.id = o.updated_by where m.wp_id = ${id}`) as (M & { path: string; updated_at: string | null; updated_by: string | null })[];
  const close = link(BASE, sp, { open: undefined });
  if (!m) return <aside className="panel drawer"><div className="empty"><b>File not found.</b><a href={close}>Back to the library</a></div></aside>;
  // Where the file is used: featured image or embedded in body text. Matching by the uploads path catches resized copies too.
  const stem = m.path.replace(/\.[a-z0-9]+$/i, "");
  const like = `%${stem}%`;
  const usage = (await sql`
      select 'Article' kind, p.title, p.path, p.status from posts p where p.featured_media_wp = ${id} or p.content_html like ${like}
      union all select 'Page', g.title, g.path, g.status from pages g where g.featured_media_wp = ${id} or g.content_html like ${like}
      union all select 'Listing', l.title, l.path, l.status from listings l where l.featured_media_wp = ${id}
      union all select 'Event', e.title, e.path, e.status from events e where e.featured_media_wp = ${id}
      limit 50`) as { kind: string; title: string; path: string; status: string }[];
  const live = usage.filter((u) => u.status === "publish").length;
  const isImage = m.mime_type?.startsWith("image/");

  return (
    <aside className="panel drawer" aria-label="File details">
      <div className="drawer-h"><div style={{ minWidth: 0 }}><div className="muted small">File {m.wp_id} · {m.mime_type}{m.width ? ` · ${m.width}×${m.height}` : ""}</div><h2>{plain(m.title, 80) || m.path.split("/").pop()}</h2></div>
        <div className="x"><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div></div>
      {isImage ? /* eslint-disable-next-line @next/next/no-img-element */ <img className="cover" src={m.blob_url ?? m.source_url} alt={m.alt} /> : <p><a href={m.source_url} target="_blank" rel="noopener">Open file <Icon name="external" size={14} /></a></p>}
      <dl className="kv">
        <dt>Uploaded</dt><dd>{when(m.uploaded_at)}</dd>
        <dt>Stored</dt><dd>{m.blob_url ? "New site storage" : "WordPress uploads (copied at cutover)"}</dd>
        <dt>Used in</dt><dd>{usage.length ? `${usage.length} place${usage.length === 1 ? "" : "s"} (${live} live)` : "Not used anywhere we can see"}</dd>
      </dl>
      <form action={saveMedia} data-warn>
        <input type="hidden" name="media" value={m.wp_id} /><input type="hidden" name="version" value={m.version} /><input type="hidden" name="return" value={link(BASE, sp, {})} />
        <div className="field"><label htmlFor="malt">Alt text{isImage && <span className="req"> *</span>}</label><input id="malt" name="alt" defaultValue={m.alt} maxLength={300} /><span className="hint">Describe what the image shows for people who can&apos;t see it. Leave empty only for decorative images.</span></div>
        <div className="field"><label htmlFor="mcap">Caption</label><textarea id="mcap" name="caption" defaultValue={plain(m.caption, 600)} maxLength={600} style={{ minHeight: 60 }} /></div>
        <div className="field"><label htmlFor="mcredit">Credit</label><input id="mcredit" name="credit" defaultValue={m.credit} maxLength={200} placeholder="Photo: name / source" /></div>
        <div className="field"><label htmlFor="mrights">Rights</label><select id="mrights" name="rights_status" defaultValue={m.rights_status}>{Object.entries(RIGHTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div className="field"><label htmlFor="mrnote">Rights or licence note</label><input id="mrnote" name="rights_note" defaultValue={m.rights_note} maxLength={600} placeholder="Licence, expiry, permission record" /></div>
        <button className="btn-a">Save details</button>
        {m.updated_by && <p className="muted small">Last edited by {m.updated_by} · {when(m.updated_at)}</p>}
      </form>
      <hr className="sep" />
      <h3>Where it&apos;s used</h3>
      {usage.length === 0 ? <p className="muted small">No article, page, listing or event uses this file.</p> : (
        <ul className="timeline">{usage.map((u, i) => <li key={i}><b>{u.kind}</b> · {u.status === "publish" && !u.path.startsWith("/?") ? <a href={u.path} target="_blank" rel="noopener" dangerouslySetInnerHTML={{ __html: u.title }} /> : <span dangerouslySetInnerHTML={{ __html: u.title }} />} <span className="muted">{u.status === "publish" ? "Live" : u.status}</span></li>)}</ul>
      )}
      <h3 style={{ marginTop: 12 }}>Replace or delete</h3>
      <div className="row-actions">
        <button className="btn-a ghost" disabled title={uploadReady ? "Coming with file storage" : "Needs file storage"}><Icon name="upload" size={16} /> Replace file</button>
        <button className="btn-a ghost" disabled title="Deleting files is not offered from the portal yet">Delete</button>
      </div>
      <p className="muted small">{live > 0
        ? `Deleting this file would break the image on ${live} live page${live === 1 ? "" : "s"}. Replacing keeps the same address, so pages update without edits.`
        : usage.length ? "Only unpublished items use this file." : "Nothing uses this file, so removing it later would not affect any page."}
        {" "}Replacement keeps the file id and address; the old version is kept so it can be restored.</p>
      <h3 style={{ marginTop: 12 }}>Activity</h3>
      <RecordTimeline type="media" id={m.wp_id} />
    </aside>
  );
}
