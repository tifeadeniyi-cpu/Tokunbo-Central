import { sql } from "@/lib/db";
import { when } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { redact } from "@/lib/admin/config";

type SP = Record<string, string | undefined>;
const R = "/manage/settings/";
const GROUPS: [string, string, string[]][] = [
  ["settings", "Configuration changes", ["settings.%", "staff.%", "plans.%", "integration.%", "security.%"]],
  ["staff", "Team & access", ["staff.%"]],
  ["security", "Security and sessions", ["security.%"]],
  ["integrations", "Integration tests", ["integration.%"]],
  ["pricing", "Pricing", ["plans.%"]],
];

const short = (v: unknown) => { const s = JSON.stringify(redact(v)); return s.length > 220 ? s.slice(0, 220) + "…" : s; };

export async function AuditLog({ sp }: { sp: SP }) {
  const page = pageNum(sp.page);
  const g = GROUPS.find((x) => x[0] === sp.section);
  const pats = g ? g[2] : ["%"];
  const type = (sp.type ?? "").slice(0, 40);
  const actor = (sp.actor ?? "").slice(0, 80);
  const rows = (await sql`select id, at, actor_label, action, object_type, object_id, reason, before, after from admin_audit
    where action like any(${pats}) and (${type} = '' or object_type = ${type}) and (${actor} = '' or actor_label ilike ${"%" + actor + "%"})
    order by at desc limit 51 offset ${(page - 1) * 50}`) as { id: number; at: string; actor_label: string; action: string; object_type: string; object_id: string; reason: string; before: unknown; after: unknown }[];
  const types = (await sql`select distinct object_type from admin_audit order by 1`) as { object_type: string }[];
  return (
    <section className="panel">
      <form className="filters" method="get" data-auto>
        <input type="hidden" name="tab" value="audit" />
        <select name="section" defaultValue={sp.section ?? ""} aria-label="Area"><option value="">Everything</option>{GROUPS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <select name="type" defaultValue={type} aria-label="Record type"><option value="">All record types</option>{types.map((t) => <option key={t.object_type}>{t.object_type}</option>)}</select>
        <input name="actor" defaultValue={actor} placeholder="Who" aria-label="Who" />
        <button className="btn-a ghost">Filter</button>
      </form>
      {rows.length === 0 ? <div className="empty"><b>No matching events.</b>The log is append-only: nobody, including owners, can edit or delete entries from the app.</div> : (
        <div className="tbl-wrap"><table className="tbl"><thead><tr><th>When (UTC)</th><th>Who</th><th>Action</th><th>Record</th><th>Reason / change</th></tr></thead>
          <tbody>{rows.slice(0, 50).map((r) => <tr key={r.id}><td className="small">{when(r.at)}</td><td>{r.actor_label}</td><td>{r.action}</td><td className="small">{r.object_type} {r.object_id}</td>
            <td className="small">{r.reason}{r.after != null ? <span className="sub">{short(r.before ?? {})} → {short(r.after)}</span> : null}</td></tr>)}</tbody></table></div>
      )}
      <div className="pager"><span>Page {page}</span>{page > 1 && <a className="btn-a ghost sm" href={link(R, sp, { page: String(page - 1) })}>Previous</a>}{rows.length > 50 && <a className="btn-a wine sm" href={link(R, sp, { page: String(page + 1) })}>Next</a>}</div>
      <p className="small muted">Secrets, tokens, email addresses and other personal fields are redacted from change details before they&apos;re shown. iCount events appear here as actions only; iCount evidence stays in the iCount module.</p>
    </section>
  );
}
