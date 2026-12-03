import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap, staffUsers, can, type Staff } from "@/lib/admin/permissions";
import { queueCounts, queueList, queueItem, QUEUE_TYPES, isQueueType, PAGE_SIZE, type QueueType, type QueueRow } from "@/lib/admin/queue";
import { checksFor, missingRequired } from "@/lib/admin/checks";
import { sendingBlocker } from "@/lib/admin/outbox";
import { ago, dueLabel, when, money, maskEmail, phpPairs, initials, plain } from "@/lib/admin/format";
import { Flash } from "@/lib/admin/work";
import { link } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { OUTCOME } from "@/lib/admin/gigs";
import { RECOG_CATS, DEST, SPOT_CATS, CONSENT, FUNDING } from "@/lib/admin/tokens";
import { RecordTimeline } from "@/components/admin/Timeline";
import { RecordMessages, Checklist } from "@/components/admin/Messages";
import { decide, assign, setFlags, note, toggleCheck } from "./actions";

export const metadata: Metadata = { title: "Approval Inbox" };

type SP = { tab?: string; type?: string; q?: string; page?: string; open?: string; ptab?: string; assignee?: string; state?: string; from?: string; to?: string; ok?: string; err?: string };
const TABS = [["all", "All"], ["mine", "My queue"], ["overdue", "Overdue"], ["completed", "Completed"]] as const;
const STATES = [["pending", "Pending"], ["draft", "Draft"], ["open", "Flagged"], ["needs_evidence", "Needs evidence"], ["changes_requested", "Changes requested"], ["waiting", "Waiting on submitter"], ["escalated", "Escalated"], ["approved", "Approved"], ["rejected", "Rejected"]] as const;
const BASE = "/manage/inbox/";
const qs = (sp: SP, over: Partial<SP>) => link(BASE, sp, over);

export default async function Inbox({ searchParams }: { searchParams: Promise<SP> }) {
  const staff = await requireCap("queue.review", BASE);
  const sp = await searchParams;
  const tab = ["all", "mine", "overdue", "completed", "waiting", "escalated"].includes(sp.tab ?? "") ? sp.tab! : "all";
  const types = (Object.keys(QUEUE_TYPES) as QueueType[]).filter((t) => staff.caps.has(QUEUE_TYPES[t].cap));
  const page = Math.max(1, Math.min(200, Number(sp.page) || 1));
  const q = (sp.q ?? "").slice(0, 80);
  const [counts, list, openItem, people] = await Promise.all([
    queueCounts(staff.id, types),
    queueList({ tab, type: sp.type, q, me: staff.id, types, page, assignee: sp.assignee, state: sp.state, from: sp.from, to: sp.to }),
    (async () => {
      const [t, id] = (sp.open ?? "").split(":");
      if (!t || !id || !isQueueType(t) || !types.includes(t) || !/^\d{1,12}$/.test(id)) return null;
      return queueItem(t, id);
    })(),
    staffUsers(),
  ]);
  const here = qs(sp, {});
  const filtered = Boolean(q || sp.type || sp.assignee || sp.state || sp.from || sp.to);

  return (
    <>
      <div className="adm-head">
        <div><h1>Approval Inbox</h1><p>One review queue for claims, listings, orders, stories, reviews and held community posts.</p></div>
      </div>
      <Flash ok={sp.ok} err={sp.err} />
      <section className="grid g4">
        <a className="panel kpi" href={qs({}, { tab: "all" })}><span className="ico"><Icon name="file" /></span><span><span className="lbl">Pending review</span><span className="val">{counts.open}</span><span className="sub">Open items you can review</span></span></a>
        <a className="panel kpi" href={qs({}, { tab: "mine" })}><span className="ico"><Icon name="user" /></span><span><span className="lbl">Assigned to me</span><span className="val">{counts.mine}</span></span></a>
        <a className="panel kpi" href={qs({}, { tab: "overdue" })}><span className="ico"><Icon name="clock" /></span><span><span className="lbl">Overdue</span><span className="val">{counts.overdue}</span><span className="sub">Past a switched-on commitment (business days)</span></span></a>
        <a className="panel kpi" href={qs({}, { state: "waiting" })}><span className="ico"><Icon name="chat" /></span><span><span className="lbl">Waiting on submitter</span><span className="val">{counts.waiting}</span></span></a>
      </section>

      <div className={openItem ? "split" : ""}>
        <section className="panel" data-autoopen>
          <nav className="tabs" aria-label="Queue views">
            {TABS.map(([k, l]) => {
              const n = k === "all" ? counts.open : k === "mine" ? counts.mine : k === "overdue" ? counts.overdue : null;
              return <a key={k} href={qs({ ...sp, open: undefined, page: undefined }, { tab: k })} aria-current={tab === k ? "page" : undefined}>{l}{n ? <b>{n}</b> : null}</a>;
            })}
          </nav>
          <form className="filters" method="get">
            <input type="hidden" name="tab" value={tab} />
            <input type="search" name="q" defaultValue={q} placeholder="Search title, details or submitter" aria-label="Search submissions" />
            <select name="type" defaultValue={sp.type ?? ""} aria-label="Submission type">
              <option value="">All types</option>
              {types.map((t) => <option key={t} value={t}>{QUEUE_TYPES[t].label}</option>)}
            </select>
            <select name="assignee" defaultValue={sp.assignee ?? ""} aria-label="Assignee">
              <option value="">Anyone</option><option value="none">Unassigned</option>
              {people.map((p) => <option key={p.id} value={p.id}>{p.id === staff.id ? `${p.name} (me)` : p.name}</option>)}
            </select>
            <select name="state" defaultValue={sp.state ?? ""} aria-label="Status">
              <option value="">Any status</option>
              {STATES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            <label className="sr-only" htmlFor="from">Received from</label><input id="from" type="date" name="from" defaultValue={sp.from} />
            <label className="sr-only" htmlFor="to">Received to</label><input id="to" type="date" name="to" defaultValue={sp.to} />
            <button className="btn-a ghost">Filter</button>
            {filtered && <a className="btn-a ghost" href={qs({}, { tab })}>Clear</a>}
          </form>
          {list.rows.length === 0 ? (
            <div className="empty"><b>{tab === "completed" ? "Nothing completed matches." : "Nothing here."}</b>{filtered ? "Try clearing the filters." : "New claims, listings, orders, stories, reviews and held posts arrive here automatically."}</div>
          ) : (
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>Submission</th><th>Assignee</th><th>Due</th><th>Review status</th></tr></thead>
              <tbody>{list.rows.map((r) => {
                const d = dueLabel(r.due_at);
                const sel = openItem && openItem.type === r.type && openItem.id === r.id;
                return (
                  <tr key={r.type + r.id} className={sel ? "sel" : undefined}>
                    <td><a className="ttl" href={qs(sp, { open: `${r.type}:${r.id}`, ptab: undefined })} aria-current={sel ? "true" : undefined}>{r.title}</a>
                      <span className="sub">{QUEUE_TYPES[r.type].label} #{r.id} · {r.submitter || "—"} · {ago(r.received_at)}</span></td>
                    <td>{r.assignee ? <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><span className="avatar sm">{initials(r.assignee)}</span>{r.assignee.split(" ")[0]}</span> : <span className="muted">Unassigned</span>}</td>
                    <td className={d.tone === "bad" ? "t-bad" : d.tone === "warn" ? "t-warn" : "muted"}>{d.text}</td>
                    <td><StatePill r={r} /></td>
                  </tr>
                );
              })}</tbody>
            </table></div>
          )}
          <div className="pager">
            <span>Showing {list.rows.length ? (page - 1) * PAGE_SIZE + 1 : 0}–{(page - 1) * PAGE_SIZE + list.rows.length}</span>
            {page > 1 && <a className="btn-a ghost sm" href={qs(sp, { page: String(page - 1) })}>Previous</a>}
            {list.more && <a className="btn-a wine sm" href={qs(sp, { page: String(page + 1) })}>Next</a>}
          </div>
        </section>
        {openItem && <Panel item={openItem} staff={staff} sp={sp} here={here} people={people} />}
      </div>
    </>
  );
}

function StatePill({ r }: { r: QueueRow }) {
  if (r.escalated) return <span className="pill bad">Escalated</span>;
  if (r.waiting) return <span className="pill muted">Waiting on submitter</span>;
  const tone = ["approved", "publish", "upheld"].includes(r.state) ? "ok" : ["rejected", "declined", "spam", "hidden", "dismissed"].includes(r.state) ? "muted" : "warn";
  const label: Record<string, string> = { pending: "Pending", draft: "Draft", open: "Flagged", needs_evidence: "Needs evidence", changes_requested: "Changes requested", in_review: "In review", approved: "Approved", rejected: "Rejected" };
  return <span className={`pill ${tone}`}>{label[r.state] ?? r.state.replace(/_/g, " ")}</span>;
}

async function Panel({ item, staff, sp, here, people }: { item: QueueRow; staff: Staff; sp: SP; here: string; people: { id: string; name: string }[] }) {
  const ptab = ["evidence", "activity"].includes(sp.ptab ?? "") ? sp.ptab! : "overview";
  const close = qs(sp, { open: undefined, ptab: undefined });
  const d = dueLabel(item.due_at);
  const Hidden = () => <><input type="hidden" name="type" value={item.type} /><input type="hidden" name="id" value={item.id} /><input type="hidden" name="return" value={here} /><input type="hidden" name="version" value={item.version} /></>;
  const [detail, checks] = await Promise.all([Detail({ item, staff }), checksFor(item.type, item.id)]);
  const missing = missingRequired(checks);
  const blocker = sendingBlocker();

  return (
    <aside className="panel drawer" aria-label="Selected submission">
      <div className="drawer-h">
        <div>
          <div className="muted small">{QUEUE_TYPES[item.type].label} · #{item.id}</div>
          <h2>{item.title}</h2>
          <div className="muted small">Submitted by {item.submitter || "—"} · {when(item.received_at)}</div>
        </div>
        <div className="x"><a href={close} data-close aria-label="Close panel"><Icon name="close" size={18} /></a></div>
      </div>
      <div className="states">
        {detail.states.map((s) => <span key={s.label} className={`pill ${s.tone}`}>{s.label}</span>)}
        <span className={`pill ${d.tone === "bad" ? "bad" : d.tone === "warn" ? "warn" : "muted"}`}>Review deadline: {item.due_at ? `${d.text}${d.text !== "Overdue" ? "" : ` (${when(item.due_at)})`}` : "none set"}</span>
        <span className="pill muted">Assignee: {item.assignee ?? "Unassigned"}</span>
      </div>
      <nav className="tabs" aria-label="Panel sections">
        <a href={qs(sp, { ptab: undefined })} aria-current={ptab === "overview" ? "page" : undefined}>Overview</a>
        <a href={qs(sp, { ptab: "evidence" })} aria-current={ptab === "evidence" ? "page" : undefined}>{item.type === "advert" ? "Creative" : "Evidence"}</a>
        <a href={qs(sp, { ptab: "activity" })} aria-current={ptab === "activity" ? "page" : undefined}>Activity</a>
      </nav>
      {ptab === "activity" ? (
        <>
          <h3>Messages to the submitter</h3>
          <RecordMessages type={item.type} id={item.id} showAddress={can(staff, "members.pii")} />
          <h3 style={{ marginTop: 14 }}>Decisions, assignments and notes</h3>
          <RecordTimeline type={item.type} id={item.id} />
          <hr className="sep" />
          <form action={note} data-warn>
            <Hidden />
            <div className="field"><label htmlFor="note">Internal note</label><textarea id="note" name="note" required maxLength={5000} data-draft={`inbox-note-${item.type}-${item.id}`} /><span className="hint">Visible to staff only. Never shown to the submitter.</span></div>
            <button className="btn-a ghost">Add internal note</button>
          </form>
        </>
      ) : ptab === "evidence" ? detail.evidence : (
        <>
          {detail.overview}
          {checks.length > 0 && (<><h3 style={{ marginTop: 14 }}>Review checklist</h3><Checklist checks={checks} action={toggleCheck} hidden={<Hidden />} disabled={item.done} /></>)}
          <hr className="sep" />
          {item.done ? (
            <form action={decide}>
              <Hidden />
              <p className="muted small">This item is closed ({item.state.replace(/_/g, " ")}).</p>
              {detail.decisions.includes("reopen") && <><div className="field"><label htmlFor="reason">Reason for reopening</label><input id="reason" name="reason" /></div><button className="btn-a ghost" name="decision" value="reopen">Reopen</button></>}
            </form>
          ) : (
            <form action={decide} data-warn>
              <Hidden />
              <div className="field"><label htmlFor="reason">Decision reason <span className="muted">(required to reject or request changes; kept in the audit log)</span></label><input id="reason" name="reason" maxLength={1000} /></div>
              {detail.decisions.includes("changes") || item.type !== "listing" ? (
                <div className="field"><label htmlFor="message">Message to submitter <span className="muted">(optional; required for change requests)</span></label>
                  <textarea id="message" name="message" placeholder="What the submitter will read…" maxLength={4000} data-draft={`inbox-msg-${item.type}-${item.id}`} />
                  <span className="hint">{blocker ? `Recorded on the case but not sent: ${blocker}` : "Sent by email and recorded with its delivery result."}</span></div>
              ) : null}
              <div className="field"><label htmlFor="internal">Internal note <span className="muted">(staff only)</span></label><textarea id="internal" name="internal" maxLength={5000} style={{ minHeight: 60 }} /></div>
              <div className="row-actions">
                <button className="btn-a" name="decision" value="approve" disabled={missing.length > 0} title={missing.length ? "Complete the required checks first" : undefined}>{detail.approveLabel}</button>
                {detail.decisions.includes("changes") && <button className="btn-a wine" name="decision" value="changes">Request changes</button>}
                <button className="btn-a ghost" name="decision" value="reject" data-confirm={`${detail.rejectLabel}? The reason is recorded and the submitter can appeal.`}>{detail.rejectLabel}</button>
                {detail.decisions.includes("spam") && <button className="btn-a ghost" name="decision" value="spam">Spam</button>}
              </div>
              {missing.length > 0 && <p className="small t-warn">Approval unlocks when the required checks are complete.</p>}
              <p className="muted small">{detail.footnote}</p>
            </form>
          )}
          <hr className="sep" />
          <div className="grid g2" style={{ gap: 12 }}>
            <form action={assign}>
              <Hidden />
              <div className="field"><label htmlFor="assignee">Assign / reassign</label>
                {can(staff, "queue.assign") ? (
                  <select id="assignee" name="assignee" defaultValue={item.assignee_id ?? ""}>
                    <option value="">Unassigned</option>
                    {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                ) : <input type="hidden" name="assignee" value="me" />}
              </div>
              <div className="field"><label htmlFor="priority">Priority</label>
                <select id="priority" name="priority" defaultValue={item.priority}>{["low", "normal", "high", "urgent"].map((p) => <option key={p}>{p}</option>)}</select></div>
              <button className="btn-a ghost sm">{can(staff, "queue.assign") ? "Save assignment" : "Assign to me"}</button>
            </form>
            <form action={setFlags}>
              <Hidden />
              <div className="field"><label htmlFor="freason">Escalation reason</label><input id="freason" name="reason" maxLength={500} /></div>
              <div className="row-actions">
                <button className="btn-a ghost sm" name="flag" value={item.escalated ? "deescalate" : "escalate"}>{item.escalated ? "De-escalate" : "Escalate"}</button>
                <button className="btn-a ghost sm" name="flag" value={item.waiting ? "resume" : "waiting"}>{item.waiting ? "Resume" : "Waiting on submitter"}</button>
              </div>
            </form>
          </div>
        </>
      )}
    </aside>
  );
}

type Detail = { overview: React.ReactNode; evidence: React.ReactNode; states: { label: string; tone: string }[]; decisions: string[]; approveLabel: string; rejectLabel: string; footnote: string };

async function Detail({ item, staff }: { item: QueueRow; staff: Staff }): Promise<Detail> {
  const pii = can(staff, "members.pii");
  const review = { label: `Review: ${item.state.replace(/_/g, " ")}`, tone: item.done ? "muted" : "warn" };
  if (item.type === "advert" || item.type === "dirsub") {
    const [o] = (await sql`select * from service_orders where id = ${item.id}`) as Record<string, unknown>[];
    const raw = (o?.raw ?? {}) as Record<string, string>;
    const pay = String(o?.payment_state);
    const payLabel = pay === "paid" ? `Payment: paid ${money(Number(o?.amount_minor), String(o?.currency))}` : pay === "checkout_started" ? `Payment: not received (${money(Number(o?.amount_minor), String(o?.currency))} due)` : pay === "refunded" ? "Payment: refunded" : "Payment: none due";
    const products = (o?.products as string[]) ?? [];
    const duration = products.map((p) => /(\d+)\s*(hours|days)/i.exec(p)?.[0]).filter(Boolean).join(", ");
    const url = String(o?.destination_url ?? "");
    const fields = Object.entries(raw).filter(([k, v]) => /^(text|textarea|url)-\d+$/.test(k) && v);
    return {
      states: [{ label: payLabel, tone: pay === "paid" || pay === "not_required" ? "ok" : "warn" }, review, { label: `Fulfillment: ${String(o?.fulfillment).replace(/_/g, " ")}`, tone: "muted" }, ...(o?.is_test ? [{ label: "Test order", tone: "bad" }] : [])],
      overview: (
        <dl className="kv">
          <dt>Placement</dt><dd>{products.join(", ") || "—"}</dd>
          <dt>Duration</dt><dd>{duration || "As listed in the package"}</dd>
          <dt>Business</dt><dd>{String(o?.business || "—")}</dd>
          <dt>Booker</dt><dd>{String(o?.name || "—")} {o?.email ? <span className="muted">· {pii ? String(o.email) : maskEmail(String(o.email))}</span> : null}</dd>
          <dt>Order reference</dt><dd>Entry #{String(o?.id)} · form “{String(o?.form_slug)}”{o?.checkout_ref ? <span className="muted small"> · Stripe session {String(o.checkout_ref).slice(0, 18)}…</span> : null}</dd>
          <dt>Amount</dt><dd>{money(Number(o?.amount_minor), String(o?.currency))} <span className="muted">({String(o?.currency).toUpperCase()})</span></dd>
          <dt>Destination</dt><dd>{url ? <a href={url} target="_blank" rel="noopener nofollow">{url}</a> : "—"}</dd>
          <dt>Disclosure</dt><dd>Every paid placement must carry a visible “Sponsored” or “Ad” label (checklist).</dd>
        </dl>
      ),
      evidence: (
        <>
          <h3>Creative and brief</h3>
          {o?.asset_url ? <p><a href={String(o.asset_url)} target="_blank" rel="noopener">Open uploaded asset</a> <span className="muted small">(stored on WordPress uploads)</span></p> : <p className="muted small">No file was uploaded with this order; the creative is described in the brief below.</p>}
          {o?.brief ? <div className="quote">{String(o.brief)}</div> : <p className="muted">No brief text.</p>}
          {fields.length > 0 && <><h3 style={{ marginTop: 12 }}>Form answers</h3><dl className="kv">{fields.map(([k, v]) => <><dt key={k}>{k}</dt><dd key={k + "v"}>{/^url/.test(k) ? <a href={v} target="_blank" rel="noopener nofollow">{v}</a> : v}</dd></>)}</dl></>}
        </>
      ),
      decisions: ["approve", "changes", "reject", "reopen"], approveLabel: item.type === "advert" ? "Approve review" : "Approve submission", rejectLabel: "Reject",
      footnote: item.type === "advert" ? "Approving the creative doesn't mark the campaign fulfilled or change payment. Rejecting a paid order follows the refund policy; refunds need the Finance permission." : "Approval records the review decision. Create or publish the listing in Directory; payment isn't changed here.",
    };
  }
  if (item.type === "claim") {
    const [c] = (await sql`select c.*, l.name listing, l.path, l.tier, l.owner_wp_user, l.directory, u.name claimant, u.email, ou.name current_owner
      from listing_claims c left join listings l on l.wp_id = c.listing_wp_id left join "user" u on u.id = c.user_id left join "user" ou on ou."wpUserId" = l.owner_wp_user where c.id = ${item.id}`) as Record<string, string | number | null>[];
    const pay = (await sql`select amount_minor, currency, paid_at, provider_ref from payments where product_type = 'claim' and order_ref = ${String(c?.wp_id ?? "")}`) as { amount_minor: number; currency: string; paid_at: string; provider_ref: string }[];
    const others = (await sql`select id, status, received_at from listing_claims where listing_wp_id = ${c?.listing_wp_id ?? 0} and id <> ${item.id}`) as { id: number; status: string; received_at: string }[];
    const ev = phpPairs(String((c?.evidence as unknown as { raw?: string })?.raw ?? ""));
    const auto = phpPairs(String((c?.evidence as unknown as { auto?: string })?.auto ?? ""));
    return {
      states: [{ label: pay.length ? `Payment: paid ${money(pay[0]!.amount_minor, pay[0]!.currency)}` : c?.fee ? `Payment: not received ($${c.fee} fee)` : "Payment: none due", tone: pay.length || !c?.fee ? "ok" : "warn" }, review],
      overview: (
        <dl className="kv">
          <dt>Listing</dt><dd>{c?.path ? <a href={String(c.path)} target="_blank" rel="noopener" dangerouslySetInnerHTML={{ __html: String(c.listing) }} /> : `#${c?.listing_wp_id}`} <span className="muted">({String(c?.directory ?? "")})</span></dd>
          <dt>Current owner</dt><dd>{c?.current_owner ? String(c.current_owner) : c?.owner_wp_user ? `WordPress user #${c.owner_wp_user}` : "Unclaimed"}</dd>
          <dt>Claimant</dt><dd>{String(c?.claimant ?? "Unknown")} {c?.email ? <span className="muted">· {pii ? String(c.email) : maskEmail(String(c.email))}</span> : null}</dd>
          <dt>Claim type</dt><dd>{String(c?.kind)}</dd>
          <dt>Email check</dt><dd>{c?.email_confirmed_at ? `Confirmed ${when(String(c.email_confirmed_at))}` : "Not confirmed"}{auto.find(([k]) => k === "why") ? <span className="muted"> · {auto.find(([k]) => k === "why")![1]}</span> : null}</dd>
          <dt>Other claims</dt><dd>{others.length ? others.map((o) => `#${o.id} (${o.status})`).join(", ") : "None"}</dd>
          <dt>Listing tier</dt><dd>{String(c?.tier || "free")} <span className="muted">· payment doesn&apos;t establish ownership; verification is separate from tier</span></dd>
          {c?.decision_reason ? <><dt>Last decision</dt><dd>{String(c.decision_reason)}</dd></> : null}
        </dl>
      ),
      evidence: (
        <>
          <dl className="kv">{ev.map(([k, v]) => <><dt key={k}>{k[0]!.toUpperCase() + k.slice(1)}</dt><dd key={k + "v"}>{v || "—"}</dd></>)}</dl>
          <p className="small">{c?.evidence_file ? <>Evidence file: {String(c.evidence_file)} <span className="muted">(private file on WordPress; not copied to the new site, never public)</span></> : <span className="muted">No evidence file uploaded.</span>}</p>
          {pay[0] && <p className="small muted">Stripe session {pay[0].provider_ref}</p>}
        </>
      ),
      decisions: ["approve", "changes", "reject", "reopen"], approveLabel: "Approve claim", rejectLabel: "Reject claim",
      footnote: "Approving links the listing to the claimant and marks ownership verified. It rechecks the current owner first, never replaces a different owner, and doesn't change the paid tier.",
    };
  }
  if (item.type === "listing") {
    const [l] = (await sql`select * from listings where wp_id = ${item.id}`) as Record<string, string | number | null>[];
    return {
      states: [{ label: "Publication: draft (not public)", tone: "warn" }],
      overview: (
        <dl className="kv">
          <dt>Name</dt><dd dangerouslySetInnerHTML={{ __html: String(l?.name) }} />
          <dt>Directory</dt><dd>{String(l?.directory)} · {String(l?.category || "no category")}</dd>
          <dt>Location</dt><dd>{[l?.city, l?.state, l?.country].filter(Boolean).join(", ") || "—"}</dd>
          <dt>Phone</dt><dd>{pii ? String(l?.phone || "—") : l?.phone ? "Hidden (contact details)" : "—"}</dd>
          <dt>Address</dt><dd className="small"><a href={String(l?.path)} target="_blank" rel="noopener">{String(l?.path)}</a> (live once published)</dd>
        </dl>
      ),
      evidence: <div className="quote">{plain(String(l?.blurb || l?.content_html || ""), 3000) || "No description."}</div>,
      decisions: ["approve", "reject"], approveLabel: "Publish listing", rejectLabel: "Reject (move to trash)",
      footnote: "Publishing makes the listing public within about five minutes. Rejected listings can be restored later.",
    };
  }
  if (item.type === "review") {
    const [r] = (await sql`select r.*, l.name listing, l.path, u.name author from listing_reviews r join listings l on l.wp_id = r.listing_wp_id join "user" u on u.id = r.user_id where r.id = ${item.id}`) as Record<string, string | number>[];
    return {
      states: [{ label: `${r?.rating}★`, tone: "" }, review],
      overview: <dl className="kv"><dt>Listing</dt><dd><a href={String(r?.path)} target="_blank" rel="noopener" dangerouslySetInnerHTML={{ __html: String(r?.listing) }} /></dd><dt>Member</dt><dd>{String(r?.author)}</dd></dl>,
      evidence: r?.body ? <div className="quote">{String(r.body)}</div> : <p className="muted">Rating only, no text.</p>,
      decisions: ["approve", "reject", "reopen"], approveLabel: "Approve review", rejectLabel: "Reject",
      footnote: "Legitimate negative reviews stay up. The listing's paid tier has no bearing on this decision.",
    };
  }
  if (item.type === "job") {
    const [r] = (await sql`select s.flags, s.findings, s.source, j.id job_id, j.title, j.description, j.publication, j.safety, j.entitlement, j.hiring_entity, j.company_name
      from job_safety_reviews s join jobs j on j.id = s.job_id where s.id = ${item.id}`) as Record<string, unknown>[];
    return {
      states: [{ label: String(r?.entitlement) === "none" ? "Not paid" : "Paid or credited", tone: "" }, { label: `Job: ${String(r?.publication ?? "").replace(/_/g, " ")}`, tone: "" }, review],
      overview: (
        <dl className="kv">
          <dt>Job</dt><dd><a href={`/manage/jobs/?open=${String(r?.job_id)}`}>#{String(r?.job_id)} {String(r?.title ?? "")}</a> · {String(r?.hiring_entity) === "household" ? "Private household" : String(r?.company_name || "—")}</dd>
          <dt>Signals</dt><dd style={{ whiteSpace: "pre-line" }}>{String(r?.findings || "No automated findings")}</dd>
          <dt>Full review</dt><dd><a href={`/manage/jobs/?tab=safety&open=${item.id}`}>Open in Jobs &amp; Careers</a> for the employer history, revisions and evidence.</dd>
        </dl>
      ),
      evidence: <div className="quote">{plain(String(r?.description ?? ""), 6000)}</div>,
      decisions: ["approve", "changes", "reject", "reopen"], approveLabel: "Pass safety checks", rejectLabel: "Reject job",
      footnote: "Automated flags are signals, not decisions. Passing a paid job that was waiting on review publishes it; payment alone never skips a hold. A rejected live job is suspended, not deleted.",
    };
  }
  if (item.type === "artist_claim") {
    const [c] = (await sql`select c.relationship, c.evidence, c.payment_ref, c.artist_id, p.name artist, p.rep_user_id, c.claimant_id, r.name rep_name, u.name claimant
      from artist_claims c join artist_profiles p on p.id = c.artist_id join "user" u on u.id = c.claimant_id left join "user" r on r.id = p.rep_user_id where c.id = ${item.id}`) as Record<string, string | null>[];
    const conflict = Boolean(c?.rep_user_id && c.rep_user_id !== c.claimant_id);
    return {
      states: [{ label: conflict ? `Has a representative: ${c?.rep_name ?? "member"}` : "No verified representative", tone: conflict ? "bad" : "" }, review],
      overview: (
        <dl className="kv">
          <dt>Artist</dt><dd><a href={`/manage/artists/?open=${String(c?.artist_id)}`}>#{String(c?.artist_id)} {String(c?.artist ?? "")}</a></dd>
          <dt>Claimant</dt><dd>{String(c?.claimant ?? "")} · {String(c?.relationship ?? "")}</dd>
          <dt>Payment</dt><dd>{c?.payment_ref || "None recorded"} (payment is not proof of representation)</dd>
          <dt>Full review</dt><dd><a href={`/manage/artists/?tab=claims&open=${item.id}`}>Open in Artists</a>{conflict ? " to transfer representation, which tells the current representative." : " for other claims on this artist."}</dd>
        </dl>
      ),
      evidence: <div className="quote" style={{ whiteSpace: "pre-wrap" }}>{String(c?.evidence || "No evidence supplied.")}</div>,
      decisions: conflict ? ["changes", "reject", "reopen"] : ["approve", "changes", "reject", "reopen"], approveLabel: "Approve representative", rejectLabel: "Reject claim",
      footnote: "Approving makes the claimant the verified representative. Other open claims on the artist are marked disputed for review. A payment never counts as evidence.",
    };
  }
  if (item.type === "release") {
    const [r] = (await sql`select r.title, r.kind, r.release_date, r.links, r.rights_confirmed, r.credits, r.publication,
      (select string_agg(p.name || case when x.role = 'featured' then ' (featured)' else '' end, ', ') from artist_release_artists x join artist_profiles p on p.id = x.artist_id where x.release_id = r.id) artists
      from artist_releases r where r.id = ${item.id}`) as Record<string, unknown>[];
    const links = (r?.links ?? {}) as Record<string, string>;
    return {
      states: [{ label: r?.rights_confirmed ? "Rights confirmed" : "Rights not confirmed", tone: r?.rights_confirmed ? "ok" : "bad" }, { label: `Publication: ${String(r?.publication ?? "")}`, tone: "" }, review],
      overview: (
        <dl className="kv">
          <dt>Release</dt><dd><a href={`/manage/artists/?tab=releases&open=${item.id}`}>#{item.id} {String(r?.title ?? "")}</a> · {String(r?.kind ?? "")}</dd>
          <dt>Artists</dt><dd>{String(r?.artists ?? "None linked")}</dd>
          <dt>Links</dt><dd>{Object.entries(links).filter(([, v]) => v).map(([k, v], i) => <span key={k}>{i ? " · " : ""}<a href={v} target="_blank" rel="noopener nofollow">{k.replace("_", " ")}</a></span>)}{Object.values(links).some(Boolean) ? null : "None"}</dd>
        </dl>
      ),
      evidence: <div className="quote" style={{ whiteSpace: "pre-wrap" }}>{String(r?.credits || "No credits supplied.")}</div>,
      decisions: ["approve", "changes", "reject", "reopen"], approveLabel: "Approve release", rejectLabel: "Reject release",
      footnote: "Approval doesn't publish: publishing is a separate step in Artists. Approval needs confirmed rights and an official link.",
    };
  }
  if (item.type === "recognition") {
    const [r] = (await sql`select r.title, r.category, r.reason_key, r.message, r.context, r.visibility, r.show_sender, r.destination, r.token_cost, r.funding, r.debit_entry_id, r.publication, r.attribution,
      coalesce(t.name, r.to_name) recipient, f.name sender from recognitions r left join "user" t on t.id = r.to_user_id left join "user" f on f.id = r.from_user_id where r.id = ${item.id}`) as Record<string, unknown>[];
    return {
      states: [{ label: Number(r?.token_cost) > 0 ? (r?.debit_entry_id ? `Token debit posted · ${String(r.token_cost)}` : "Token debit missing") : "No token cost", tone: Number(r?.token_cost) > 0 && !r?.debit_entry_id ? "bad" : "ok" }, { label: `Publication: ${String(r?.publication ?? "")}`, tone: "" }, review],
      overview: (
        <dl className="kv">
          <dt>Recognition</dt><dd><a href={`/manage/tokens/?open=${item.id}`}>#{item.id} {String(r?.title || RECOG_CATS[String(r?.category)] || "Recognition")}</a></dd>
          <dt>From</dt><dd>{String(r?.sender ?? (r?.attribution === "team" ? "Tokunbo team" : "Staff"))}{r?.show_sender ? "" : " (asked not to be named publicly)"}</dd>
          <dt>Recognizing</dt><dd>{String(r?.recipient ?? "")}</dd>
          <dt>Visibility</dt><dd>{String(r?.visibility ?? "")} · {DEST[String(r?.destination)] ?? String(r?.destination ?? "")}</dd>
        </dl>
      ),
      evidence: <div className="quote" style={{ whiteSpace: "pre-wrap" }}>{String(r?.message ?? "")}{r?.context ? `\n\nContext: ${String(r.context)}` : ""}</div>,
      decisions: ["approve", "changes", "reject", "reopen"], approveLabel: "Approve recognition", rejectLabel: "Reject recognition",
      footnote: "Approval doesn't publish: publishing is a separate step in Recognition & Tokens. A token payment never publishes on its own. If a member-funded recognition is rejected, refund it there.",
    };
  }
  if (item.type === "nomination") {
    const [n] = (await sql`select nominee_name, nominee_city, category, narrative, links, funding, funding_state, consent, stage, target_date from spotlight_nominations where id = ${item.id}`) as Record<string, unknown>[];
    return {
      states: [{ label: CONSENT[String(n?.consent)]?.[0] ?? "", tone: n?.consent === "granted" ? "ok" : "warn" }, { label: `${String(n?.funding ?? "")} · ${FUNDING[String(n?.funding_state)]?.[0] ?? ""}`, tone: n?.funding_state === "paid" || n?.funding === "waived" ? "ok" : "bad" }, review],
      overview: (
        <dl className="kv">
          <dt>Nomination</dt><dd><a href={`/manage/tokens/?tab=nominations&open=${item.id}`}>#{item.id} {String(n?.nominee_name ?? "")}</a>{n?.nominee_city ? ` · ${String(n.nominee_city)}` : ""}</dd>
          <dt>Category</dt><dd>{SPOT_CATS[String(n?.category)] ?? String(n?.category ?? "")}</dd>
          <dt>Links</dt><dd style={{ whiteSpace: "pre-wrap" }}>{String(n?.links || "None")}</dd>
        </dl>
      ),
      evidence: <div className="quote" style={{ whiteSpace: "pre-wrap" }}>{String(n?.narrative ?? "")}</div>,
      decisions: ["approve", "changes", "reject", "reopen"], approveLabel: "Accept nomination", rejectLabel: "Decline nomination",
      footnote: "Accepting needs funding (tokens debited, card payment recorded, or fee waived). Publishing is blocked until the nominee's consent is recorded. Declining a funded nomination marks it refund due.",
    };
  }
  if (item.type === "gig") {
    const [g] = (await sql`select g.title, g.category, g.description, g.currency, g.price_from_minor, g.delivery_mode, g.service_area, g.cancellation_policy, g.image_rights, g.entitlement, g.listing_fee_state, g.publication,
      u.name provider, p.selling_restricted, p.profile_verification from gigs g join gig_providers p on p.id = g.provider_id left join "user" u on u.id = p.user_id where g.id = ${item.id}`) as Record<string, unknown>[];
    const entitled = g?.entitlement === "free_allowance" || ["paid", "waived"].includes(String(g?.listing_fee_state));
    return {
      states: [
        { label: g?.selling_restricted ? "Provider restricted" : "Provider can sell", tone: g?.selling_restricted ? "bad" : "ok" },
        { label: entitled ? (g?.entitlement === "free_allowance" ? "Free listing" : `Listing fee ${String(g?.listing_fee_state)}`) : "Listing fee not paid", tone: entitled ? "ok" : "bad" },
        review,
      ],
      overview: (
        <dl className="kv">
          <dt>Gig</dt><dd><a href={`/manage/gigs/?tab=gigs&open=${item.id}`}>#{item.id} {String(g?.title ?? "")}</a>{g?.category ? ` · ${String(g.category)}` : ""}</dd>
          <dt>Provider</dt><dd>{String(g?.provider ?? "Unknown")} · profile {String(g?.profile_verification ?? "")}</dd>
          <dt>Price</dt><dd>From {money(Number(g?.price_from_minor ?? 0), String(g?.currency ?? "usd"))} · {String(g?.delivery_mode ?? "").replace("_", " ")}{g?.service_area ? ` · ${String(g.service_area)}` : ""}</dd>
          <dt>Images</dt><dd>Rights: {String(g?.image_rights ?? "unknown")}</dd>
          <dt>Cancellation policy</dt><dd style={{ whiteSpace: "pre-wrap" }}>{String(g?.cancellation_policy || "None given")}</dd>
        </dl>
      ),
      evidence: <div className="quote" style={{ whiteSpace: "pre-wrap" }}>{plain(String(g?.description || "No description supplied.")).slice(0, 1500)}</div>,
      decisions: ["approve", "changes", "reject", "reopen"], approveLabel: "Approve and publish", rejectLabel: "Reject gig",
      footnote: "Approval publishes the gig on the new app only if the provider can sell and a free slot or a paid or waived listing fee covers it. Rejecting a gig whose fee was paid marks the fee as refund due for Finance.",
    };
  }
  if (item.type === "gig_case") {
    const [c] = (await sql`select c.kind, c.raised_by, c.reason, c.policy_text, c.policy_version, c.evidence, c.provider_response, c.proposed_outcome, c.proposed_refund_minor, c.processor_ref,
      b.id booking_id, b.currency, b.total_minor, b.payment_state, b.status booking_status, coalesce(g.title, b.service_snapshot->>'title') title
      from gig_cases c join gig_bookings b on b.id = c.booking_id left join gigs g on g.id = b.gig_id where c.id = ${item.id}`) as Record<string, unknown>[];
    const cur = String(c?.currency ?? "usd");
    return {
      states: [{ label: `${c?.kind === "dispute" ? "Dispute" : "Cancellation"} · raised by ${String(c?.raised_by ?? "")}`, tone: "" }, { label: `Payment: ${String(c?.payment_state ?? "").replace(/_/g, " ")}`, tone: "" }, review],
      overview: (
        <dl className="kv">
          <dt>Case</dt><dd><a href={`/manage/gigs/?tab=${c?.kind === "dispute" ? "disputes" : "cancellations"}&open=${item.id}`}>#{item.id} {String(c?.title ?? "Booking")}</a></dd>
          <dt>Booking</dt><dd><a href={`/manage/gigs/?open=${String(c?.booking_id ?? "")}`}>#{String(c?.booking_id ?? "")}</a> · {money(Number(c?.total_minor ?? 0), cur)} · {String(c?.booking_status ?? "").replace(/_/g, " ")}</dd>
          <dt>Policy</dt><dd style={{ whiteSpace: "pre-wrap" }}>{String(c?.policy_text || "None recorded")}{c?.policy_version ? <span className="sub">Version {String(c.policy_version)}, as purchased</span> : null}</dd>
          <dt>Proposed</dt><dd>{OUTCOME[String(c?.proposed_outcome ?? "none")] ?? String(c?.proposed_outcome ?? "")}{c?.proposed_refund_minor ? ` · ${money(Number(c.proposed_refund_minor), cur)}` : ""}</dd>
          {c?.processor_ref ? <><dt>Processor dispute</dt><dd>{String(c.processor_ref)}</dd></> : null}
        </dl>
      ),
      evidence: <div className="quote" style={{ whiteSpace: "pre-wrap" }}>{String(c?.reason ?? "")}{c?.evidence ? `\n\nEvidence: ${String(c.evidence)}` : ""}{c?.provider_response ? `\n\nProvider: ${String(c.provider_response)}` : ""}</div>,
      decisions: ["approve", "changes", "reject", "reopen"], approveLabel: "Uphold", rejectLabel: "Don't uphold",
      footnote: "A decision doesn't move money. If a refund is due, request it on the booking's Payment tab; Finance approves and makes it. A message here goes to the buyer.",
    };
  }
  if (item.type === "event") {
    const [r] = (await sql`select e.title, e.starts_at, e.timezone, e.description_html, e.path, a.ticketing_mode, a.external_url, a.listing_fee_state, a.publication, a.source, o.name organizer
      from events e join event_admin a on a.event_wp_id = e.wp_id left join event_organizers o on o.id = a.organizer_id where e.wp_id = ${item.id}`) as Record<string, unknown>[];
    return {
      states: [{ label: `Listing fee: ${String(r?.listing_fee_state ?? "").replace(/_/g, " ")}`, tone: "" }, { label: `Tickets: ${String(r?.ticketing_mode ?? "")}`, tone: "" }, review],
      overview: (
        <dl className="kv">
          <dt>Event</dt><dd><a href={`/manage/events/?open=${item.id}`}>#{item.id} {String(r?.title ?? "")}</a></dd>
          <dt>When</dt><dd>{r?.starts_at ? String(r.starts_at instanceof Date ? r.starts_at.toISOString() : r.starts_at).slice(0, 16).replace("T", " ") : "No date"} UTC · {String(r?.timezone || "no time zone")}</dd>
          <dt>Organizer</dt><dd>{String(r?.organizer ?? "Not linked")} · source: {String(r?.source ?? "")}</dd>
          {r?.external_url ? <><dt>Ticket link</dt><dd>{String(r.external_url)} (external referral, not a Tokunbo sale)</dd></> : null}
        </dl>
      ),
      evidence: <div className="quote">{plain(String(r?.description_html ?? ""), 6000)}</div>,
      decisions: ["approve", "changes", "reject", "reopen"], approveLabel: "Approve and publish", rejectLabel: "Reject event",
      footnote: "Approval publishes only when the listing fee is settled and ticketing is set up correctly. Rejecting a paid submission marks its fee refund as due for Finance.",
    };
  }
  if (item.type === "story") {
    const [s] = (await sql`select * from content_submissions where id = ${item.id}`) as Record<string, string | boolean>[];
    return {
      states: [{ label: s?.publish_consent ? "Consent to publish" : "Private advice only", tone: s?.publish_consent ? "ok" : "bad" }, review],
      overview: (
        <dl className="kv">
          <dt>Kind</dt><dd>{String(s?.kind)} · {String(s?.category || "uncategorised")}</dd>
          <dt>From</dt><dd>{String(s?.name || "Anonymous")} {s?.email ? <span className="muted">· {pii ? String(s.email) : maskEmail(String(s.email))} (private, never published)</span> : null}</dd>
          <dt>Next step</dt><dd>Approved stories are prepared for publishing in <a href={`/manage/stories/?open=${item.id}`}>Stories &amp; Submissions</a>.</dd>
        </dl>
      ),
      evidence: <div className="quote">{plain(String(s?.body ?? ""), 6000)}</div>,
      decisions: ["approve", "changes", "reject", "spam", "reopen"], approveLabel: s?.publish_consent ? "Approve for editorial" : "Accept as private advice", rejectLabel: "Decline",
      footnote: s?.publish_consent ? "Approval routes it to editorial. It doesn't publish anything." : "No publication consent: this can only be answered privately.",
    };
  }
  if (item.type === "forum") {
    const [p] = (await sql`select p.body, p.is_first, t.title, f.slug fslug, u.name from forum_posts p join forum_topics t on t.id = p.topic_id join forums f on f.id = t.forum_id left join "user" u on u.id = p.user_id where p.id = ${item.id}`) as Record<string, string | boolean>[];
    const flagged = (await sql`select reason, summary from moderation_flags where content_id = ${item.id} limit 3`) as { reason: string; summary: string }[];
    return {
      states: [{ label: p?.is_first ? "New conversation" : "Reply", tone: "" }, { label: "Held for review", tone: "warn" }],
      overview: <dl className="kv"><dt>Conversation</dt><dd>{String(p?.title)} <span className="muted">in {String(p?.fslug)}</span></dd><dt>Author</dt><dd>{String(p?.name ?? "Guest")}</dd>
        {flagged.map((f, i) => <><dt key={i}>Spam shield</dt><dd key={i + "v"}>{f.summary || f.reason}</dd></>)}</dl>,
      evidence: <div className="quote">{plain(String(p?.body ?? ""), 6000)}</div>,
      decisions: ["approve", "reject"], approveLabel: "Publish post", rejectLabel: "Hide",
      footnote: "Existing post IDs and addresses are kept either way.",
    };
  }
  const [f] = (await sql`select * from moderation_flags where id = ${item.id}`) as Record<string, string | number | null>[];
  return {
    states: [{ label: `Score ${f?.score ?? "?"}`, tone: "" }, { label: String(f?.action_taken || "flagged"), tone: "warn" }],
    overview: <><dl className="kv"><dt>Raised by</dt><dd>wpForo spam shield ({String(f?.reason)})</dd><dt>Summary</dt><dd>{String(f?.summary)}</dd><dt>Case</dt><dd><a href={`/manage/community/?tab=reports&open=${item.id}`}>Open in Community reports</a></dd></dl>
      <p className="muted small">The spam shield already unapproved this content on WordPress. Uphold to confirm, or dismiss if it was a false positive.</p></>,
    evidence: <div className="quote">{plain(String(f?.preview ?? ""), 2000)}</div>,
    decisions: ["approve", "reject", "reopen"], approveLabel: "Uphold flag", rejectLabel: "Dismiss flag",
    footnote: "Reported content isn't presumed abusive. Check the context and the author's history first.",
  };
}
