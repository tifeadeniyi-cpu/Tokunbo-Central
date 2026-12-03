import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { requireCap, assertCap } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";
import { when } from "@/lib/admin/format";
import { Flash, done } from "@/lib/admin/work";
import { link } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";

export const metadata: Metadata = { title: "iCount Administration" };
type SP = { tab?: string; ok?: string; err?: string };

async function setThreshold(form: FormData) {
  "use server";
  const staff = await assertCap("icount.view");
  const k = Math.trunc(Number(form.get("k") ?? 0));
  const reason = String(form.get("reason") ?? "").trim().slice(0, 500);
  if (k < 10 || k > 100) done(form, "/manage/icount/?tab=policy", "The threshold can't go below 10.", "err");
  if (reason.length < 5) done(form, "/manage/icount/?tab=policy", "Record why the policy changed.", "err");
  const [old] = (await sql`select value from admin_settings where key = 'icount_min_group'`) as { value: number }[];
  await sql`insert into admin_settings (key, value, updated_by, updated_at) values ('icount_min_group', ${JSON.stringify(k)}::jsonb, ${staff.id}, now())
    on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`;
  await audit(staff, { action: "icount.policy", type: "setting", id: "icount_min_group", reason, before: old?.value, after: k });
  revalidatePath("/manage/icount/");
  done(form, "/manage/icount/?tab=policy", `Small-group threshold set to ${k}.`);
}

/**
 * iCount is a privacy workspace: it reads only the suppressed views in the icount schema. No query here joins
 * responses to members, emails or payments, and withdrawal codes are never selected.
 */
export default async function ICount({ searchParams }: { searchParams: Promise<SP> }) {
  await requireCap("icount.view", "/manage/icount/");
  const sp = await searchParams;
  const tab = ["overview", "quality", "withdrawals", "policy", "estimates", "audit"].includes(sp.tab ?? "") ? sp.tab! : "overview";
  const [[tot], byCountry, byRoots, [policy]] = await Promise.all([
    sql`select valid, withdrawn, latest from icount.public_totals` as unknown as Promise<{ valid: number; withdrawn: number; latest: string | null }[]>,
    sql`select country, participants from icount.public_by_country order by participants desc` as unknown as Promise<{ country: string; participants: number }[]>,
    sql`select country, participants from icount.public_by_roots order by participants desc` as unknown as Promise<{ country: string; participants: number }[]>,
    sql`select (value #>> '{}')::int k, updated_at, u.name from admin_settings s left join "user" u on u.id = s.updated_by where key = 'icount_min_group'` as unknown as Promise<{ k: number; updated_at: string; name: string | null }[]>,
  ]);
  const shownLive = byCountry.reduce((a, r) => a + r.participants, 0);
  const shownRoots = byRoots.reduce((a, r) => a + r.participants, 0);
  return (
    <>
      <div className="adm-head"><div><h1>iCount Administration</h1><p>A voluntary community count, not a census. Aggregates only: nothing here links answers to people.</p></div></div>
      <Flash ok={sp.ok} err={sp.err} />
      <section className="grid g4">
        <div className="panel kpi"><span className="ico"><Icon name="layers" /></span><span><span className="lbl">Valid participants</span><span className="val">{tot?.valid ?? 0}</span><span className="sub">Latest {when(tot?.latest)}</span></span></div>
        <div className="panel kpi"><span className="ico"><Icon name="close" /></span><span><span className="lbl">Withdrawn</span><span className="val">{tot?.withdrawn ?? 0}</span></span></div>
        <div className="panel kpi"><span className="ico"><Icon name="shield" /></span><span><span className="lbl">Small-group threshold</span><span className="val">{policy?.k ?? 10}</span><span className="sub">Groups below this are hidden everywhere</span></span></div>
        <div className="panel kpi"><span className="ico"><Icon name="globe" /></span><span><span className="lbl">Countries shown</span><span className="val">{byCountry.length}</span><span className="sub">{(tot?.valid ?? 0) - shownLive} people in hidden groups</span></span></div>
      </section>
      <section className="panel">
        <nav className="tabs">{[["overview", "Aggregate overview"], ["quality", "Quality checks"], ["withdrawals", "Withdrawal operations"], ["policy", "Publication rules"], ["estimates", "Source estimates"], ["audit", "Privacy audit"]].map(([k, l]) => (
          <a key={k} href={link("/manage/icount/", {}, { tab: k })} aria-current={tab === k ? "page" : undefined}>{l}</a>))}</nav>
        {tab === "overview" && (
          <div className="grid g2">
            <div><h3>Where people live</h3>{byCountry.length === 0 ? <p className="muted">No country has reached {policy?.k ?? 10} participants yet, so nothing can be shown.</p> : <table className="tbl"><tbody>{byCountry.map((r) => <tr key={r.country}><td>{r.country}</td><td className="num">{r.participants}</td></tr>)}</tbody></table>}</div>
            <div><h3>Roots</h3>{byRoots.length === 0 ? <p className="muted">No roots country has reached {policy?.k ?? 10} participants yet.</p> : <table className="tbl"><tbody>{byRoots.map((r) => <tr key={r.country}><td>{r.country}</td><td className="num">{r.participants}</td></tr>)}</tbody></table>}</div>
            <p className="muted small">Shown totals ({shownLive} by residence, {shownRoots} by roots) can be lower than the overall count. Publishing the overall count next to these would let anyone work out the size of a hidden group, so public pages should only show both when at least two groups are hidden.</p>
          </div>
        )}
        {tab === "policy" && (
          <>
            <div className="banner"><Icon name="alert" /> The December 2 audit of the live WordPress page found country and city totals shown from the first participant, while its privacy promise says groups under 10 are hidden (not yet re-checked against the code). This workspace applies the stricter rule; the public page should follow it when iCount moves.</div>
            <p>Current threshold: <b>{policy?.k ?? 10}</b>{policy?.name ? ` · set by ${policy.name} ${when(policy.updated_at)}` : " · default"}</p>
            <form action={setThreshold} className="filters"><input type="hidden" name="return" value="/manage/icount/?tab=policy" />
              <input name="k" type="number" min={10} max={100} defaultValue={policy?.k ?? 10} aria-label="Threshold" style={{ width: 90 }} />
              <input name="reason" placeholder="Why the policy changes (logged)" aria-label="Reason" required /><button className="btn-a ghost">Update policy</button></form>
            <p className="muted small">The threshold applies to every view in the icount schema. It can be raised, never lowered below 10.</p>
          </>
        )}
        {tab === "withdrawals" && <div className="empty"><b>Withdrawals are processed on WordPress for now.</b>Participants withdraw with their private code on the iCount page (Snippet 96). Codes are stored only as hashes and are never shown here. When the form moves, a valid withdrawal will mark the response withdrawn and every aggregate recomputes immediately.</div>}
        {tab === "quality" && <div className="empty"><b>Duplicate and abuse signals aren&apos;t imported.</b>WordPress&apos;s duplicate checks (Snippet 52) use short-lived signals that shouldn&apos;t be copied. Quality checks will run on new submissions once iCount moves.</div>}
        {tab === "estimates" && <div className="empty"><b>No published estimates recorded.</b>Third-party population estimates shown beside iCount need a source, definition and date. Add them here when the public page moves.</div>}
        {tab === "audit" && <AuditList />}
      </section>
    </>
  );
}

async function AuditList() {
  const rows = (await sql`select at, actor_label, action, reason from admin_audit where object_type = 'setting' and object_id like 'icount%' order by at desc limit 50`) as { at: string; actor_label: string; action: string; reason: string }[];
  return rows.length === 0 ? <p className="muted">No policy changes yet. Every change to iCount rules is logged here.</p> : (
    <ul className="timeline">{rows.map((r, i) => <li key={i}><b>{r.actor_label}</b> {r.action} · “{r.reason}”<span className="muted">{when(r.at)}</span></li>)}</ul>
  );
}
