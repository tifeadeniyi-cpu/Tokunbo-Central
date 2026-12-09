import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap, can } from "@/lib/admin/permissions";
import { ago, when, plain, maskEmail } from "@/lib/admin/format";
import { Flash } from "@/lib/admin/work";
import { link } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { prepareDraft, saveDraft, recordNotice, markReady, takedown } from "./actions";

export const metadata: Metadata = { title: "Stories & Submissions" };
type SP = { tab?: string; open?: string; ok?: string; err?: string };

export default async function Stories({ searchParams }: { searchParams: Promise<SP> }) {
  const staff = await requireCap("content.edit", "/manage/stories/");
  const sp = await searchParams;
  const tab = ["stories", "advice", "creator", "consent", "ready"].includes(sp.tab ?? "") ? sp.tab! : "stories";
  const rows = (await sql`select s.id, s.kind, s.title, s.body, s.category, s.name, s.publish_consent, s.status, s.received_at, d.status draft_status, (to_jsonb(s) ->> 'guaranteed_at') is not null guaranteed
    from content_submissions s left join story_drafts d on d.submission_id = s.id
    where case ${tab} when 'stories' then s.publish_consent and s.kind = 'story' when 'advice' then not s.publish_consent when 'creator' then s.kind not in ('story','advice')
      when 'consent' then s.publish_consent when 'ready' then d.status in ('notice_sent','ready') else true end
    order by s.received_at desc limit 100`) as { id: number; kind: string; title: string; body: string; category: string; name: string; publish_consent: boolean; status: string; received_at: string; draft_status: string | null; guaranteed: boolean }[];
  const openId = sp.open && /^\d{1,12}$/.test(sp.open) ? sp.open : null;
  const here = link("/manage/stories/", sp);
  return (
    <>
      <div className="adm-head"><div><h1>Stories &amp; Submissions</h1><p>Anonymous stories, private advice and creator submissions. The original stays private; only a redacted copy moves toward publication.</p></div></div>
      <Flash ok={sp.ok} err={sp.err} />
      <div className={openId ? "split" : ""}>
        <section className="panel">
          <nav className="tabs">{[["stories", "Stories"], ["advice", "Private advice"], ["creator", "Creator content"], ["consent", "Rights & consent"], ["ready", "Scheduled"]].map(([k, l]) => (
            <a key={k} href={link("/manage/stories/", {}, { tab: k })} aria-current={tab === k ? "page" : undefined}>{l}</a>))}</nav>
          {rows.length === 0 ? <div className="empty"><b>Nothing here.</b>Submissions from Share Your Story arrive here.</div> : (
            <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Submission</th><th>Consent</th><th>Status</th><th>Received</th></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.id} className={openId === String(r.id) ? "sel" : undefined}>
                  <td><a className="ttl" href={link("/manage/stories/", sp, { open: String(r.id) })}>{r.title}</a>{r.guaranteed && <> <span className="pill ok" title="The member paid tokens for a guaranteed share. Declining refunds them automatically within the hour.">Guaranteed share</span></>}<span className="sub">{r.kind} · {r.category || "uncategorised"} · {plain(r.body, 80)}</span></td>
                  <td>{r.publish_consent ? <span className="pill ok">Publish</span> : <span className="pill bad">Private only</span>}</td>
                  <td><span className="pill warn">{r.draft_status ? `draft: ${r.draft_status.replace("_", " ")}` : r.status.replace("_", " ")}</span></td>
                  <td>{ago(r.received_at)}</td>
                </tr>
              ))}</tbody></table></div>
          )}
        </section>
        {openId && <StoryPanel id={openId} close={link("/manage/stories/", sp, { open: undefined })} here={here} pii={can(staff, "members.pii")} publish={can(staff, "content.publish")} />}
      </div>
    </>
  );
}

async function StoryPanel({ id, close, here, pii, publish }: { id: string; close: string; here: string; pii: boolean; publish: boolean }) {
  const [s] = (await sql`select * from content_submissions where id = ${id}`) as Record<string, string | boolean>[];
  const [d] = (await sql`select * from story_drafts where submission_id = ${id}`) as Record<string, string | number | null>[];
  if (!s) return <aside className="panel drawer"><p>Not found.</p></aside>;
  const H = () => <><input type="hidden" name="id" value={id} /><input type="hidden" name="return" value={here} /></>;
  return (
    <aside className="panel drawer" aria-label="Submission">
      <div className="drawer-h"><div><div className="muted small">{String(s.kind)} · #{id}</div><h2>{String(s.title)}</h2><div className="muted small">Received {when(String(s.received_at))}</div></div>
        <div className="x"><a href={close} aria-label="Close"><Icon name="close" size={18} /></a></div></div>
      {s.guaranteed_at ? <p className="banner info small"><span><b>Guaranteed share.</b> The member paid tokens to have this shared. If you decline it, the tokens are refunded automatically within the hour.</span></p> : null}
      <div className="states">{s.publish_consent ? <span className="pill ok">Consented to publication</span> : <span className="pill bad">Private advice only: never publish</span>}<span className="pill muted">{String(s.status).replace("_", " ")}</span></div>
      <h3>Original submission <span className="muted small">(private)</span></h3>
      <dl className="kv"><dt>Name</dt><dd>{String(s.name || "—")}</dd><dt>Contact</dt><dd>{s.email ? (pii ? String(s.email) : maskEmail(String(s.email))) : "—"} <span className="muted small">never published</span></dd><dt>Category</dt><dd>{String(s.category || "—")}</dd></dl>
      <div className="quote">{plain(String(s.body), 6000)}</div>
      <hr className="sep" />
      {!s.publish_consent ? <p className="muted">Without publication consent this can only get a private response. Use the Approval Inbox to accept it as private advice or decline it.</p> : !d ? (
        <form action={prepareDraft}><H /><button className="btn-a">Prepare redacted draft</button><p className="muted small">Creates a separate publishable copy with emails, phone numbers and links removed. The original isn&apos;t changed.</p></form>
      ) : (
        <>
          <h3>Publishable copy <span className="pill muted">{String(d.status).replace("_", " ")}</span></h3>
          <form action={saveDraft}><H /><input type="hidden" name="version" value={String(d.version)} />
            <div className="field"><label htmlFor="title">Title</label><input id="title" name="title" defaultValue={String(d.title)} /></div>
            <div className="field"><label htmlFor="attribution">Attribution</label><select id="attribution" name="attribution" defaultValue={String(d.attribution)}><option value="anonymous">Anonymous</option><option value="first_name">First name only</option><option value="credited">Full credit</option></select></div>
            <div className="field"><label htmlFor="body">Body</label><textarea id="body" name="body" defaultValue={String(d.body)} style={{ minHeight: 200 }} /></div>
            <button className="btn-a ghost">Save draft</button>
          </form>
          <hr className="sep" />
          {d.notice_sent_at ? <p className="small">Pre-publication notice sent {when(String(d.notice_sent_at))} via {String(d.notice_channel)}.</p> : (
            <form action={recordNotice} className="filters"><H /><input name="channel" placeholder="How the notice was sent" aria-label="Notice channel" /><button className="btn-a ghost sm">Record pre-publication notice</button></form>
          )}
          <div className="row-actions">
            {publish && <form action={markReady}><H /><button className="btn-a" disabled={!d.notice_sent_at}>Mark ready to publish</button></form>}
            <form action={takedown} className="filters" style={{ margin: 0 }}><H /><input name="reason" placeholder="Takedown reason" aria-label="Takedown reason" /><button className="btn-a ghost sm">Process takedown</button></form>
          </div>
          <p className="muted small">Publishing the article itself happens in the editor once posts can be written on the new site; until then copy the ready text into WordPress.</p>
        </>
      )}
      <h3 style={{ marginTop: 14 }}>Activity</h3>
      <RecordTimeline type="story" id={id} />
    </aside>
  );
}
