import { sql } from "@/lib/db";
import { when, maskEmail } from "@/lib/admin/format";
import { OUTBOX_LABEL } from "@/lib/admin/outbox";
import type { Check } from "@/lib/admin/checks";

/** Member-facing messages recorded for one record, with their delivery result. */
export async function RecordMessages({ type, id, showAddress = false }: { type: string; id: string; showAddress?: boolean }) {
  const rows = (await sql`select m.id, m.subject, m.body, m.status, m.status_note, m.to_address, m.created_at, m.sent_at, u.name author
    from admin_messages m left join "user" u on u.id = m.created_by where m.object_type = ${type} and m.object_id = ${id} order by m.created_at desc limit 20`) as {
    id: number; subject: string; body: string; status: keyof typeof OUTBOX_LABEL; status_note: string; to_address: string; created_at: string; sent_at: string | null; author: string | null }[];
  if (!rows.length) return <p className="muted small">No messages to the member on this record.</p>;
  return (
    <ul className="convo">{rows.map((m) => (
      <li key={m.id} className="staff">
        <div className="meta"><b>{m.author ?? "Staff"}</b> to {showAddress ? m.to_address : maskEmail(m.to_address)} · {when(m.created_at)} <span className={`pill ${OUTBOX_LABEL[m.status].tone}`}>{OUTBOX_LABEL[m.status].text}</span></div>
        <b>{m.subject}</b>{"\n"}{m.body}
        {m.status_note && <div className="small muted" style={{ marginTop: 6 }}>{m.status_note}</div>}
      </li>
    ))}</ul>
  );
}

/** Checklist with tickable manual items. The server re-checks required items before approving. */
export function Checklist({ checks, action, hidden, disabled }: { checks: Check[]; action: (f: FormData) => Promise<void>; hidden: React.ReactNode; disabled?: boolean }) {
  if (!checks.length) return null;
  return (
    <div className="check-form">
      {checks.map((c) => (
        <form key={c.key} action={action} style={{ margin: 0 }}>
          {hidden}<input type="hidden" name="check" value={c.key} />
          <label>
            {c.manual
              ? <button className="chk" aria-pressed={c.ok} disabled={disabled} title={c.ok ? "Clear this check" : "Confirm this check"}><span aria-hidden="true">{c.ok ? "✓" : ""}</span><span className="sr-only">{c.ok ? "Clear" : "Confirm"}</span></button>
              : <span className={`pill ${c.ok ? "ok" : c.required ? "bad" : "warn"}`} title="Checked automatically">{c.ok ? "✓" : "!"}</span>}
            <span>{c.label}{c.required && !c.ok && <span className="req"> · required</span>}
              {c.manual && c.ok && c.by && <span className="by">Confirmed by {c.by} · {when(c.at)}</span>}
              {!c.manual && <span className="by">Automatic{c.hint && !c.ok ? ` · ${c.hint}` : ""}</span>}
              {c.manual && !c.ok && c.hint && <span className="by">{c.hint}</span>}</span>
          </label>
        </form>
      ))}
    </div>
  );
}
