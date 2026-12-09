import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap, can } from "@/lib/admin/permissions";
import { day, when } from "@/lib/admin/format";
import { link } from "@/lib/admin/url";
import { Flash } from "@/lib/admin/work";
import { Icon } from "@/components/admin/Icon";
import { setAuthorStatus } from "./actions";

export const metadata: Metadata = { title: "Authors" };
type SP = { status?: string; q?: string; ok?: string; err?: string };
const BASE = "/manage/content/authors/";
const LABEL: Record<string, [string, string, string]> = {
  active: ["Active", "ok", "Stories go to review before publishing"],
  trusted: ["Trusted", "", "Publishes and schedules without review"],
  paused: ["Paused", "warn", "Can't submit new stories"],
};

type A = { user_id: string; name: string; email: string; status: string; since: string; updated_at: string; slug: string | null; total: number; published: number; in_review: number; changes: number; last: string | null };

export default async function Authors({ searchParams }: { searchParams: Promise<SP> }) {
  const staff = await requireCap("content.edit", BASE);
  const sp = await searchParams;
  const st = LABEL[sp.status ?? ""] ? sp.status! : "";
  const q = (sp.q ?? "").trim().slice(0, 80);
  let rows: A[] = []; let missing = false;
  try {
    rows = (await sql`select a.user_id, u.name, u.email, a.status, a.since, a.updated_at, mp.slug,
        count(p.wp_id)::int total, count(p.wp_id) filter (where p.status = 'publish')::int published,
        count(p.wp_id) filter (where e.workflow = 'in_review')::int in_review, count(p.wp_id) filter (where e.workflow = 'changes_requested')::int changes,
        max(coalesce(p.modified_at, p.published_at)) last
      from authors a join "user" u on u.id = a.user_id left join member_profiles mp on mp.user_id = a.user_id
      left join posts p on to_jsonb(p) ->> 'author_user_id' = a.user_id
      left join editorial_items e on e.source = 'post' and e.ref = p.wp_id::text
      where (${st} = '' or a.status = ${st}) and (${q} = '' or u.name ilike ${"%" + q + "%"})
      group by a.user_id, u.name, u.email, a.status, a.since, a.updated_at, mp.slug order by a.since desc limit 200`) as A[];
  } catch { missing = true; }
  const manage = can(staff, "content.publish");
  return (
    <>
      <div className="adm-head">
        <div><h1>Authors</h1><p>Members who write for Tokunbo Central through Write for Us.</p></div>
        <div className="actions"><a className="btn-a ghost" href={link("/manage/content/", {}, { owner: "members" })}><Icon name="file" size={18} /> Member stories</a></div>
      </div>
      <Flash ok={sp.ok} err={sp.err} />
      <form className="filters" method="get">
        <input type="search" name="q" defaultValue={q} placeholder="Search by name" aria-label="Search authors" />
        <select name="status" defaultValue={st} aria-label="Status"><option value="">Any status</option>{Object.entries(LABEL).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        <button className="btn-a ghost">Apply</button>
      </form>
      <section className="panel">
        {missing ? <div className="empty"><b>Write for Us isn&apos;t set up on this database yet.</b>The authors table is added by the Write for Us release.</div>
          : rows.length === 0 ? <div className="empty"><b>No authors yet.</b>Members appear here after they start writing from their Write for Us dashboard.</div> : (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>Author</th><th>Status</th><th className="num">Stories</th><th className="num">Published</th><th className="num">In review</th><th className="wide-only">Last activity</th><th>Change status</th></tr></thead>
            <tbody>{rows.map((a) => (
              <tr key={a.user_id}>
                <td><b>{a.name}</b><span className="sub">Author since {day(a.since)}{a.slug ? <> · <a href={`/author/${encodeURIComponent(a.slug)}/`} target="_blank" rel="noopener">Public page</a></> : null}</span></td>
                <td><span className={`pill ${LABEL[a.status]?.[1] ?? "muted"}`}>{LABEL[a.status]?.[0] ?? a.status}</span><span className="sub">{LABEL[a.status]?.[2]}</span></td>
                <td className="num"><a href={link("/manage/content/", {}, { owner: "members", q: a.name })}>{a.total}</a></td>
                <td className="num">{a.published}</td>
                <td className="num">{a.in_review}{a.changes ? <span className="sub">{a.changes} with changes requested</span> : null}</td>
                <td className="wide-only small">{a.last ? when(a.last) : "—"}</td>
                <td>{manage ? (
                  <form action={setAuthorStatus} className="filters" style={{ margin: 0, flexWrap: "nowrap" }}>
                    <input type="hidden" name="user" value={a.user_id} /><input type="hidden" name="return" value={link(BASE, sp, { ok: undefined, err: undefined })} />
                    <select name="status" defaultValue={a.status} aria-label={`Status for ${a.name}`}>{Object.entries(LABEL).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
                    <input name="reason" placeholder="Reason" aria-label={`Reason for ${a.name}`} maxLength={300} style={{ width: 140 }} />
                    <button className="btn-a ghost sm">Save</button>
                  </form>) : <span className="small muted">Needs publish permission</span>}</td>
              </tr>))}</tbody></table></div>
        )}
        <p className="small muted">Trusted authors skip review, so their stories go live without an editor reading them first. Keep the list short, and pause an author instead of deleting anything: their published stories stay up.</p>
      </section>
    </>
  );
}
