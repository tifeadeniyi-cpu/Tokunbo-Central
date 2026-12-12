import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap } from "@/lib/admin/permissions";
import { when } from "@/lib/admin/format";
import { Flash } from "@/lib/admin/work";
import { runSweep, trustMember } from "./actions";

export const metadata: Metadata = { title: "Spam shield" };
export const dynamic = "force-dynamic";

// Community → Spam shield (WordPress Tools → Spam shield, snippet 277): what the shield did, who it suspended,
// and a button to run the daily sweep now.
export default async function SpamShield({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  await requireCap("community.moderate", "/manage/community/spam/");
  const sp = await searchParams;
  const [last] = (await sql`select value from admin_settings where key = 'spam_last_sweep'`) as { value: { at: string; removed: number; suspended: number } }[];
  const susp = (await sql`select r.user_id, r.reason, r.starts_at, u.username, u.name from admin_member_restrictions r join "user" u on u.id = r.user_id
    where r.scope = 'account' and r.lifted_at is null and r.reason like 'Spam shield:%' order by r.starts_at desc limit 100`) as { user_id: string; reason: string; starts_at: string; username: string | null; name: string }[];
  const log = (await sql`select l.at, l.kind, l.action, l.score, l.why, l.excerpt, u.username from spam_log l left join "user" u on u.id = l.user_id
    where l.action <> 'posted' order by l.at desc limit 150`) as { at: string; kind: string; action: string; score: number; why: string[]; excerpt: string; username: string | null }[];
  return (
    <>
      <div className="adm-head"><div><h1>Spam shield</h1><p>Scam posts are stopped before they go live; repeat spammers are suspended; new members&rsquo; links wait for review. A sweep runs every morning at about 6am Central.</p></div></div>
      <Flash ok={sp.ok} err={sp.err} />
      <section className="panel" style={{ padding: 16, marginBottom: 14 }}>
        <p>Last sweep: <b>{last ? when(last.value.at) : "not yet"}</b>{last ? ` (${last.value.removed} hidden, ${last.value.suspended} suspended)` : ""} · <a href="/manage/community/?tab=posts&status=pending">Posts waiting for review</a></p>
        <form action={runSweep}><input type="hidden" name="return" value="/manage/community/spam/" /><button className="btn-a ghost sm">Run the sweep now</button></form>
      </section>
      <section className="panel" style={{ padding: 16, marginBottom: 14 }}>
        <h2>Suspended by the shield ({susp.length})</h2>
        {susp.length ? <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Member</th><th>Why</th><th>Since</th><th /></tr></thead><tbody>
          {susp.map((s) => <tr key={s.user_id}><td><a href={`/manage/members/?open=${s.user_id}`}>{s.username || s.name}</a></td><td>{s.reason.replace("Spam shield: ", "")}</td><td>{when(s.starts_at)}</td>
            <td><form action={trustMember}><input type="hidden" name="user" value={s.user_id} /><input type="hidden" name="return" value="/manage/community/spam/" /><button className="btn-a ghost sm" data-confirm="Restore this member and stop filtering them?">Restore</button></form></td></tr>)}
        </tbody></table></div> : <p className="muted">Nobody is suspended by the shield.</p>}
      </section>
      <section className="panel" style={{ padding: 16, marginBottom: 14 }}>
        <h2>Activity</h2>
        {log.length ? <div className="tbl-wrap"><table className="tbl"><thead><tr><th>When</th><th>Member</th><th>What</th><th>Why</th><th>Text</th></tr></thead><tbody>
          {log.map((l, i) => <tr key={i}><td>{when(l.at)}</td><td>{l.username ?? "deleted"}</td><td>{l.action} {l.kind}</td><td>{l.why.join(", ")}{l.score ? ` (${l.score})` : ""}</td><td className="small">{l.excerpt.slice(0, 140)}</td></tr>)}
        </tbody></table></div> : <p className="muted">Nothing yet.</p>}
      </section>
    </>
  );
}
