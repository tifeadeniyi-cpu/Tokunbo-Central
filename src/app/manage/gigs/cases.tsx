import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { day, when, money, dueLabel, initials } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { BASE, BOOKING, CASE, OUTCOME, GIG_PUB, OPEN_BOOKING } from "@/lib/admin/gigs";
import { updateProvider, updateCase, gigNote, exceptionNote } from "./actions";

type SP = Record<string, string | undefined>;
const PER = 25;
const Pill = ({ v }: { v?: [string, string] }) => (v ? <span className={`pill ${v[1]}`}>{v[0]}</span> : null);
const Due = ({ d }: { d: string | null }) => { const x = dueLabel(d); return <span className={`pill ${x.tone}`}>{x.text}</span>; };
const ONB: Record<string, [string, string]> = { not_started: ["Payments not set up", "muted"], pending: ["Payment setup pending", "warn"], complete: ["Payments ready", "ok"], restricted: ["Payments restricted", "bad"] };
const VER: Record<string, [string, string]> = { unverified: ["Profile not verified", "muted"], pending: ["Verification pending", "warn"], verified: ["Profile verified", "ok"] };
const OPEN_CASE = ["open", "info_requested", "escalated"];

type Prov = { id: number; user_id: string; name: string; username: string | null; profile_verification: string; background_checked: boolean; payment_gateway: string; payment_onboarding: string; selling_restricted: boolean; restriction_reason: string; free_gigs_used: number; version: number; created_at: string; gigs: number; published: number; open: number; completed: number; cancelled: number; cases: number };
const PROV = sql`p.*, u.name, u.username,
  (select count(*)::int from gigs g where g.provider_id = p.id) gigs, (select count(*)::int from gigs g where g.provider_id = p.id and g.publication = 'published') published,
  (select count(*)::int from gig_bookings b where b.provider_id = p.id and b.status = any(${OPEN_BOOKING})) open,
  (select count(*)::int from gig_bookings b where b.provider_id = p.id and b.status = 'completed') completed,
  (select count(*)::int from gig_bookings b where b.provider_id = p.id and b.status in ('cancelled','declined')) cancelled,
  (select count(*)::int from gig_cases c join gig_bookings b on b.id = c.booking_id where b.provider_id = p.id and c.status in ('open','info_requested','escalated')) cases`;

export async function Providers({ sp, staff }: { sp: SP; staff: Staff }) {
  const page = pageNum(sp.page);
  const q = (sp.q ?? "").trim().slice(0, 80);
  const like = `%${q}%`;
  const st = ["restricted", "verified", "unverified", "payments_ready", "payments_missing"].includes(sp.pst ?? "") ? sp.pst! : "";
  const rows = (await sql`select ${PROV} from gig_providers p join "user" u on u.id = p.user_id
    where (${q} = '' or u.name ilike ${like} or coalesce(u.username, '') ilike ${like} or p.id::text = ${q})
      and (${st} = '' or (${st} = 'restricted' and p.selling_restricted) or (${st} = 'verified' and p.profile_verification = 'verified') or (${st} = 'unverified' and p.profile_verification <> 'verified')
        or (${st} = 'payments_ready' and p.payment_onboarding = 'complete') or (${st} = 'payments_missing' and p.payment_onboarding <> 'complete'))
    order by p.selling_restricted desc, lower(u.name) limit ${PER + 1} offset ${(page - 1) * PER}`) as Prov[];
  const shown = rows.slice(0, PER);
  return (
    <>
      <form className="filters" method="get">
        <input type="hidden" name="tab" value="providers" />
        <input type="search" name="q" defaultValue={q} placeholder="Provider name, username or ID" aria-label="Search providers" />
        <select name="pst" defaultValue={st} aria-label="Provider state"><option value="">Any state</option><option value="restricted">Selling restricted</option><option value="verified">Profile verified</option><option value="unverified">Not verified</option><option value="payments_ready">Payments ready</option><option value="payments_missing">Payments not ready</option></select>
        <button className="btn-a ghost">Apply</button>
        {(q || st) && <a className="btn-a ghost" href={link(BASE, {}, { tab: "providers" })}>Clear</a>}
      </form>
      {shown.length === 0 ? <div className="empty"><b>{q || st ? "No providers match." : "No providers yet."}</b>A member becomes a provider when their first gig is added.</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Provider</th><th>Gigs</th><th>Bookings</th><th>Readiness</th></tr></thead>
          <tbody>{shown.map((p) => (
            <tr key={p.id} className={sp.open === String(p.id) ? "sel" : undefined}>
              <td><a className="ttl" href={link(BASE, sp, { open: String(p.id) })}>{p.name}</a><span className="sub">#{p.id}{p.username ? ` · @${p.username}` : ""}</span></td>
              <td className="nowrap">{p.published} published<span className="sub">{p.gigs} total</span></td>
              <td>{p.open} open<span className="sub">{p.completed} completed · {p.cancelled} cancelled/declined{p.cases ? ` · ${p.cases} open case` : ""}</span></td>
              <td>{p.selling_restricted ? <span className="pill bad">Selling restricted</span> : <Pill v={ONB[p.payment_onboarding]} />}<span className="sub">{VER[p.profile_verification]?.[0]}</span></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <div className="pager"><span>Showing {shown.length ? (page - 1) * PER + 1 : 0}–{(page - 1) * PER + shown.length}</span>{page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}{rows.length > PER && <a className="btn-a wine sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}</div>
      {!can(staff, "providers.review") && <p className="small muted">Changing provider status needs the Review Providers permission.</p>}
    </>
  );
}

export async function ProviderPanel({ id, sp, staff }: { id: string; sp: SP; staff: Staff }) {
  const close = link(BASE, sp, { open: undefined });
  const [p] = (await sql`select ${PROV} from gig_providers p join "user" u on u.id = p.user_id where p.id = ${id}`) as Prov[];
  if (!p) return <aside className="panel drawer"><div className="empty"><b>Provider not found.</b><a href={close}>Close</a></div></aside>;
  const gigs = (await sql`select id, title, publication from gigs where provider_id = ${p.id} order by updated_at desc limit 20`) as { id: number; title: string; publication: string }[];
  const here = link(BASE, sp);
  const H = ({ op }: { op: string }) => <><input type="hidden" name="provider" value={p.id} /><input type="hidden" name="op" value={op} /><input type="hidden" name="return" value={here} /></>;
  const review = can(staff, "providers.review");
  return (
    <aside className="panel drawer" aria-label="Provider details">
      <div className="drawer-h">
        <span className="avatar" style={{ width: 56, height: 56, fontSize: "1.1rem" }} aria-hidden="true">{initials(p.name)}</span>
        <div style={{ minWidth: 0 }}>
          <div className="muted small">Provider #{p.id}{p.username ? ` · @${p.username}` : ""}</div>
          <h2>{p.name}</h2>
          <div className="states">{p.selling_restricted && <span className="pill bad">Selling restricted</span>}<Pill v={VER[p.profile_verification]} />{p.background_checked && <span className="pill ok">Background checked</span>}<Pill v={ONB[p.payment_onboarding]} /></div>
        </div>
        <div className="x"><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div>
      </div>
      <div className="row-actions" style={{ marginTop: 0, flexWrap: "wrap" }}>
        <a className="btn-a ghost sm" href={`/manage/members/?open=${encodeURIComponent(p.user_id)}`}><Icon name="user" size={14} /> Member record</a>
        <a className="btn-a ghost sm" href={link(BASE, {}, { tab: "gigs", q: p.name })}><Icon name="briefcase" size={14} /> Gigs</a>
        <a className="btn-a ghost sm" href={`/manage/support/?q=${encodeURIComponent(p.name)}`}><Icon name="headset" size={14} /> Support cases</a>
      </div>
      <dl className="kv">
        <dt>Gigs</dt><dd>{p.published} published of {p.gigs} · {p.free_gigs_used} free gig{p.free_gigs_used === 1 ? "" : "s"} used</dd>
        <dt>Bookings</dt><dd>{p.open} open · {p.completed} completed · {p.cancelled} cancelled or declined</dd>
        <dt>Open cases</dt><dd>{p.cases}</dd>
        <dt>Payments</dt><dd>{ONB[p.payment_onboarding]?.[0]} · {p.payment_gateway === "none" ? "no account linked" : p.payment_gateway === "stripe" ? "Stripe account" : "Paystack"}<span className="sub">Bank details stay with the payment provider and can&apos;t be seen or edited here.</span></dd>
        {p.selling_restricted && <><dt>Restriction</dt><dd>{p.restriction_reason}</dd></>}
        <dt>Provider since</dt><dd>{day(p.created_at)}</dd>
      </dl>
      {gigs.length > 0 && <ul className="list">{gigs.map((g) => <li key={g.id}><span className="grow"><a href={link(BASE, {}, { tab: "gigs", open: String(g.id) })}><b>{g.title}</b></a><span>Gig #{g.id}</span></span><Pill v={GIG_PUB[g.publication]} /></li>)}</ul>}
      {review && (
        <>
          <h3>Profile verification</h3>
          <form action={updateProvider}><H op="verify" />
            <div className="grid g2" style={{ gap: 10 }}>
              <div className="field"><label htmlFor="pv">Profile</label><select id="pv" name="verification" defaultValue={p.profile_verification}><option value="unverified">Not verified</option><option value="pending">Pending</option><option value="verified">Verified</option></select></div>
              <label className="check" style={{ alignSelf: "end" }}><input type="checkbox" name="background" defaultChecked={p.background_checked} /> Background checked</label>
            </div>
            <button className="btn-a ghost sm">Save</button> <span className="small muted">Separate from the payment provider&apos;s identity checks.</span></form>
          <details className="more"><summary>Request a correction</summary>
            <form action={updateProvider}><H op="correction" /><textarea name="reason" required minLength={10} maxLength={1000} placeholder="What should they change? This is sent to the provider." aria-label="Correction message" style={{ minHeight: 60 }} /><button className="btn-a ghost sm">Send request</button></form></details>
          <details className="more"><summary>{p.selling_restricted ? "Restore selling" : "Restrict selling"}</summary>
            <form action={updateProvider}><H op={p.selling_restricted ? "restore" : "restrict"} /><input name="reason" required minLength={p.selling_restricted ? 3 : 5} maxLength={1000} placeholder="Reason (recorded)" aria-label="Reason" /> <button className="btn-a wine sm">{p.selling_restricted ? "Restore selling" : "Restrict selling"}</button>
              {!p.selling_restricted && <p className="small muted">Pauses their published gigs. Existing bookings continue and aren&apos;t refunded automatically.</p>}</form></details>
        </>
      )}
      <h3 style={{ marginTop: 18 }}>Activity</h3>
      <form action={gigNote}><input type="hidden" name="type" value="gig_provider" /><input type="hidden" name="id" value={p.id} /><input type="hidden" name="return" value={here} />
        <div className="field"><label>Internal note <span className="muted">(staff only)</span><textarea name="body" required minLength={2} maxLength={4000} style={{ minHeight: 60 }} /></label></div><button className="btn-a ghost sm">Add note</button></form>
      <RecordTimeline type="gig_provider" id={String(p.id)} />
    </aside>
  );
}

type Case = { id: number; booking_id: number; kind: string; raised_by: string; reason: string; policy_version: number | null; policy_text: string; provider_response: string; evidence: string; proposed_outcome: string; proposed_refund_minor: number | null; processor_ref: string; respond_by: string | null; assignee: string | null; status: string; decision: string; decision_reason: string; decided_name: string | null; decided_at: string | null; version: number; created_at: string; title: string | null; service_at: string | null; currency: string; total_minor: number; payment_state: string; booking_status: string; provider_ref: string | null; buyer: string | null; provider: string | null };
const CASE_COLS = sql`c.*, a.name assignee, d.name decided_name, coalesce(g.title, b.service_snapshot->>'title') title, b.service_at, b.currency, b.total_minor, b.payment_state, b.status booking_status, b.provider_ref,
  coalesce(bu.name, b.buyer_name) buyer, pu.name provider`;
const CASE_FROM = sql`gig_cases c join gig_bookings b on b.id = c.booking_id left join gigs g on g.id = b.gig_id left join "user" a on a.id = c.assignee_id left join "user" d on d.id = c.decided_by
  left join "user" bu on bu.id = b.buyer_user_id join gig_providers gp on gp.id = b.provider_id left join "user" pu on pu.id = gp.user_id`;

export async function Cases({ sp, staff, kind }: { sp: SP; staff: Staff; kind: "cancellation" | "dispute" }) {
  if (!can(staff, "bookings.disputes") && !can(staff, "bookings.manage")) return <div className="empty"><b>Cases need the Resolve Cancellations &amp; Disputes permission.</b></div>;
  const page = pageNum(sp.page);
  const q = (sp.q ?? "").trim().slice(0, 80);
  const like = `%${q}%`;
  const st = sp.cst === "all" || Object.keys(CASE).includes(sp.cst ?? "") ? sp.cst! : "active";
  const rows = (await sql`select ${CASE_COLS} from ${CASE_FROM}
    where c.kind = ${kind} and (${st} = 'all' or (${st} = 'active' and c.status = any(${OPEN_CASE})) or c.status = ${st})
      and (${q} = '' or c.id::text = ${q} or b.id::text = ${q} or coalesce(g.title, '') ilike ${like} or coalesce(bu.name, b.buyer_name) ilike ${like} or coalesce(pu.name, '') ilike ${like} or c.processor_ref = ${q})
    order by (c.status = 'escalated') desc, c.respond_by nulls last, c.created_at limit ${PER + 1} offset ${(page - 1) * PER}`) as Case[];
  const shown = rows.slice(0, PER);
  const tab = kind === "dispute" ? "disputes" : "cancellations";
  return (
    <>
      <form className="filters" method="get">
        <input type="hidden" name="tab" value={tab} />
        <input type="search" name="q" defaultValue={q} placeholder="Case, booking, party or dispute ID" aria-label="Search cases" />
        <select name="cst" defaultValue={st} aria-label="Status"><option value="active">Open, waiting or escalated</option><option value="all">All</option>{Object.entries(CASE).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        <button className="btn-a ghost">Apply</button>
        {(q || st !== "active") && <a className="btn-a ghost" href={link(BASE, {}, { tab })}>Clear</a>}
      </form>
      {shown.length === 0 ? <div className="empty"><b>No {kind === "dispute" ? "disputes" : "cancellation requests"} here.</b>Open one from a booking&apos;s detail panel.</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Case</th><th>Parties</th><th>Respond by</th><th>Status</th></tr></thead>
          <tbody>{shown.map((c) => (
            <tr key={c.id} className={sp.open === String(c.id) ? "sel" : undefined}>
              <td><a className="ttl" href={link(BASE, sp, { open: String(c.id) })}>{c.title ?? "Booking"}</a><span className="sub">Case #{c.id} · booking #{c.booking_id} · raised by {c.raised_by}</span></td>
              <td>{c.buyer ?? "Buyer"}<span className="sub">with {c.provider ?? "provider"}</span></td>
              <td className="nowrap">{OPEN_CASE.includes(c.status) ? <Due d={c.respond_by} /> : "—"}</td>
              <td><Pill v={CASE[c.status]} />{c.assignee ? <span className="sub">{c.assignee}</span> : null}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <div className="pager"><span>Showing {shown.length ? (page - 1) * PER + 1 : 0}–{(page - 1) * PER + shown.length}</span>{page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}{rows.length > PER && <a className="btn-a wine sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}</div>
    </>
  );
}

export async function CasePanel({ id, sp, staff }: { id: string; sp: SP; staff: Staff }) {
  const close = link(BASE, sp, { open: undefined });
  const [c] = (await sql`select ${CASE_COLS} from ${CASE_FROM} where c.id = ${id}`) as Case[];
  if (!c) return <aside className="panel drawer"><div className="empty"><b>Case not found.</b><a href={close}>Close</a></div></aside>;
  const here = link(BASE, sp);
  const decide = can(staff, "bookings.disputes");
  const isOpen = OPEN_CASE.includes(c.status);
  const H = () => <><input type="hidden" name="case" value={c.id} /><input type="hidden" name="version" value={c.version} /><input type="hidden" name="return" value={here} /></>;
  return (
    <aside className="panel drawer" aria-label="Case details">
      <div className="drawer-h">
        <span className="thumb" style={{ width: 56, height: 56, borderRadius: 12 }}><Icon name={c.kind === "dispute" ? "flag" : "calendar"} /></span>
        <div style={{ minWidth: 0 }}>
          <div className="muted small">{c.kind === "dispute" ? "Dispute" : "Cancellation"} #{c.id} · opened {when(c.created_at)}</div>
          <h2>{c.title ?? "Booking"}</h2>
          <div className="muted small">{c.buyer ?? "Buyer"} and {c.provider ?? "provider"} · raised by {c.raised_by}</div>
          <div className="states"><Pill v={CASE[c.status]} />{isOpen && <Due d={c.respond_by} />}<Pill v={BOOKING[c.booking_status]} /></div>
        </div>
        <div className="x"><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div>
      </div>
      <dl className="kv">
        <dt>Booking</dt><dd><a href={link(BASE, {}, { open: String(c.booking_id) })}>#{c.booking_id}</a> · {money(c.total_minor, c.currency)} · {c.payment_state.replace(/_/g, " ")}{c.service_at ? ` · service ${day(c.service_at)}` : ""}</dd>
        <dt>Payment reference</dt><dd>{c.provider_ref ?? "—"}{c.processor_ref ? <span className="sub">Processor dispute {c.processor_ref}</span> : null}</dd>
        <dt>Issue</dt><dd style={{ whiteSpace: "pre-wrap" }}>{c.reason}</dd>
        <dt>Policy</dt><dd>{c.policy_text || "No policy recorded with the booking"}{c.policy_version ? <span className="sub">Version {c.policy_version}, as purchased</span> : null}</dd>
        <dt>Evidence</dt><dd style={{ whiteSpace: "pre-wrap" }}>{c.evidence || "—"}</dd>
        <dt>Provider response</dt><dd style={{ whiteSpace: "pre-wrap" }}>{c.provider_response || "—"}</dd>
        <dt>Proposed outcome</dt><dd>{OUTCOME[c.proposed_outcome]}{c.proposed_refund_minor ? ` · ${money(c.proposed_refund_minor, c.currency)}` : ""}</dd>
        <dt>Assigned</dt><dd>{c.assignee ?? "Nobody"}</dd>
        {c.decided_at && <><dt>Decision</dt><dd>{c.decision} by {c.decided_name ?? "staff"} · {when(c.decided_at)}<span className="sub">{c.decision_reason}</span></dd></>}
      </dl>
      {decide && (
        <>
          <details className="more" open={isOpen && !c.provider_response}><summary>Case details and proposed outcome</summary>
            <form action={updateCase}><H /><input type="hidden" name="op" value="details" />
              <div className="field"><label htmlFor="cpr">Provider response</label><textarea id="cpr" name="provider_response" maxLength={4000} defaultValue={c.provider_response} style={{ minHeight: 50 }} /></div>
              <div className="field"><label htmlFor="cev">Evidence <span className="muted">(include only case-relevant message excerpts)</span></label><textarea id="cev" name="evidence" maxLength={4000} defaultValue={c.evidence} style={{ minHeight: 50 }} /></div>
              <div className="grid g2" style={{ gap: 10 }}>
                <div className="field"><label htmlFor="cpo">Proposed outcome</label><select id="cpo" name="proposed_outcome" defaultValue={c.proposed_outcome}>{Object.entries(OUTCOME).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
                <div className="field"><label htmlFor="cpa">Proposed refund ({c.currency.toUpperCase()})</label><input id="cpa" name="proposed_refund" inputMode="decimal" defaultValue={c.proposed_refund_minor ? (c.proposed_refund_minor / 100).toFixed(2) : ""} /></div>
                <div className="field"><label htmlFor="cas">Assign to <span className="muted">(email or username)</span></label><input id="cas" name="assignee" maxLength={120} /></div>
              </div>
              <button className="btn-a ghost sm">Save details</button></form></details>
          {isOpen ? (
            <form action={updateCase}><H />
              <div className="field"><label htmlFor="cdr">Reason <span className="muted">(kept in the decision history)</span></label><textarea id="cdr" name="reason" maxLength={2000} style={{ minHeight: 50 }} /></div>
              <label className="check"><input type="checkbox" name="tell" /> Send the reason to the buyer when requesting information</label>
              <div className="row-actions" style={{ flexWrap: "wrap" }}>
                <button className="btn-a sm" name="op" value="approve">Uphold</button>
                <button className="btn-a ghost sm" name="op" value="reject">Don&apos;t uphold</button>
                <button className="btn-a ghost sm" name="op" value="changes">Request information</button>
                {c.status !== "escalated" && <button className="btn-a ghost sm" name="op" value="escalate">Escalate</button>}
              </div>
              <p className="small muted">A decision doesn&apos;t move money. If a refund is due, request it on the booking&apos;s Payment tab; Finance approves and makes it.</p>
            </form>
          ) : (
            <form action={updateCase}><H /><input type="hidden" name="reason" value="" />
              <div className="row-actions">{c.status !== "closed" && <button className="btn-a ghost sm" name="op" value="close">Close case</button>}<button className="btn-a ghost sm" name="op" value="reopen">Reopen</button></div></form>
          )}
        </>
      )}
      <h3>History</h3>
      <form action={gigNote}><input type="hidden" name="type" value="gig_case" /><input type="hidden" name="id" value={c.id} /><input type="hidden" name="return" value={here} />
        <div className="field"><label>Internal note <span className="muted">(staff only)</span><textarea name="body" required minLength={2} maxLength={4000} style={{ minHeight: 60 }} /></label></div><button className="btn-a ghost sm">Add note</button></form>
      <RecordTimeline type="gig_case" id={String(c.id)} />
    </aside>
  );
}

const EXC: Record<string, string> = { paid_no_booking: "Paid, no booking", confirmed_unpaid: "Confirmed, not paid", duplicate_callback: "Duplicate payment callback", refund_failed: "Refund failed", payout_failed: "Transfer or payout failed", chargeback_open: "Unresolved chargeback", fee_mismatch: "Fee doesn't match its rule" };

export async function Exceptions({ sp, staff }: { sp: SP; staff: Staff }) {
  if (!can(staff, "bookings.finance") && !can(staff, "finance.refund")) return <div className="empty"><b>Payment exceptions need the View Booking Finances permission.</b></div>;
  const show = sp.xst === "resolved" ? "resolved" : "open";
  const rows = (await sql`select e.*, coalesce(n.status, 'open') status, n.note, n.updated_at noted_at, u.name noted_by from gig_payment_exceptions e left join gig_exception_notes n on n.key = e.key left join "user" u on u.id = n.updated_by
    where coalesce(n.status, 'open') = ${show} order by e.at_time desc nulls last limit 200`) as { kind: string; key: string; booking_id: number | null; amount_minor: number | null; currency: string | null; at_time: string | null; detail: string; status: string; note: string | null; noted_at: string | null; noted_by: string | null }[];
  const here = link(BASE, sp);
  return (
    <>
      <nav className="seg" aria-label="Exception status" style={{ margin: "8px 0 12px" }}>
        <a href={link(BASE, {}, { tab: "exceptions" })} aria-current={show === "open" ? "page" : undefined}>Open</a>
        <a href={link(BASE, {}, { tab: "exceptions", xst: "resolved" })} aria-current={show === "resolved" ? "page" : undefined}>Resolved</a>
      </nav>
      {rows.length === 0 ? <div className="empty"><b>{show === "open" ? "No payment exceptions." : "Nothing marked resolved."}</b>Checked: paid bookings without a booking record, confirmed bookings without payment, duplicate callbacks, failed refunds, transfer/payout failures, open chargebacks and fees that don&apos;t match their rule.</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Exception</th><th className="num">Amount</th><th>When</th><th><span className="sr-only">Action</span></th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.key}>
              <td><b>{EXC[r.kind] ?? r.kind}</b><span className="sub">{r.detail}{r.booking_id ? <> · <a href={link(BASE, {}, { open: String(r.booking_id) })}>booking #{r.booking_id}</a></> : null}</span>{r.note ? <span className="sub">Note: {r.note}{r.noted_by ? ` (${r.noted_by})` : ""}</span> : null}</td>
              <td className="num">{r.amount_minor !== null && r.currency ? money(r.amount_minor, r.currency) : "—"}</td>
              <td className="nowrap small">{r.at_time ? when(r.at_time) : "—"}</td>
              <td>{can(staff, "bookings.finance") && (show === "open"
                ? <details className="menu"><summary className="btn-a ghost sm">Resolve</summary><div><form action={exceptionNote}><input type="hidden" name="key" value={r.key} /><input type="hidden" name="op" value="resolve" /><input type="hidden" name="return" value={here} /><input name="note" required minLength={5} placeholder="How it was resolved" aria-label="Resolution note" /> <button className="btn-a ghost sm">Mark resolved</button></form></div></details>
                : <form action={exceptionNote}><input type="hidden" name="key" value={r.key} /><input type="hidden" name="op" value="reopen" /><input type="hidden" name="return" value={here} /><button className="btn-a ghost sm">Reopen</button></form>)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <p className="small muted">Exceptions are worked out from the records each time this page loads, so a fixed problem disappears on its own. Retries happen in Stripe or Paystack; record the result on the booking.</p>
    </>
  );
}
