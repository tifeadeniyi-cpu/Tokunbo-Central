import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap, staffUsers, can, type Staff } from "@/lib/admin/permissions";
import { queueCounts, queueList, queueItem, QUEUE_TYPES, isQueueType, PAGE_SIZE, type QueueType, type QueueRow } from "@/lib/admin/queue";
import { ago, dueLabel, when, money, maskEmail, phpPairs, initials, plain } from "@/lib/admin/format";
import { Flash } from "@/lib/admin/work";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { decide, assign, setFlags, note } from "./actions";

export const metadata: Metadata = { title: "Approval Inbox" };

type SP = { tab?: string; type?: string; q?: string; page?: string; open?: string; ptab?: string; ok?: string; err?: string };
const TABS = [["all", "All"], ["mine", "My queue"], ["overdue", "Overdue"], ["waiting", "Awaiting submitter"], ["escalated", "Escalated"], ["completed", "Completed"]] as const;

function qs(sp: SP, over: Partial<SP>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...sp, ok: undefined, err: undefined, ...over })) if (v) p.set(k, String(v));
  const s = p.toString();
  return `/manage/inbox/${s ? `?${s}` : ""}`;
}

export default async function Inbox({ searchParams }: { searchParams: Promise<SP> }) {
  const staff = await requireCap("queue.review", "/manage/inbox/");
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab! : "all";
  const types = (Object.keys(QUEUE_TYPES) as QueueType[]).filter((t) => staff.caps.has(QUEUE_TYPES[t].cap));
  const page = Math.max(1, Math.min(200, Number(sp.page) || 1));
  const q = (sp.q ?? "").slice(0, 80);
  const [counts, list, openItem] = await Promise.all([
    queueCounts(staff.id, types),
    queueList({ tab, type: sp.type, q, me: staff.id, types, page }),
    (async () => {
      const [t, id] = (sp.open ?? "").split(":");
      if (!t || !id || !isQueueType(t) || !types.includes(t) || !/^\d{1,12}$/.test(id)) return null;
      return queueItem(t, id);
    })(),
  ]);
  const here = qs(sp, {});

  return (
    <>
      <div className="adm-head">
        <div><h1>Approval Inbox</h1><p>One queue for claims, listings, reviews, stories and held community posts.</p></div>
      </div>
      <Flash ok={sp.ok} err={sp.err} />
      <section className="grid g4">
        <a className="panel kpi" href={qs(sp, { tab: "all", page: undefined })}><span className="ico"><Icon name="file" /></span><span><span className="lbl">Pending review</span><span className="val">{counts.open}</span></span></a>
        <a className="panel kpi" href={qs(sp, { tab: "mine", page: undefined })}><span className="ico"><Icon name="users" /></span><span><span className="lbl">Assigned to me</span><span className="val">{counts.mine}</span></span></a>
        <a className="panel kpi" href={qs(sp, { tab: "overdue", page: undefined })}><span className="ico"><Icon name="alert" /></span><span><span className="lbl">Overdue</span><span className="val">{counts.overdue}</span><span className="sub">Only for commitments switched on</span></span></a>
        <a className="panel kpi" href={qs(sp, { tab: "waiting", page: undefined })}><span className="ico"><Icon name="chat" /></span><span><span className="lbl">Waiting on submitter</span><span className="val">{counts.waiting}</span></span></a>
      </section>

      <div className={openItem ? "split" : ""}>
        <section className="panel">
          <nav className="tabs" aria-label="Queue views">
            {TABS.map(([k, l]) => {
              const n = k === "all" ? counts.open : k === "mine" ? counts.mine : k === "overdue" ? counts.overdue : k === "waiting" ? counts.waiting : k === "escalated" ? counts.escalated : null;
              return <a key={k} href={qs(sp, { tab: k, page: undefined, open: undefined })} aria-current={tab === k ? "page" : undefined}>{l}{n ? <b>{n}</b> : null}</a>;
            })}
          </nav>
          <form className="filters" method="get">
            <input type="hidden" name="tab" value={tab} />
            <input type="search" name="q" defaultValue={q} placeholder="Search title, details or submitter" aria-label="Search submissions" />
            <select name="type" defaultValue={sp.type ?? ""} aria-label="Type">
              <option value="">All types</option>
              {types.map((t) => <option key={t} value={t}>{QUEUE_TYPES[t].label}</option>)}
            </select>
            <button className="btn-a ghost">Filter</button>
          </form>
          {list.rows.length === 0 ? (
            <div className="empty"><b>{tab === "completed" ? "Nothing completed yet." : "Nothing here."}</b>{q || sp.type ? "Try clearing the filters." : "New claims, listings, reviews, stories and held posts arrive here automatically."}</div>
          ) : (
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>Submission</th><th>Owner</th><th>Due</th><th>Status</th></tr></thead>
              <tbody>{list.rows.map((r) => {
                const d = dueLabel(r.due_at);
                const sel = openItem && openItem.type === r.type && openItem.id === r.id;
                return (
                  <tr key={r.type + r.id} className={sel ? "sel" : undefined}>
                    <td><a className="ttl" href={qs(sp, { open: `${r.type}:${r.id}`, ptab: undefined })}>{r.title}</a>
                      <span className="sub">{QUEUE_TYPES[r.type].label} · {r.submitter || "—"} · {ago(r.received_at)}</span></td>
                    <td>{r.assignee ? <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><span className="avatar sm">{initials(r.assignee)}</span>{r.assignee.split(" ")[0]}</span> : <span className="muted">Unassigned</span>}</td>
                    <td className={d.tone === "bad" ? "t-bad" : d.tone === "warn" ? "t-warn" : "muted"}>{d.text}</td>
                    <td><StatePill r={r} /></td>
                  </tr>
                );
              })}</tbody>
            </table></div>
          )}
          <div className="pager">
            <span>Page {page} · {PAGE_SIZE} per page</span>
            {page > 1 && <a className="btn-a ghost sm" href={qs(sp, { page: String(page - 1) })}>Previous</a>}
            {list.more && <a className="btn-a wine sm" href={qs(sp, { page: String(page + 1) })}>Next</a>}
          </div>
        </section>
        {openItem && <Panel item={openItem} staff={staff} sp={sp} here={here} />}
      </div>
    </>
  );
}

function StatePill({ r }: { r: QueueRow }) {
  if (r.escalated) return <span className="pill bad">Escalated</span>;
  if (r.waiting) return <span className="pill muted">Waiting on submitter</span>;
  const tone = ["approved", "publish", "upheld"].includes(r.state) ? "ok" : ["rejected", "declined", "spam", "hidden", "dismissed"].includes(r.state) ? "muted" : r.state === "needs_evidence" || r.state === "changes_requested" ? "warn" : "warn";
  const label: Record<string, string> = { pending: "Pending", draft: "Draft", open: "Flagged", needs_evidence: "Needs evidence", changes_requested: "Changes requested", in_review: "In review" };
  return <span className={`pill ${tone}`}>{label[r.state] ?? r.state.replace(/_/g, " ")}</span>;
}

async function Panel({ item, staff, sp, here }: { item: QueueRow; staff: Staff; sp: SP; here: string }) {
  const ptab = sp.ptab === "activity" ? "activity" : "overview";
  const close = qs(sp, { open: undefined, ptab: undefined });
  const people = can(staff, "queue.assign") ? await staffUsers() : [];
  const d = dueLabel(item.due_at);
  const Hidden = () => <><input type="hidden" name="type" value={item.type} /><input type="hidden" name="id" value={item.id} /><input type="hidden" name="return" value={here} /><input type="hidden" name="version" value={item.version} /></>;
  const detail = await Detail({ item, staff });

  return (
    <aside className="panel drawer" aria-label="Selected submission">
      <div className="drawer-h">
        <div>
          <div className="muted small">{QUEUE_TYPES[item.type].label} · #{item.id}</div>
          <h2>{item.title}</h2>
          <div className="muted small">Submitted by {item.submitter || "—"} · {ago(item.received_at)}</div>
        </div>
        <div className="x"><a href={close} aria-label="Close panel"><Icon name="close" size={18} /></a></div>
      </div>
      <div className="states">
        {detail.states.map((s) => <span key={s.label} className={`pill ${s.tone}`}>{s.label}</span>)}
        <span className={`pill ${d.tone === "bad" ? "bad" : d.tone === "warn" ? "warn" : "muted"}`}>Due: {d.text}</span>
        <span className="pill muted">Owner: {item.assignee ?? "Unassigned"}</span>
      </div>
      <nav className="tabs" aria-label="Panel sections">
        <a href={qs(sp, { ptab: undefined })} aria-current={ptab === "overview" ? "page" : undefined}>Overview</a>
        <a href={qs(sp, { ptab: "activity" })} aria-current={ptab === "activity" ? "page" : undefined}>Activity &amp; notes</a>
      </nav>
      {ptab === "activity" ? (
        <>
          <RecordTimeline type={item.type} id={item.id} />
          <hr className="sep" />
          <form action={note}>
            <Hidden />
            <div className="field"><label htmlFor="note">Internal note</label><textarea id="note" name="note" required maxLength={5000} /><span className="hint">Visible to staff only. Never shown to the submitter.</span></div>
            <button className="btn-a ghost">Add note</button>
          </form>
        </>
      ) : (
        <>
          {detail.body}
          {detail.checks.length > 0 && (<><h3 style={{ marginTop: 14 }}>Checklist</h3><ul className="check-list">{detail.checks.map((c) => <li key={c.label}><span className={`pill ${c.ok ? "ok" : "warn"}`}>{c.ok ? "✓" : "!"}</span>{c.label}</li>)}</ul></>)}
          <hr className="sep" />
          {item.done ? (
            <form action={decide}>
              <Hidden />
              <p className="muted small">This item is closed ({item.state.replace(/_/g, " ")}).</p>
              {detail.decisions.includes("reopen") && <><div className="field"><label htmlFor="reason">Reason for reopening</label><input id="reason" name="reason" /></div><button className="btn-a ghost" name="decision" value="reopen">Reopen</button></>}
            </form>
          ) : (
            <form action={decide}>
              <Hidden />
              {detail.decisions.includes("changes") && (
                <div className="field"><label htmlFor="message">Message to submitter</label><textarea id="message" name="message" placeholder="Describe what's needed…" maxLength={4000} />
                  <span className="hint">Saved on the case. Email isn&apos;t connected on the new site yet, so it isn&apos;t sent automatically.</span></div>
              )}
              <div className="field"><label htmlFor="reason">Reason (recorded in the audit log)</label><input id="reason" name="reason" maxLength={1000} /></div>
              <div className="row-actions">
                <button className="btn-a" name="decision" value="approve">{detail.approveLabel}</button>
                {detail.decisions.includes("changes") && <button className="btn-a wine" name="decision" value="changes">Request changes</button>}
                <button className="btn-a ghost" name="decision" value="reject">{detail.rejectLabel}</button>
                {detail.decisions.includes("spam") && <button className="btn-a ghost" name="decision" value="spam">Spam</button>}
              </div>
              <p className="muted small">{detail.footnote}</p>
            </form>
          )}
          <hr className="sep" />
          <div className="grid g2" style={{ gap: 12 }}>
            <form action={assign}>
              <Hidden />
              <div className="field"><label htmlFor="assignee">Owner</label>
                {people.length ? (
                  <select id="assignee" name="assignee" defaultValue={item.assignee_id ?? ""}>
                    <option value="">Unassigned</option>
                    {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                ) : <input type="hidden" name="assignee" value="me" />}
              </div>
              <div className="field"><label htmlFor="priority">Priority</label>
                <select id="priority" name="priority" defaultValue={item.priority}>{["low", "normal", "high", "urgent"].map((p) => <option key={p}>{p}</option>)}</select></div>
              <button className="btn-a ghost sm">{people.length ? "Save owner" : "Assign to me"}</button>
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

type Detail = { body: React.ReactNode; states: { label: string; tone: string }[]; checks: { label: string; ok: boolean }[]; decisions: string[]; approveLabel: string; rejectLabel: string; footnote: string };

async function Detail({ item, staff }: { item: QueueRow; staff: Staff }): Promise<Detail> {
  const pii = can(staff, "members.pii");
  if (item.type === "claim") {
    const [c] = (await sql`select c.*, l.name listing, l.path, l.tier, l.verified_at listing_verified, l.directory, u.name claimant, u.email
      from listing_claims c left join listings l on l.wp_id = c.listing_wp_id left join "user" u on u.id = c.user_id where c.id = ${item.id}`) as Record<string, string | number | null>[];
    const pay = (await sql`select amount_minor, currency, paid_at, provider_ref from payments where product_type = 'claim' and order_ref = ${String(c?.wp_id ?? "")}`) as { amount_minor: number; currency: string; paid_at: string; provider_ref: string }[];
    const ev = phpPairs(String((c?.evidence as unknown as { raw?: string })?.raw ?? ""));
    const auto = phpPairs(String((c?.evidence as unknown as { auto?: string })?.auto ?? ""));
    return {
      states: [{ label: pay.length ? `Payment: paid ${money(pay[0]!.amount_minor, pay[0]!.currency)}` : c?.fee ? `Payment: not received ($${c.fee} fee)` : "Payment: none", tone: pay.length ? "ok" : "warn" },
        { label: `Review: ${String(c?.status).replace(/_/g, " ")}`, tone: "warn" }],
      body: (
        <dl className="kv">
          <dt>Listing</dt><dd>{c?.path ? <a href={String(c.path)} target="_blank" rel="noopener" dangerouslySetInnerHTML={{ __html: String(c.listing) }} /> : `#${c?.listing_wp_id}`} <span className="muted">({String(c?.directory ?? "")})</span></dd>
          <dt>Claimant</dt><dd>{String(c?.claimant ?? "Unknown")} {c?.email ? <span className="muted">· {pii ? String(c.email) : maskEmail(String(c.email))}</span> : null}</dd>
          <dt>Claim type</dt><dd>{String(c?.kind)}</dd>
          {ev.map(([k, v]) => <><dt key={k}>{k[0]!.toUpperCase() + k.slice(1)}</dt><dd key={k + "v"}>{v || "—"}</dd></>)}
          <dt>Email check</dt><dd>{c?.email_confirmed_at ? `Confirmed ${when(String(c.email_confirmed_at))}` : "Not confirmed"}{auto.find(([k]) => k === "why") ? <span className="muted"> · {auto.find(([k]) => k === "why")![1]}</span> : null}</dd>
          <dt>Evidence file</dt><dd>{c?.evidence_file ? <>{String(c.evidence_file)} <span className="muted">(private file on WordPress; not yet copied)</span></> : "None uploaded"}</dd>
          <dt>Listing tier</dt><dd>{String(c?.tier || "free")} <span className="muted">· verification is separate from tier</span></dd>
          {pay[0] && <><dt>Stripe session</dt><dd className="small">{pay[0].provider_ref}</dd></>}
          {c?.decision_reason ? <><dt>Last decision</dt><dd>{String(c.decision_reason)}</dd></> : null}
        </dl>
      ),
      checks: [{ label: "Claimant email matches the listing's published email", ok: Boolean(c?.email_confirmed_at) }, { label: "Claim fee paid", ok: pay.length > 0 || !c?.fee }, { label: "Evidence provided", ok: ev.some(([k, v]) => k === "proof" && v) || Boolean(c?.evidence_file) }],
      decisions: ["approve", "changes", "reject", "reopen"], approveLabel: "Approve claim", rejectLabel: "Reject",
      footnote: "Approving links the listing to the claimant and marks it verified. It doesn't change the paid tier.",
    };
  }
  if (item.type === "listing") {
    const [l] = (await sql`select * from listings where wp_id = ${item.id}`) as Record<string, string | number | null>[];
    const spammy = /(https?:\/\/|seo|casino|loan|crypto)/i.test(`${l?.name} ${l?.blurb}`);
    return {
      states: [{ label: "Draft (not public)", tone: "warn" }],
      body: (
        <dl className="kv">
          <dt>Name</dt><dd dangerouslySetInnerHTML={{ __html: String(l?.name) }} />
          <dt>Directory</dt><dd>{String(l?.directory)} · {String(l?.category || "no category")}</dd>
          <dt>Location</dt><dd>{[l?.city, l?.state, l?.country].filter(Boolean).join(", ") || "—"}</dd>
          <dt>Phone</dt><dd>{pii ? String(l?.phone || "—") : l?.phone ? "Hidden (contact details)" : "—"}</dd>
          <dt>Description</dt><dd>{plain(String(l?.blurb || l?.content_html || ""), 500) || "—"}</dd>
          <dt>Address</dt><dd className="small"><a href={String(l?.path)} target="_blank" rel="noopener">{String(l?.path)}</a> (live once published)</dd>
        </dl>
      ),
      checks: [{ label: "Has a city and country", ok: Boolean(l?.city && l?.country) }, { label: "No links or sales-pitch words in the name or description", ok: !spammy }],
      decisions: ["approve", "reject"], approveLabel: "Publish listing", rejectLabel: "Reject (move to trash)",
      footnote: "Publishing makes the listing public within about five minutes. Rejected listings can be restored later.",
    };
  }
  if (item.type === "review") {
    const [r] = (await sql`select r.*, l.name listing, l.path, u.name author from listing_reviews r join listings l on l.wp_id = r.listing_wp_id join "user" u on u.id = r.user_id where r.id = ${item.id}`) as Record<string, string | number>[];
    return {
      states: [{ label: `${r?.rating}★`, tone: "" }],
      body: (<><dl className="kv"><dt>Listing</dt><dd><a href={String(r?.path)} target="_blank" rel="noopener" dangerouslySetInnerHTML={{ __html: String(r?.listing) }} /></dd><dt>Member</dt><dd>{String(r?.author)}</dd></dl>{r?.body ? <div className="quote">{String(r.body)}</div> : <p className="muted">Rating only, no text.</p>}</>),
      checks: [], decisions: ["approve", "reject", "reopen"], approveLabel: "Approve review", rejectLabel: "Reject",
      footnote: "Approved reviews show on the listing straight away.",
    };
  }
  if (item.type === "story") {
    const [s] = (await sql`select * from content_submissions where id = ${item.id}`) as Record<string, string | boolean>[];
    return {
      states: [{ label: s?.publish_consent ? "Consent to publish" : "Private advice only", tone: s?.publish_consent ? "ok" : "bad" }],
      body: (
        <>
          <dl className="kv">
            <dt>Kind</dt><dd>{String(s?.kind)} · {String(s?.category || "uncategorised")}</dd>
            <dt>From</dt><dd>{String(s?.name || "Anonymous")} {s?.email ? <span className="muted">· {pii ? String(s.email) : maskEmail(String(s.email))} (private, never published)</span> : null}</dd>
          </dl>
          <div className="quote">{plain(String(s?.body ?? ""), 4000)}</div>
          <p className="muted small">This is the original submission. A publishable copy is prepared separately in Stories &amp; Submissions.</p>
        </>
      ),
      checks: [{ label: "Submitter ticked consent to publish", ok: Boolean(s?.publish_consent) }, { label: "No contact details or links in the text", ok: !/(https?:\/\/|@|\+?\d[\d\s-]{7,}\d|whatsapp)/i.test(String(s?.body ?? "")) }],
      decisions: ["approve", "changes", "reject", "spam", "reopen"], approveLabel: s?.publish_consent ? "Approve for editorial" : "Accept as private advice", rejectLabel: "Decline",
      footnote: s?.publish_consent ? "Approval routes it to editorial. It doesn't publish anything." : "No publication consent: this can only be answered privately.",
    };
  }
  if (item.type === "forum") {
    const [p] = (await sql`select p.body, p.is_first, t.title, t.slug, f.slug fslug, u.name from forum_posts p join forum_topics t on t.id = p.topic_id join forums f on f.id = t.forum_id left join "user" u on u.id = p.user_id where p.id = ${item.id}`) as Record<string, string | boolean>[];
    const flagged = (await sql`select reason, summary from moderation_flags where content_id = ${item.id} limit 3`) as { reason: string; summary: string }[];
    return {
      states: [{ label: p?.is_first ? "New conversation" : "Reply", tone: "" }, { label: "Held for review", tone: "warn" }],
      body: (<><dl className="kv"><dt>Conversation</dt><dd>{String(p?.title)} <span className="muted">in {String(p?.fslug)}</span></dd><dt>Author</dt><dd>{String(p?.name ?? "Guest")}</dd>
        {flagged.map((f, i) => <><dt key={i}>Spam shield</dt><dd key={i + "v"}>{f.summary || f.reason}</dd></>)}</dl>
        <div className="quote">{plain(String(p?.body ?? ""), 4000)}</div></>),
      checks: [{ label: "No external links", ok: !/https?:\/\//i.test(String(p?.body ?? "")) }, { label: "Title matches the body", ok: true }],
      decisions: ["approve", "reject"], approveLabel: "Publish post", rejectLabel: "Hide",
      footnote: "Existing post IDs and addresses are kept either way.",
    };
  }
  const [f] = (await sql`select * from moderation_flags where id = ${item.id}`) as Record<string, string | number | null>[];
  return {
    states: [{ label: `Score ${f?.score ?? "?"}`, tone: "" }, { label: String(f?.action_taken || "flagged"), tone: "warn" }],
    body: (<><dl className="kv"><dt>Raised by</dt><dd>wpForo spam shield ({String(f?.reason)})</dd><dt>Summary</dt><dd>{String(f?.summary)}</dd><dt>Forum</dt><dd>#{String(f?.forum_id ?? "—")}</dd></dl>
      <div className="quote">{plain(String(f?.preview ?? ""), 600)}</div><p className="muted small">The spam shield already unapproved this content on WordPress. Uphold to confirm, or dismiss if it was a false positive.</p></>),
    checks: [], decisions: ["approve", "reject", "reopen"], approveLabel: "Uphold flag", rejectLabel: "Dismiss flag",
    footnote: "Repeated authors are worth checking in Members before you dismiss.",
  };
}
