import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { day, when } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { BASE, ARTIST_COLS, ARTIST_FROM, PUBLICATION, PUB_LABEL, REL_LABEL, CLAIM_LABEL, REVIEW_LABEL, RPUB_LABEL, KIND_LABEL, SLOT_LABEL, STAGE_LABEL, LINK_KEYS, RIGHTS, basedIn, type Artist } from "@/lib/admin/artists";
import { saveArtist, setArtistPublication, mergeArtists, artistNote } from "./actions";

type SP = Record<string, string | undefined>;
const PER = 25;
const Pill = ({ v }: { v?: [string, string] }) => (v ? <span className={`pill ${v[1]}`}>{v[0]}</span> : null);
const SORTS: Record<string, string> = { name: "Name A–Z", recent: "Recently updated" };

/** Placement badge comes from live dates, never from a payment: Spotlight only while an approved placement is running. */
export const placement = (a: Pick<Artist, "live_placement" | "next_placement" | "feat">): [string, string] =>
  a.live_placement ? [`Live: ${SLOT_LABEL[a.live_placement]}`, "ok"] : a.next_placement ? [`Scheduled ${day(a.next_placement)}`, "warn"] : a.feat ? ["Featured (music page)", ""] : ["Standard", "muted"];
const verify = (a: Pick<Artist, "rep_user_id" | "rep_verified_at">): [string, string] => (a.rep_user_id && a.rep_verified_at ? ["Representative verified", "ok"] : ["No verified representative", "muted"]);

export async function Profiles({ sp, staff }: { sp: SP; staff: Staff }) {
  const page = pageNum(sp.page);
  const q = (sp.q ?? "").trim().slice(0, 80);
  const like = `%${q}%`;
  const f = {
    pub: (PUBLICATION as readonly string[]).includes(sp.pub ?? "") ? sp.pub! : "", genre: (sp.genre ?? "").slice(0, 60), base: (sp.base ?? "").slice(0, 60), roots: (sp.roots ?? "").slice(0, 60),
    own: ["verified", "none"].includes(sp.own ?? "") ? sp.own! : "", place: ["live", "scheduled", "standard"].includes(sp.place ?? "") ? sp.place! : "",
  };
  const sort = SORTS[sp.sort ?? ""] ? sp.sort! : "name";
  const [genres, roots] = await Promise.all([
    sql`select g, count(*)::int n from artist_profiles, unnest(genres) g where merged_into is null group by 1 order by n desc limit 40` as unknown as Promise<{ g: string; n: number }[]>,
    sql`select r, count(*)::int n from artist_profiles, unnest(roots) r where merged_into is null group by 1 order by n desc limit 40` as unknown as Promise<{ r: string; n: number }[]>,
  ]);
  const rows = (await sql`select ${ARTIST_COLS} from ${ARTIST_FROM}
    where p.merged_into is null and (${q} = '' or p.name ilike ${like} or coalesce(u.name, '') ilike ${like} or p.id::text = ${q} or p.base_label ilike ${like})
      and (${f.pub} = '' or p.publication = ${f.pub}) and (${f.genre} = '' or ${f.genre} = any(p.genres)) and (${f.roots} = '' or ${f.roots} = any(p.roots))
      and (${f.base} = '' or p.base_country ilike ${f.base} or p.base_label ilike ${`%${f.base}%`})
      and (${f.own} = '' or (${f.own} = 'verified' and p.rep_verified_at is not null) or (${f.own} = 'none' and p.rep_user_id is null))
      and (${f.place} = '' or (${f.place} = 'live' and exists (select 1 from artist_placements l where l.artist_id = p.id and l.status = 'approved' and now() between l.starts_at and l.ends_at))
        or (${f.place} = 'scheduled' and exists (select 1 from artist_placements l where l.artist_id = p.id and l.status in ('planned','approved') and l.starts_at > now()))
        or (${f.place} = 'standard' and not exists (select 1 from artist_placements l where l.artist_id = p.id and l.status <> 'cancelled' and l.ends_at > now())))
    order by ${sort === "recent" ? sql`p.updated_at desc` : sql`lower(p.name)`}, p.id limit ${PER + 1} offset ${(page - 1) * PER}`) as Artist[];
  const shown = rows.slice(0, PER);
  const filtered = q || f.pub || f.genre || f.base || f.roots || f.own || f.place;
  return (
    <>
      <form className="filters" method="get">
        <input type="search" name="q" defaultValue={q} placeholder="Artist, representative, place or ID" aria-label="Search artists" />
        <select name="genre" defaultValue={f.genre} aria-label="Genre"><option value="">Any genre</option>{genres.map((g) => <option key={g.g} value={g.g}>{g.g} ({g.n})</option>)}</select>
        <select name="roots" defaultValue={f.roots} aria-label="Roots"><option value="">Any roots</option>{roots.map((r) => <option key={r.r} value={r.r}>{r.r} ({r.n})</option>)}</select>
        <input name="base" defaultValue={f.base} placeholder="Based in (country or place)" aria-label="Based in" />
        <select name="own" defaultValue={f.own} aria-label="Ownership"><option value="">Any ownership</option><option value="verified">Verified representative</option><option value="none">No representative</option></select>
        <select name="pub" defaultValue={f.pub} aria-label="Publication"><option value="">Any publication</option>{PUBLICATION.map((p) => <option key={p} value={p}>{PUB_LABEL[p]![0]}</option>)}</select>
        <select name="place" defaultValue={f.place} aria-label="Placement"><option value="">Any placement</option><option value="live">Spotlight live now</option><option value="scheduled">Placement scheduled</option><option value="standard">Standard</option></select>
        <select name="sort" defaultValue={sort} aria-label="Sort">{Object.entries(SORTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <button className="btn-a ghost">Apply</button>
        {filtered && <a className="btn-a ghost" href={BASE}>Clear</a>}
      </form>
      {shown.length === 0 ? <div className="empty"><b>{filtered ? "No artists match these filters." : "No artist profiles yet."}</b>{filtered ? <a href={BASE}>Clear filters</a> : "Profiles are created from the music page's artist list when the database update runs."}</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th><span className="sr-only">Portrait</span></th><th>Artist</th><th>Genres</th><th>Based in</th><th>Ownership</th><th>Placement</th><th>Publication</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{shown.map((a) => (
            <tr key={a.id} className={sp.open === String(a.id) ? "sel" : undefined}>
              <td style={{ width: 52 }}>{a.portrait_url ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={a.portrait_url} alt="" width={40} height={40} loading="lazy" style={{ borderRadius: "50%", objectFit: "cover" }} /> : <span className="thumb" style={{ width: 40, height: 40, borderRadius: "50%" }}><Icon name="mic" size={16} /></span>}</td>
              <td><a className="ttl" href={link(BASE, sp, { open: String(a.id) })}>{a.name}</a><span className="sub">#{a.id}{a.roots.length ? ` · roots: ${a.roots.join(", ")}` : ""}</span></td>
              <td>{a.genres.join(", ") || <span className="muted">—</span>}</td>
              <td>{basedIn(a) || <span className="muted">—</span>}</td>
              <td>{a.rep_user_id ? <>{a.rep_name ?? "Member"}<span className="sub">{REL_LABEL[a.rep_relationship] ?? "Representative"}{a.rep_verified_at ? " · verified" : ""}</span></> : <span className="muted">Unclaimed</span>}</td>
              <td><Pill v={placement(a)} /></td>
              <td><Pill v={PUB_LABEL[a.publication]} /></td>
              <td className="nowrap"><a href={link(BASE, sp, { open: String(a.id) })}>Open</a></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <div className="pager"><span>Page {page}</span>{page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}{rows.length > PER && <a className="btn-a wine sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}</div>
    </>
  );
}

async function load(id: string) {
  if (!/^\d{1,12}$/.test(id)) return null;
  const [a] = (await sql`select ${ARTIST_COLS} from ${ARTIST_FROM} where p.id = ${id}`) as Artist[];
  return a ?? null;
}

export async function ArtistPanel({ id, sp, staff, expanded }: { id: string; sp: SP; staff: Staff; expanded: boolean }) {
  const close = link(BASE, sp, { open: undefined, atab: undefined, expand: undefined });
  const a = await load(id);
  if (!a) return <aside className="panel drawer"><div className="empty"><b>Artist not found.</b><a href={close}>Close</a></div></aside>;
  const atab = ["releases", "inquiries", "activity"].includes(sp.atab ?? "") ? sp.atab! : "overview";
  const here = link(BASE, sp);
  const H = () => <><input type="hidden" name="artist" value={a.id} /><input type="hidden" name="return" value={here} /></>;
  const [releases, inquiries, claims, placements] = await Promise.all([
    sql`select r.id, r.title, r.kind, r.release_date, r.review, r.publication, x.role from artist_releases r join artist_release_artists x on x.release_id = r.id where x.artist_id = ${a.id} order by r.release_date desc nulls last limit 30` as unknown as Promise<{ id: number; title: string; kind: string; release_date: string | null; review: string; publication: string; role: string }[]>,
    can(staff, "inquiries.view") ? sql`select id, event_type, requested_at, stage, created_at from artist_inquiries where artist_id = ${a.id} order by created_at desc limit 20` as unknown as Promise<{ id: number; event_type: string; requested_at: string | null; stage: string; created_at: string }[]> : Promise.resolve(null),
    sql`select c.id, c.relationship, c.status, c.created_at, u.name from artist_claims c join "user" u on u.id = c.claimant_id where c.artist_id = ${a.id} order by c.created_at desc limit 10` as unknown as Promise<{ id: number; relationship: string; status: string; created_at: string; name: string }[]>,
    sql`select slot, basis, starts_at, ends_at, status, delivery from artist_placements where artist_id = ${a.id} and status <> 'cancelled' order by starts_at desc limit 10` as unknown as Promise<{ slot: string; basis: string; starts_at: string; ends_at: string; status: string; delivery: string }[]>,
  ]);
  return (
    <aside className={`panel ${expanded ? "" : "drawer"}`} aria-label="Artist details">
      <div className="drawer-h">
        {a.portrait_url ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={a.portrait_url} alt="" width={56} height={56} style={{ borderRadius: "50%", objectFit: "cover" }} /> : <span className="thumb" style={{ width: 56, height: 56, borderRadius: "50%" }}><Icon name="mic" /></span>}
        <div style={{ minWidth: 0 }}>
          <div className="muted small">Artist #{a.id}{a.genres.length ? ` · ${a.genres.join(", ")}` : ""}</div>
          <h2>{a.name}</h2>
          <div className="muted small">{basedIn(a) ? `Based in ${basedIn(a)}` : "Base not set"}{a.roots.length ? ` · roots: ${a.roots.join(", ")}` : ""}</div>
          <div className="states"><Pill v={PUB_LABEL[a.publication]} /><Pill v={verify(a)} /><Pill v={placement(a)} /></div>
        </div>
        <div className="x">
          <a href={link(BASE, sp, { expand: expanded ? undefined : "1" })} aria-label={expanded ? "Back to list" : "Expand"} title={expanded ? "Back to list" : "Expand"}><Icon name="external" size={16} /></a>
          <a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a>
        </div>
      </div>
      {a.merged_into && <div className="banner small">Merged into <a href={link(BASE, {}, { open: String(a.merged_into) })}>#{a.merged_into}</a>. This duplicate is kept for history.</div>}
      <div className="row-actions" style={{ marginTop: 0, flexWrap: "wrap" }}>
        {can(staff, "artists.edit") && !a.merged_into && <a className="btn-a sm" href={link(BASE, sp, { edit: String(a.id), open: undefined })}><Icon name="pencil" size={14} /> Edit</a>}
        {a.publication === "published" && a.music_name ? <a className="btn-a ghost sm" href="/music/" target="_blank" rel="noopener"><Icon name="eye" size={14} /> View music page</a> : <span className="btn-a ghost sm" aria-disabled="true" title="Appears on the music page once published">Not on the music page yet</span>}
        {can(staff, "artists.claims") && <a className="btn-a ghost sm" href={link(BASE, {}, { tab: "claims", artist: String(a.id) })}><Icon name="shield" size={14} /> Claims ({claims.length})</a>}
        {can(staff, "releases.manage") && <a className="btn-a ghost sm" href={link(BASE, {}, { tab: "releases", new: "release", primary: String(a.id) })}><Icon name="plus" size={14} /> Add release</a>}
        {can(staff, "placements.manage") && <a className="btn-a ghost sm" href={link(BASE, {}, { tab: "spotlights", artist: String(a.id) })}><Icon name="star" size={14} /> Placements</a>}
      </div>
      <nav className="tabs" aria-label="Artist sections">
        {[["overview", "Overview"], ["releases", `Releases (${releases.length})`], ["inquiries", "Bookings & Inquiries"], ["activity", "Activity"]].map(([k, t]) => <a key={k} href={link(BASE, sp, { atab: k === "overview" ? undefined : k })} aria-current={atab === k ? "page" : undefined}>{t}</a>)}
      </nav>
      {atab === "overview" && (
        <>
          <dl className="kv">
            <dt>Biography</dt><dd>{a.bio || <span className="muted">Not written yet</span>}</dd>
            <dt>Official website</dt><dd>{a.website ? <a href={a.website} target="_blank" rel="noopener nofollow">{a.website.replace(/^https?:\/\//, "")}</a> : "—"}</dd>
            <dt>Streaming &amp; social</dt><dd>{Object.keys(a.links).length ? LINK_KEYS.filter(([k]) => a.links[k]).map(([k, l], i) => <span key={k}>{i ? " · " : ""}<a href={a.links[k]} target="_blank" rel="noopener nofollow">{l}</a></span>) : "None"}</dd>
            <dt>Public booking route</dt><dd>{{ none: "Not taking bookings publicly", inquiry: "Inquiry form (reviewed here)", website: "Booking page", public_email: "Public booking email" }[a.booking_route]}{a.booking_public ? ` · ${a.booking_public}` : ""}</dd>
            <dt>Representative</dt><dd>{a.rep_user_id ? <>{a.rep_name ?? "Member"} · {REL_LABEL[a.rep_relationship] ?? ""}{a.rep_verified_at ? ` · verified ${day(a.rep_verified_at)}` : ""}</> : "None"}<span className="sub">Private contact details stay on the member account and claim, never on the public profile.</span></dd>
            <dt>Organization</dt><dd>{a.organization_wp_id ? <a href={`/manage/directory/?open=${a.organization_wp_id}`}>Listing #{a.organization_wp_id}</a> : "Not linked"}</dd>
            <dt>Portrait rights</dt><dd>{RIGHTS[a.portrait_rights]}</dd>
            <dt>Source</dt><dd>{a.source === "music_feed" ? "Music page artist list (WordPress)" : a.source}{a.music_name ? "" : " · not on the music page"}</dd>
            <dt>Placements</dt><dd>{placements.length ? placements.map((p, i) => <span key={i} className="sub">{SLOT_LABEL[p.slot]} · {p.basis} · {day(p.starts_at)}–{day(p.ends_at)} · {p.status}{p.delivery === "delivered" ? " · delivered" : ""}</span>) : "None"}</dd>
            <dt>Last updated</dt><dd>{when(a.updated_at)}</dd>
          </dl>
          <p className="small muted">Follower counts and streaming statistics aren&apos;t shown: no verified source supplies them.</p>
          {can(staff, "artists.publish") && !a.merged_into && (
            <>
              <h3>Publication</h3>
              <div className="row-actions" style={{ flexWrap: "wrap" }}>
                {a.publication !== "published" && a.publication !== "archived" && <form action={setArtistPublication}><H /><input type="hidden" name="op" value="publish" /><button className="btn-a sm" data-confirm="Publish this profile on the music page?">Publish</button></form>}
              </div>
              <details className="more"><summary>Request changes</summary><form action={setArtistPublication}><H /><input type="hidden" name="op" value="changes" /><input name="reason" required minLength={3} placeholder="What needs changing" aria-label="Reason" /> <button className="btn-a ghost sm">Request changes</button></form></details>
              <details className="more"><summary>{a.publication === "archived" ? "Restore" : "Archive"}</summary><form action={setArtistPublication}><H /><input type="hidden" name="op" value={a.publication === "archived" ? "restore" : "archive"} /><input name="reason" required minLength={3} placeholder="Reason" aria-label="Reason" /> <button className="btn-a ghost sm">{a.publication === "archived" ? "Restore to review" : "Archive"}</button></form></details>
              <details className="more"><summary>Merge a duplicate into this profile</summary>
                <form action={mergeArtists}><input type="hidden" name="into" value={a.id} /><input type="hidden" name="return" value={here} />
                  <p className="small muted">Moves releases, placements, claims and inquiries from the duplicate here and archives it with a pointer. Similar names alone aren&apos;t enough: check official links or confirm with the artist&apos;s team. Refused if the two have different verified representatives.</p>
                  <div className="field"><label htmlFor="mf">Duplicate profile ID</label><input id="mf" name="from" inputMode="numeric" required /></div>
                  <div className="field"><label htmlFor="mr">How did you confirm they&apos;re the same artist?</label><input id="mr" name="reason" required minLength={5} maxLength={500} /></div>
                  <label className="check"><input type="checkbox" name="confirm" /> These are the same artist</label>
                  <button className="btn-a wine sm">Merge</button></form></details>
            </>
          )}
        </>
      )}
      {atab === "releases" && (releases.length === 0 ? <p className="muted small">No releases linked.</p> : <ul className="list">{releases.map((r) => <li key={r.id}><span className="grow"><a href={link(BASE, {}, { tab: "releases", open: String(r.id) })}><b>{r.title}</b></a><span>{KIND_LABEL[r.kind]} · {r.role}{r.release_date ? ` · ${String(r.release_date).slice(0, 10)}` : ""}</span></span><Pill v={REVIEW_LABEL[r.review]} /><Pill v={RPUB_LABEL[r.publication]} /></li>)}</ul>)}
      {atab === "inquiries" && (inquiries === null ? <p className="muted small">Booking inquiries are visible to staff with inquiry access.</p> : inquiries.length === 0 ? <p className="muted small">No booking inquiries. Inquiries are requests; confirmed bookings live in Gigs &amp; Bookings.</p> : <ul className="list">{inquiries.map((i) => <li key={i.id}><span className="grow"><a href={link(BASE, {}, { tab: "inquiries", open: String(i.id) })}><b>Inquiry #{i.id}</b></a><span>{i.event_type || "Event"}{i.requested_at ? ` · ${day(i.requested_at)}` : ""} · received {day(i.created_at)}</span></span><Pill v={STAGE_LABEL[i.stage]} /></li>)}</ul>)}
      {atab === "activity" && (
        <>
          <form action={artistNote}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="return" value={here} />
            <div className="field"><label htmlFor="an">Internal note <span className="muted">(staff only)</span></label><textarea id="an" name="body" required minLength={2} maxLength={4000} style={{ minHeight: 60 }} /></div>
            <button className="btn-a ghost sm">Add note</button></form>
          <h3>Verification history</h3>
          {claims.length === 0 ? <p className="muted small">No claims.</p> : <ul className="list">{claims.map((c) => <li key={c.id}><span className="grow"><b>{c.name}</b><span>{REL_LABEL[c.relationship]} · {day(c.created_at)}</span></span><Pill v={CLAIM_LABEL[c.status]} /></li>)}</ul>}
          <h3>History</h3>
          <RecordTimeline type="artist" id={String(a.id)} />
        </>
      )}
    </aside>
  );
}

export async function ArtistForm({ sp, staff, expanded }: { sp: SP; staff: Staff; expanded: boolean }) {
  const editing = sp.edit && /^\d{1,12}$/.test(sp.edit) ? sp.edit : null;
  const a = editing ? await load(editing) : null;
  const close = link(BASE, sp, { new: undefined, edit: undefined, expand: undefined, open: editing ?? undefined });
  if (editing && !a) return <aside className="panel drawer"><div className="empty"><b>Artist not found.</b><a href={close}>Close</a></div></aside>;
  return (
    <aside className={`panel ${expanded ? "" : "drawer"}`} aria-label={editing ? "Edit artist" : "Add artist"}>
      <div className="drawer-h">
        <div style={{ minWidth: 0 }}><div className="muted small">{editing ? `Artist #${editing}` : "New profile"}</div><h2>{editing ? "Edit artist" : "Add artist"}</h2></div>
        <div className="x"><a href={link(BASE, sp, { expand: expanded ? undefined : "1" })} aria-label="Expand"><Icon name="external" size={16} /></a><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div>
      </div>
      <form action={saveArtist} data-warn>
        <input type="hidden" name="return" value={link(BASE, sp)} />
        {a && <><input type="hidden" name="artist" value={a.id} /><input type="hidden" name="version" value={a.version} /></>}
        <div className="field"><label htmlFor="an2">Artist or stage name</label><input id="an2" name="name" required minLength={2} maxLength={120} defaultValue={a?.name} /></div>
        <div className="field"><label htmlFor="ab">Biography</label><textarea id="ab" name="bio" maxLength={6000} defaultValue={a?.bio} style={{ minHeight: 100 }} /></div>
        <div className="grid g2" style={{ gap: 10 }}>
          <div className="field"><label htmlFor="ag">Genres <span className="muted">(comma-separated)</span></label><input id="ag" name="genres" maxLength={300} defaultValue={a?.genres.join(", ")} /></div>
          <div className="field"><label htmlFor="ar">Roots / origin <span className="muted">(as supplied)</span></label><input id="ar" name="roots" maxLength={200} defaultValue={a?.roots.join(", ")} /></div>
          <div className="field"><label htmlFor="ac">Based in: country</label><input id="ac" name="base_country" maxLength={80} defaultValue={a?.base_country} placeholder={a?.base_label ? `Music page says “${a.base_label}”` : ""} /></div>
          <div className="field"><label htmlFor="aci">Based in: city</label><input id="aci" name="base_city" maxLength={80} defaultValue={a?.base_city} /></div>
          <div className="field"><label htmlFor="ap">Portrait link</label><input id="ap" name="portrait_url" maxLength={500} defaultValue={a?.portrait_url} placeholder="https://" /></div>
          <div className="field"><label htmlFor="apr">Portrait rights</label><select id="apr" name="portrait_rights" defaultValue={a?.portrait_rights ?? "unknown"}>{Object.entries(RIGHTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div className="field"><label htmlFor="aw">Official website</label><input id="aw" name="website" maxLength={300} defaultValue={a?.website} placeholder="https://" /></div>
          <div className="field"><label htmlFor="ao">Directory listing ID <span className="muted">(organization)</span></label><input id="ao" name="organization" inputMode="numeric" defaultValue={a?.organization_wp_id ?? ""} /></div>
        </div>
        <fieldset className="field"><legend>Streaming and social links</legend>
          <div className="grid g2" style={{ gap: 10 }}>{LINK_KEYS.map(([k, l]) => <div className="field" key={k} style={{ margin: 0 }}><label htmlFor={`l_${k}`}>{l}</label><input id={`l_${k}`} name={`link_${k}`} maxLength={300} defaultValue={a?.links[k] ?? ""} placeholder="https://" /></div>)}</div>
          <span className="hint">Each link must be on that service&apos;s own site. Spotify, Apple Music and YouTube links also update the music page player.</span>
        </fieldset>
        <fieldset className="field"><legend>Public booking route</legend>
          <div className="grid g2" style={{ gap: 10 }}>
            <div className="field" style={{ margin: 0 }}><label htmlFor="abr">Route</label><select id="abr" name="booking_route" defaultValue={a?.booking_route ?? "none"}><option value="none">Not taking bookings publicly</option><option value="inquiry">Inquiry form (reviewed here)</option><option value="website">Booking page</option><option value="public_email">Public booking email</option></select></div>
            <div className="field" style={{ margin: 0 }}><label htmlFor="abp">Public booking page or email</label><input id="abp" name="booking_public" maxLength={300} defaultValue={a?.booking_public} /></div>
          </div>
          <span className="hint">Shown publicly. Don&apos;t put a representative&apos;s private phone or email here.</span>
        </fieldset>
        <div className="row-actions"><button className="btn-a">{editing ? "Save changes" : "Create draft"}</button><a className="btn-a ghost" href={close}>Cancel</a></div>
        <p className="small muted">{editing ? (a?.music_name ? "Saving updates the music page record too." : "This profile isn't on the music page until it's published.") : "New profiles start as drafts."} {staff.name} is recorded as the editor.</p>
      </form>
    </aside>
  );
}
