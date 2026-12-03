import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { day, when, maskEmail } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Checklist } from "@/components/admin/Messages";
import { checksFor, missingRequired } from "@/lib/admin/checks";
import { BASE, SPOT_CATS, STAGE, CONSENT, FUNDING, OPEN_STAGE } from "@/lib/admin/tokens";
import { toggleCheck } from "../inbox/actions";
import { decideNomination, updateNomination, recordConsent } from "./actions";
import { type SP, PER, Pill, Pager, Notes, Close } from "./ui";

type Row = { id: number; nominee_name: string; nominee_city: string; nominee_email: string; nominee_social: string; nominee_user_id: string | null; nominator_id: string | null; nominator: string | null; nominator_name: string; category: string; narrative: string; links: string; images: string; preferences: string;
  funding: string; funding_state: string; debit_entry_id: number | null; payment_ref: string; consent: string; stage: string; editor: string | null; target_date: string | null; content_post_id: number | null; flagged: boolean; flag_reason: string; decision_reason: string; version: number; created_at: string };
const COLS = sql`n.*, n.target_date::text target_date, u.name nominator, e.name editor`;
const FROM = sql`spotlight_nominations n left join "user" u on u.id = n.nominator_id left join "user" e on e.id = n.editor_id`;
const fundLabel = (r: Row) => (r.funding === "tokens" ? "Tokens" : r.funding === "card" ? "Card ($25)" : "Fee waived");

export async function Nominations({ sp, staff }: { sp: SP; staff: Staff }) {
  const page = pageNum(sp.page);
  const q = (sp.q ?? "").trim().slice(0, 80); const like = `%${q}%`;
  const st = sp.st === "action" || sp.st === "all" || STAGE[sp.st ?? ""] ? sp.st! : "";
  const consent = CONSENT[sp.consent ?? ""] ? sp.consent! : "";
  const fund = ["tokens", "card", "waived"].includes(sp.fund ?? "") ? sp.fund! : "";
  const cat = SPOT_CATS[sp.cat ?? ""] ? sp.cat! : "";
  const mine = sp.editor === "me";
  const rows = (await sql`select ${COLS} from ${FROM}
    where (${q} = '' or n.id::text = ${q.replace(/^NOM-/i, "")} or n.nominee_name ilike ${like} or coalesce(u.name, n.nominator_name) ilike ${like} or n.narrative ilike ${like})
      and (${st} = '' or ${st} = 'all' or (${st} = 'action' and (n.stage in ('submitted','under_review','changes_requested') or (n.stage in ('accepted','in_production','scheduled') and n.consent <> 'granted'))) or n.stage = ${st})
      and (${st} <> '' or n.stage = any(${OPEN_STAGE}))
      and (${consent} = '' or n.consent = ${consent}) and (${fund} = '' or n.funding = ${fund}) and (${cat} = '' or n.category = ${cat}) and (not ${mine} or n.editor_id = ${staff.id})
    order by n.flagged desc, n.target_date nulls last, n.created_at limit ${PER + 1} offset ${(page - 1) * PER}`) as Row[];
  const shown = rows.slice(0, PER);
  const any = q || st || consent || fund || cat || mine;
  return (
    <>
      <form className="filters" method="get"><input type="hidden" name="tab" value="nominations" />
        <input type="search" name="q" defaultValue={q} placeholder="ID, nominee, nominator or text" aria-label="Search nominations" />
        <select name="st" defaultValue={st} aria-label="Editorial stage"><option value="">Open stages</option><option value="action">Needs action</option><option value="all">All stages</option>{Object.entries(STAGE).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        <select name="consent" defaultValue={consent} aria-label="Consent"><option value="">Any consent</option>{Object.entries(CONSENT).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        <select name="fund" defaultValue={fund} aria-label="Funding"><option value="">Any funding</option><option value="tokens">Tokens</option><option value="card">Card</option><option value="waived">Waived</option></select>
        <select name="cat" defaultValue={cat} aria-label="Category"><option value="">Any category</option>{Object.entries(SPOT_CATS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <label className="check"><input type="checkbox" name="editor" value="me" defaultChecked={mine} /> Assigned to me</label>
        <button className="btn-a ghost">Apply</button>
        {any && <a className="btn-a ghost" href={link(BASE, {}, { tab: "nominations" })}>Clear</a>}
      </form>
      {shown.length === 0 ? <div className="empty"><b>{any ? "No nominations match." : "No open Spotlight nominations."}</b>{any ? "" : "Nominations still arrive on WordPress (form 86 or 150 tokens). None were in the export."}</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Nominee</th><th>Funding</th><th>Consent</th><th>Stage</th></tr></thead>
          <tbody>{shown.map((r) => (
            <tr key={r.id} className={sp.open === String(r.id) ? "sel" : undefined}>
              <td><a className="ttl" href={link(BASE, sp, { open: String(r.id) })}>{r.nominee_name}</a><span className="sub">NOM-{r.id} · {SPOT_CATS[r.category] ?? r.category} · by {r.nominator ?? (r.nominator_name || "unknown")} · {day(r.created_at)}</span></td>
              <td>{fundLabel(r)}<span className="sub">{FUNDING[r.funding_state]?.[0]}</span></td>
              <td><Pill v={CONSENT[r.consent]} /></td>
              <td>{r.flagged ? <span className="pill bad">Flagged</span> : <Pill v={STAGE[r.stage]} />}<span className="sub">{r.editor ?? "No editor"}{r.target_date ? ` · ${r.target_date}` : ""}</span></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <Pager sp={sp} page={page} shown={shown.length} more={rows.length > PER} />
    </>
  );
}

export async function NominationPanel({ id, sp, staff }: { id: string; sp: SP; staff: Staff }) {
  const close = link(BASE, sp, { open: undefined });
  const [n] = (await sql`select ${COLS} from ${FROM} where n.id = ${id}`) as Row[];
  if (!n) return <aside className="panel drawer"><div className="empty"><b>That nomination doesn&apos;t exist or was removed.</b><a href={close}>Close</a></div></aside>;
  const here = link(BASE, sp);
  const events = (await sql`select c.state, c.method, c.evidence, c.created_at, u.name from spotlight_consent_events c left join "user" u on u.id = c.recorded_by where c.nomination_id = ${n.id} order by c.created_at desc`) as { state: string; method: string; evidence: string; created_at: string; name: string | null }[];
  const checks = await checksFor("nomination", String(n.id));
  const missing = missingRequired(checks);
  const manage = can(staff, "nominations.manage");
  const H = ({ op }: { op?: string }) => <><input type="hidden" name="id" value={n.id} /><input type="hidden" name="version" value={n.version} /><input type="hidden" name="return" value={here} />{op && <input type="hidden" name="op" value={op} />}</>;
  const inReview = ["submitted", "under_review", "changes_requested"].includes(n.stage);
  return (
    <aside className="panel drawer" aria-label="Nomination details">
      <div className="drawer-h">
        <div style={{ minWidth: 0 }}>
          <div className="muted small">NOM-{n.id} · Spotlight nomination · {when(n.created_at)}</div>
          <h2>{n.nominee_name}</h2>
          <div className="muted small">{SPOT_CATS[n.category] ?? n.category}{n.nominee_city ? ` · ${n.nominee_city}` : ""}</div>
          <div className="states"><Pill v={STAGE[n.stage]} /><Pill v={CONSENT[n.consent]} /><span className={`pill ${n.funding_state === "paid" ? "ok" : n.funding_state === "refund_due" ? "bad" : "warn"}`}>{fundLabel(n)}: {FUNDING[n.funding_state]?.[0]}</span>{n.flagged && <span className="pill bad">Flagged</span>}</div>
        </div>
        <Close href={close} />
      </div>
      {n.flagged && <div className="banner bad small">{n.flag_reason}</div>}
      <h3>Narrative</h3>
      <blockquote className="quote" style={{ whiteSpace: "pre-wrap" }}>{n.narrative}</blockquote>
      <dl className="kv">
        <dt>Nominated by</dt><dd>{n.nominator_id ? <a href={`/manage/members/?open=${encodeURIComponent(n.nominator_id)}`}>{n.nominator}</a> : n.nominator_name || "Unknown"}</dd>
        <dt>Nominee contact</dt><dd>{can(staff, "members.pii") ? <>{n.nominee_email || "No email"}{n.nominee_social ? ` · ${n.nominee_social}` : ""}</> : <>{n.nominee_email ? maskEmail(n.nominee_email) : "No email"} <span className="sub">Full contact details need the View Personal Details permission.</span></>}</dd>
        <dt>Links and images</dt><dd style={{ whiteSpace: "pre-wrap" }}>{[n.links, n.images].filter(Boolean).join("\n") || "None"}</dd>
        <dt>Publication preferences</dt><dd>{n.preferences || "None given"}</dd>
        <dt>Funding</dt><dd>{fundLabel(n)} · {FUNDING[n.funding_state]?.[0]}{n.debit_entry_id ? <> · <a href={link(BASE, {}, { tab: "ledger", open: String(n.debit_entry_id) })}>ledger #{n.debit_entry_id}</a></> : null}{n.payment_ref ? ` · ${n.payment_ref}` : ""}</dd>
        <dt>Editor</dt><dd>{n.editor ?? "Unassigned"}{n.target_date ? ` · target ${n.target_date}` : ""}</dd>
        <dt>Content record</dt><dd>{n.content_post_id ? <a href={`/manage/content/?open=post:${n.content_post_id}`}>Post #{n.content_post_id}</a> : "Not linked yet"}</dd>
        {n.decision_reason && <><dt>Decision note</dt><dd>{n.decision_reason}</dd></>}
      </dl>
      <h3>Review checklist</h3>
      <Checklist checks={checks} action={toggleCheck} hidden={<><input type="hidden" name="type" value="nomination" /><input type="hidden" name="id" value={n.id} /><input type="hidden" name="return" value={here} /></>} disabled={!manage || !inReview} />
      {manage && (inReview ? (
        <form action={decideNomination}><H />
          <div className="field"><label htmlFor="nd">Decision note <span className="muted">(required to decline or request changes)</span></label><textarea id="nd" name="reason" maxLength={2000} style={{ minHeight: 50 }} /></div>
          <div className="row-actions" style={{ flexWrap: "wrap" }}>
            <button className="btn-a sm" name="decision" value="approve" disabled={missing.length > 0} title={missing.length ? `Complete first: ${missing.map((c) => c.label).join("; ")}` : undefined}>Accept nomination</button>
            <button className="btn-a wine sm" name="decision" value="changes">Request changes</button>
            <button className="btn-a ghost sm" name="decision" value="reject" data-confirm="Decline this nomination?">Decline</button>
          </div>
          {missing.length > 0 && <p className="small t-warn">Accepting unlocks when: {missing.map((c) => c.label).join("; ")}.</p>}
        </form>
      ) : ["declined", "cancelled"].includes(n.stage) ? (
        <form action={decideNomination}><H /><input name="reason" required minLength={5} placeholder="Reason for reopening" aria-label="Reason" /> <button className="btn-a ghost sm" name="decision" value="reopen">Reopen</button></form>
      ) : (
        <>
          <h3>Production</h3>
          <div className="row-actions" style={{ flexWrap: "wrap" }}>
            {n.stage === "accepted" && <form action={updateNomination}><H op="production" /><button className="btn-a sm">Start production</button></form>}
            {["accepted", "in_production"].includes(n.stage) && <form action={updateNomination}><H op="schedule" /><button className="btn-a sm" disabled={n.consent !== "granted" || !n.target_date} title={n.consent !== "granted" ? "Record consent first" : !n.target_date ? "Set a target date first" : undefined}>Schedule</button></form>}
            {["scheduled", "in_production"].includes(n.stage) && <form action={updateNomination}><H op="publish" /><button className="btn-a sm" disabled={n.consent !== "granted" || !n.content_post_id} title={n.consent !== "granted" ? "Publication is blocked until consent is recorded" : !n.content_post_id ? "Link the content record first" : undefined}>Mark published</button></form>}
            {["scheduled", "in_production"].includes(n.stage) && <form action={updateNomination}><H op="back" /><button className="btn-a ghost sm">Back to accepted</button></form>}
          </div>
          {n.consent !== "granted" && n.stage !== "published" && <p className="small t-warn">Scheduling and publishing are blocked until the nominee&apos;s consent is recorded.</p>}
          <details className="more"><summary>Editor and target date</summary><form action={updateNomination}><H op="plan" />
            <div className="grid g2" style={{ gap: 10 }}><div className="field"><label htmlFor="ne">Editor</label><input id="ne" name="editor" placeholder="Email or username" /></div><div className="field"><label htmlFor="nt">Target publication date</label><input id="nt" type="date" name="target_date" defaultValue={n.target_date ?? ""} /></div></div>
            <button className="btn-a ghost sm">Save plan</button></form></details>
          <details className="more"><summary>Link the Content &amp; Media post</summary><form action={updateNomination}><H op="link_content" /><input name="post" inputMode="numeric" defaultValue={n.content_post_id ?? ""} placeholder="Post ID" aria-label="Post ID" /> <button className="btn-a ghost sm">Link</button>
            <p className="small muted">Create the article once in Content &amp; Media, then link it here. A post can be linked to only one nomination.</p></form></details>
          {n.stage !== "published" && <details className="more"><summary>Cancel</summary><form action={updateNomination}><H op="cancel" /><input name="reason" required minLength={5} placeholder="Reason" aria-label="Reason" /> <button className="btn-a ghost sm">Cancel nomination</button></form></details>}
        </>
      ))}
      <h3>Consent</h3>
      {events.length ? <ul className="timeline">{events.map((e, i) => <li key={i}><b>{CONSENT[e.state]?.[0] ?? e.state}</b> · {when(e.created_at)}{e.name ? ` · ${e.name}` : ""}<span className="sub">{[e.method, e.evidence].filter(Boolean).join(" · ")}</span></li>)}</ul> : <p className="small muted">No consent activity yet.</p>}
      {can(staff, "consent.record") && (
        <details className="more" open={["accepted", "in_production"].includes(n.stage) && n.consent !== "granted"}><summary>Record consent</summary>
          <form action={recordConsent}><H />
            <div className="grid g2" style={{ gap: 10 }}>
              <div className="field"><label htmlFor="cs">What happened</label><select id="cs" name="state" defaultValue={n.consent === "not_requested" ? "requested" : "granted"}><option value="requested">Consent requested</option><option value="granted">Consent granted</option><option value="declined">Consent declined</option>{n.consent === "granted" && <option value="withdrawn">Consent withdrawn</option>}</select></div>
              <div className="field"><label htmlFor="cm">How</label><input id="cm" name="method" maxLength={80} placeholder="Email reply, phone, form" /></div>
            </div>
            <div className="field"><label htmlFor="cev">Evidence</label><input id="cev" name="evidence" maxLength={1000} placeholder="Where the reply is kept (required unless requesting)" /></div>
            <button className="btn-a ghost sm">Record</button>
            <p className="small muted">This doesn&apos;t email the nominee. Ask them through Support, then record what they said.</p></form></details>
      )}
      {(can(staff, "nominations.manage") && n.funding === "card" && n.funding_state === "unpaid") && <details className="more"><summary>Record card payment</summary><form action={updateNomination}><H op="funded" /><input name="payment_ref" required placeholder="Stripe pi_… / ch_… / cs_…" aria-label="Payment reference" /> <button className="btn-a ghost sm">Record</button></form></details>}
      {can(staff, "finance.refund") && n.funding_state === "unpaid" && <details className="more"><summary>Waive the fee</summary><form action={updateNomination}><H op="waive" /><input name="reason" required minLength={5} placeholder="Reason" aria-label="Reason" /> <button className="btn-a ghost sm">Waive</button></form></details>}
      {n.funding_state === "refund_due" && (n.funding === "tokens"
        ? (can(staff, "tokens.adjust") ? <form action={updateNomination}><H op="refund" /><input type="hidden" name="reason" value="Spotlight nomination declined or cancelled" /><button className="btn-a wine sm">Refund tokens to the nominator</button></form> : <p className="small t-warn">Refund due: someone with Issue Adjustments can refund the tokens.</p>)
        : <p className="small t-warn">Refund due: Finance refunds card payments in Stripe. Nothing moves from here.</p>)}
      <h3>Activity</h3>
      <Notes type="nomination" id={n.id} here={here} />
    </aside>
  );
}
