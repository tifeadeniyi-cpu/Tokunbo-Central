import { sql } from "@/lib/db";
import { when } from "@/lib/admin/format";

/** Internal notes and audit events for one record, newest first. Staff-only. */
export async function RecordTimeline({ type, id, extra = [] }: { type: string; id: string; extra?: { at: string; text: string }[] }) {
  const rows = (await sql`
    select at, actor_label who, action, reason, null::text body from admin_audit where object_type = ${type} and object_id = ${id}
    union all
    select n.created_at, coalesce(u.name, 'Staff'), 'note', '', n.body from admin_notes n left join "user" u on u.id = n.author_id
      where n.object_type = ${type} and n.object_id = ${id}
    order by 1 desc limit 50`) as { at: string; who: string; action: string; reason: string; body: string | null }[];
  const items = [
    ...rows.map((r) => ({ at: r.at, node: r.body !== null
      ? <><b>{r.who}</b> added an internal note<div className="quote" style={{ marginTop: 6 }}>{r.body}</div></>
      : <><b>{r.who}</b> {r.action.replace(/^queue\./, "").replace(/[._]/g, " ")}{r.reason ? <> · “{r.reason}”</> : null}</> })),
    ...extra.map((e) => ({ at: e.at, node: <>{e.text}</> })),
  ].sort((a, b) => +new Date(b.at) - +new Date(a.at));
  if (!items.length) return <p className="muted small">No activity yet. Decisions, assignments and notes are recorded here.</p>;
  return (
    <ul className="timeline">
      {items.map((i, k) => <li key={k}>{i.node}<span className="muted">{when(i.at)}</span></li>)}
    </ul>
  );
}
