import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { day, when } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { BASE, REVIEW_LABEL, RPUB_LABEL, KIND_LABEL, LINK_KEYS, RIGHTS } from "@/lib/admin/artists";
import { saveRelease, releaseDecision, setReleasePublication, checkReleaseLinks } from "./actions";

type SP = Record<string, string | undefined>;
const PER = 25;
const Pill = ({ v }: { v?: [string, string] }) => (v ? <span className={`pill ${v[1]}`}>{v[0]}</span> : null);
const STREAM_KEYS = LINK_KEYS.filter(([k]) => ["spotify", "apple_music", "youtube", "audiomack", "boomplay"].includes(k));
type Release = {
  id: number; title: string; kind: string; artwork_url: string; artwork_rights: string; release_date: string | null; genre: string; links: Record<string, string>; credits: string;
  rights_confirmed: boolean; released_externally: boolean; review: string; publication: string; review_reason: string; content_post_wp_id: number | null; campaign_ref: string;
  links_checked_at: string | null; links_status: string; version: number; created_at: string; updated_at: string; artists: { id: number; name: string; role: string }[] | null;
};
const COLS = sql`r.*, r.release_date::text release_date, (select json_agg(json_build_object('id', p.id, 'name', p.name, 'role', x.role) order by x.role desc, p.name) from artist_release_artists x join artist_profiles p on p.id = x.artist_id where x.release_id = r.id) artists`;
const who = (r: Release) => {
  const a = r.artists ?? [];
  const p = a.filter((x) => x.role === "primary").map((x) => x.name).join(", ");
  const f = a.filter((x) => x.role === "featured").map((x) => x.name);
  return p + (f.length ? ` feat. ${f.join(", ")}` : "");
};
const dateOnly = (d: string | Date | null) => (!d ? "" : d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10));

/** Releases: editorial review and publication are separate; "out on streaming" is a third, independent fact. */
export async function Releases({ sp, staff }: { sp: SP; staff: Staff }) {
  const page = pageNum(sp.page);
  const q = (sp.q ?? "").trim().slice(0, 80);
  const like = `%${q}%`;
  const review = Object.keys(REVIEW_LABEL).includes(sp.review ?? "") ? sp.review! : "";
  const pub = Object.keys(RPUB_LABEL).includes(sp.rpub ?? "") ? sp.rpub! : "";
  const kind = Object.keys(KIND_LABEL).includes(sp.kind ?? "") ? sp.kind! : "";
  const rows = (await sql`select ${COLS} from artist_releases r
    where (${review} = '' or r.review = ${review}) and (${pub} = '' or r.publication = ${pub}) and (${kind} = '' or r.kind = ${kind})
      and (${q} = '' or r.title ilike ${like} or r.id::text = ${q} or exists (select 1 from artist_release_artists x join artist_profiles p on p.id = x.artist_id where x.release_id = r.id and p.name ilike ${like}))
    order by (r.review = 'in_review') desc, r.release_date desc nulls last, r.id desc limit ${PER + 1} offset ${(page - 1) * PER}`) as Release[];
  const shown = rows.slice(0, PER);
  const filtered = q || review || pub || kind;
  return (
    <>
      <form className="filters" method="get">
        <input type="hidden" name="tab" value="releases" />
        <input type="search" name="q" defaultValue={q} placeholder="Title, artist or release ID" aria-label="Search releases" />
        <select name="review" defaultValue={review} aria-label="Review"><option value="">Any review status</option>{Object.entries(REVIEW_LABEL).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        <select name="rpub" defaultValue={pub} aria-label="Publication"><option value="">Any publication</option>{Object.entries(RPUB_LABEL).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        <select name="kind" defaultValue={kind} aria-label="Type"><option value="">Any type</option>{Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <button className="btn-a ghost">Apply</button>
        {filtered && <a className="btn-a ghost" href={link(BASE, {}, { tab: "releases" })}>Clear</a>}
        {can(staff, "releases.manage") && <a className="btn-a sm" href={link(BASE, {}, { tab: "releases", new: "release" })} style={{ marginLeft: "auto" }}><Icon name="plus" size={14} /> Add release</a>}
      </form>
      {shown.length === 0 ? <div className="empty"><b>{filtered ? "No releases match these filters." : "No releases yet."}</b>{filtered ? <a href={link(BASE, {}, { tab: "releases" })}>Clear filters</a> : "Releases staff add or artists submit appear here for review. The music page's new-music feed isn't copied in."}</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Release</th><th>Released</th><th>Review</th><th>Publication</th></tr></thead>
          <tbody>{shown.map((r) => (
            <tr key={r.id} className={sp.open === String(r.id) ? "sel" : undefined}>
              <td><div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                {r.artwork_url ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={r.artwork_url} alt="" width={40} height={40} loading="lazy" style={{ borderRadius: 6, objectFit: "cover", flex: "none" }} /> : <span className="thumb" style={{ width: 40, height: 40, flex: "none" }}><Icon name="music" size={16} /></span>}
                <span style={{ minWidth: 0 }}><a className="ttl" href={link(BASE, sp, { open: String(r.id), new: undefined, edit: undefined })}>{r.title}</a><span className="sub">{who(r) || "No artist linked"} · {KIND_LABEL[r.kind]}</span></span>
              </div></td>
              <td className="nowrap">{dateOnly(r.release_date) || <span className="muted">—</span>}{r.released_externally ? <span className="sub">Out on streaming</span> : null}</td>
              <td><Pill v={REVIEW_LABEL[r.review]} />{r.links_status === "broken" && <span className="sub" style={{ color: "var(--a-wine)" }}>Broken link</span>}</td>
              <td><Pill v={RPUB_LABEL[r.publication]} /></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <div className="pager"><span>Showing {shown.length ? (page - 1) * PER + 1 : 0}–{(page - 1) * PER + shown.length}</span>{page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}{rows.length > PER && <a className="btn-a wine sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}</div>
    </>
  );
}

async function load(id: string) {
  if (!/^\d{1,12}$/.test(id)) return null;
  const [r] = (await sql`select ${COLS} from artist_releases r where r.id = ${id}`) as Release[];
  return r ?? null;
}

export async function ReleasePanel({ id, sp, staff }: { id: string; sp: SP; staff: Staff }) {
  const close = link(BASE, sp, { open: undefined });
  const r = await load(id);
  if (!r) return <aside className="panel drawer"><div className="empty"><b>Release not found.</b><a href={close}>Close</a></div></aside>;
  const here = link(BASE, sp);
  const manage = can(staff, "releases.manage");
  const H = () => <><input type="hidden" name="release" value={r.id} /><input type="hidden" name="return" value={here} /></>;
  const hasLink = Object.values(r.links).some(Boolean);
  return (
    <aside className="panel drawer" aria-label="Release details">
      <div className="drawer-h">
        {r.artwork_url ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={r.artwork_url} alt="" width={64} height={64} style={{ borderRadius: 8, objectFit: "cover" }} /> : <span className="thumb" style={{ width: 64, height: 64 }}><Icon name="music" /></span>}
        <div style={{ minWidth: 0 }}>
          <div className="muted small">{KIND_LABEL[r.kind]} #{r.id}{r.genre ? ` · ${r.genre}` : ""}</div>
          <h2>{r.title}</h2>
          <div className="muted small">{who(r) || "No artist linked"}</div>
          <div className="states"><Pill v={REVIEW_LABEL[r.review]} /><Pill v={RPUB_LABEL[r.publication]} />{r.released_externally && <span className="pill">Out on streaming</span>}</div>
        </div>
        <div className="x"><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div>
      </div>
      {manage && <div className="row-actions" style={{ marginTop: 0 }}><a className="btn-a sm" href={link(BASE, sp, { edit: String(r.id), open: undefined })}><Icon name="pencil" size={14} /> Edit</a></div>}
      <dl className="kv">
        <dt>Artists</dt><dd>{(r.artists ?? []).map((a, i) => <span key={a.id}>{i ? ", " : ""}<a href={link(BASE, {}, { open: String(a.id) })}>{a.name}</a>{a.role === "featured" ? " (featured)" : ""}</span>)}</dd>
        <dt>Release date</dt><dd>{dateOnly(r.release_date) || "Not set"}</dd>
        <dt>Links</dt><dd>{hasLink ? STREAM_KEYS.filter(([k]) => r.links[k]).map(([k, l], i) => <span key={k}>{i ? " · " : ""}<a href={r.links[k]} target="_blank" rel="noopener nofollow">{l}</a></span>) : <span className="muted">None yet</span>}
          <span className="sub">{r.links_checked_at ? `Checked ${when(r.links_checked_at)}: ${r.links_status === "ok" ? "all responded" : "some didn't respond"}` : "Not checked yet"}</span></dd>
        <dt>Credits</dt><dd style={{ whiteSpace: "pre-wrap" }}>{r.credits || "—"}</dd>
        <dt>Artwork rights</dt><dd>{RIGHTS[r.artwork_rights]}</dd>
        <dt>Rights confirmed</dt><dd>{r.rights_confirmed ? "Yes" : "Not yet"}</dd>
        <dt>Editorial post</dt><dd>{r.content_post_wp_id ? <a href={`/manage/content/?open=post%3A${r.content_post_wp_id}`}>Post #{r.content_post_wp_id}</a> : "None linked"}</dd>
        {r.campaign_ref && <><dt>Campaign</dt><dd>{r.campaign_ref}</dd></>}
        {r.review_reason && <><dt>Review note</dt><dd>{r.review_reason}</dd></>}
        <dt>Updated</dt><dd>{when(r.updated_at)}</dd>
      </dl>
      {manage && (
        <>
          <h3>Review</h3>
          <ul className="small" style={{ paddingLeft: 18, marginTop: 0 }}>
            <li>{r.rights_confirmed ? "✓" : "○"} Rights and authorization confirmed</li>
            <li>{hasLink ? "✓" : "○"} At least one official streaming or watch link</li>
            <li>{r.links_status === "ok" ? "✓" : "○"} Links checked</li>
          </ul>
          {["draft", "changes_requested"].includes(r.review) && <form action={releaseDecision}><H /><input type="hidden" name="decision" value="submit" /><button className="btn-a sm">Submit for review</button></form>}
          {r.review === "in_review" && (
            <form action={releaseDecision}><H />
              <div className="field"><label htmlFor="rd-r">Reason <span className="muted">(required to request changes or reject)</span></label><textarea id="rd-r" name="reason" maxLength={1000} style={{ minHeight: 50 }} /></div>
              <div className="row-actions" style={{ flexWrap: "wrap" }}>
                <button className="btn-a sm" name="decision" value="approve">Approve</button>
                <button className="btn-a ghost sm" name="decision" value="changes">Request changes</button>
                <button className="btn-a ghost sm" name="decision" value="reject">Reject</button>
              </div>
            </form>
          )}
          {["approved", "rejected"].includes(r.review) && <form action={releaseDecision}><H /><input type="hidden" name="decision" value="reopen" /><button className="btn-a ghost sm">Reopen review</button></form>}
          <h3>Publication</h3>
          <div className="row-actions" style={{ flexWrap: "wrap" }}>
            {r.publication !== "published" && <form action={setReleasePublication}><H /><input type="hidden" name="op" value="publish" /><button className="btn-a sm" disabled={r.review !== "approved"} title={r.review !== "approved" ? "Approve the release first" : undefined}>Publish</button></form>}
            {r.publication === "published" && <form action={setReleasePublication}><H /><input type="hidden" name="op" value="unpublish" /><button className="btn-a ghost sm">Unpublish</button></form>}
            {r.publication !== "archived" && <form action={setReleasePublication}><H /><input type="hidden" name="op" value="archive" /><button className="btn-a ghost sm">Archive</button></form>}
            {hasLink && <form action={checkReleaseLinks}><H /><button className="btn-a ghost sm">Check links</button></form>}
          </div>
          <p className="small muted">Approval says the release is fine for Tokunbo; publishing shows it. Neither changes whether it&apos;s out on streaming services.</p>
        </>
      )}
      <h3>History</h3>
      <RecordTimeline type="artist" id={`release:${r.id}`} />
    </aside>
  );
}

export async function ReleaseForm({ sp, staff, expanded }: { sp: SP; staff: Staff; expanded: boolean }) {
  const editing = sp.edit && /^\d{1,12}$/.test(sp.edit) ? sp.edit : null;
  const r = editing ? await load(editing) : null;
  const close = link(BASE, sp, { new: undefined, edit: undefined, expand: undefined, primary: undefined, open: editing ?? undefined });
  if (editing && !r) return <aside className="panel drawer"><div className="empty"><b>Release not found.</b><a href={close}>Close</a></div></aside>;
  const primary = r?.artists?.find((a) => a.role === "primary")?.id ?? (/^\d{1,12}$/.test(sp.primary ?? "") ? sp.primary : "");
  const featured = (r?.artists ?? []).filter((a) => a.role === "featured").map((a) => a.id).join(", ");
  return (
    <aside className={`panel ${expanded ? "" : "drawer"}`} aria-label={editing ? "Edit release" : "Add release"}>
      <div className="drawer-h">
        <div style={{ minWidth: 0 }}><div className="muted small">{editing ? `Release #${editing}` : "New release"}</div><h2>{editing ? "Edit release" : "Add release"}</h2></div>
        <div className="x"><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div>
      </div>
      <form action={saveRelease} data-warn>
        <input type="hidden" name="return" value={close} />
        {r && <><input type="hidden" name="release" value={r.id} /><input type="hidden" name="version" value={r.version} /></>}
        <div className="field"><label htmlFor="rt">Title</label><input id="rt" name="title" required maxLength={200} defaultValue={r?.title} /></div>
        <div className="grid g2" style={{ gap: 10 }}>
          <div className="field"><label htmlFor="rk">Type</label><select id="rk" name="kind" required defaultValue={r?.kind ?? "single"}>{Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div className="field"><label htmlFor="rdt">Release date</label><input id="rdt" type="date" name="release_date" defaultValue={dateOnly(r?.release_date ?? null)} /></div>
          <div className="field"><label htmlFor="rp">Primary artist ID</label><input id="rp" name="primary" inputMode="numeric" required defaultValue={primary ?? ""} /></div>
          <div className="field"><label htmlFor="rf">Featured artist IDs <span className="muted">(comma-separated)</span></label><input id="rf" name="featured" defaultValue={featured} /></div>
          <div className="field"><label htmlFor="rg">Genre</label><input id="rg" name="genre" maxLength={80} defaultValue={r?.genre} /></div>
          <div className="field"><label htmlFor="rc">Editorial post ID <span className="muted">(Content &amp; Media)</span></label><input id="rc" name="content_post" inputMode="numeric" defaultValue={r?.content_post_wp_id ?? ""} /></div>
          <div className="field"><label htmlFor="ra">Artwork link</label><input id="ra" name="artwork_url" maxLength={500} placeholder="https://" defaultValue={r?.artwork_url} /></div>
          <div className="field"><label htmlFor="rar">Artwork rights</label><select id="rar" name="artwork_rights" defaultValue={r?.artwork_rights ?? "unknown"}>{Object.entries(RIGHTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        </div>
        <fieldset className="field"><legend>Official links</legend>
          <div className="grid g2" style={{ gap: 10 }}>{STREAM_KEYS.map(([k, l]) => <div className="field" key={k} style={{ margin: 0 }}><label htmlFor={`rl_${k}`}>{l}</label><input id={`rl_${k}`} name={`link_${k}`} maxLength={300} placeholder="https://" defaultValue={r?.links[k] ?? ""} /></div>)}</div>
        </fieldset>
        <div className="field"><label htmlFor="rcr">Credits</label><textarea id="rcr" name="credits" maxLength={2000} defaultValue={r?.credits} style={{ minHeight: 60 }} /></div>
        <div className="field"><label htmlFor="rcm">Campaign reference <span className="muted">(optional)</span></label><input id="rcm" name="campaign_ref" maxLength={120} defaultValue={r?.campaign_ref} /></div>
        <label className="check"><input type="checkbox" name="rights_confirmed" defaultChecked={r?.rights_confirmed} /> The artist or their team confirmed we may feature this release and its artwork</label>
        <label className="check"><input type="checkbox" name="released_externally" defaultChecked={r?.released_externally} /> Already out on streaming services</label>
        <div className="row-actions"><button className="btn-a">{editing ? "Save changes" : "Create draft"}</button><a className="btn-a ghost" href={close}>Cancel</a></div>
        <p className="small muted">{editing ? "Editing an approved release sends it back to review." : "New releases start as drafts."} {staff.name} is recorded as the editor.</p>
      </form>
    </aside>
  );
}
